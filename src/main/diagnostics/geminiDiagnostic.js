const path = require('path');
const { GoogleGenAI } = require('@google/genai');
const { loadEnvironment } = require('../config/env');
const { DEFAULT_MODEL_CANDIDATES, getGeminiConfig } = require('../config/geminiConfig');

function normalizeModelName(value) {
  return String(value || '').replace(/^models\//, '').trim();
}

async function getAvailableTextModels(client) {
  const available = [];
  const pager = await client.models.list({ config: { pageSize: 100 } });
  for await (const model of pager) {
    const actions = Array.isArray(model.supportedActions) ? model.supportedActions : [];
    if (actions.some((action) => String(action).toLowerCase() === 'generatecontent')) {
      const name = normalizeModelName(model.name);
      if (name) available.push(name);
    }
  }
  return available;
}

function chooseModel(configuredModel, availableModels) {
  if (configuredModel) return normalizeModelName(configuredModel);
  const available = new Set(availableModels);
  const preferred = DEFAULT_MODEL_CANDIDATES.find((model) => available.has(model));
  if (preferred) return preferred;
  return availableModels.find((model) => /^gemini-[\d.]+-flash(?:-lite)?$/.test(model))
    || availableModels.find((model) => model.startsWith('gemini-') && model.includes('flash'))
    || null;
}

function classifyError(error) {
  const status = Number(error?.status || error?.code);
  const message = String(error?.message || '').toLowerCase();
  const networkCode = String(error?.cause?.code || error?.code || '').toUpperCase();

  if ([401, 403].includes(status) || /api key|permission denied|unauthenticated/.test(message)) {
    return 'Clé API invalide ou non autorisée.';
  }
  if (status === 404 || /model.*(?:not found|unavailable)|not found.*model/.test(message)) {
    return 'Modèle indisponible pour cette clé.';
  }
  if (status === 429 || /quota|rate limit|resource exhausted/.test(message)) {
    return 'Quota Gemini dépassé ou limite de requêtes atteinte.';
  }
  if (['ENOTFOUND', 'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT'].includes(networkCode)
    || /network|fetch failed|timed out|timeout/.test(message)) {
    return 'Problème réseau lors de la connexion à Gemini.';
  }
  return 'Échec inattendu du diagnostic Gemini.';
}

async function runGeminiDiagnostic() {
  loadEnvironment(path.join(__dirname, '..', '..', '..', '.env'));
  const config = getGeminiConfig();

  console.log('Gemini diagnostic');
  console.log(`API key: ${config.configured ? 'configured' : 'missing'}`);
  if (!config.configured) {
    console.log('Model: unavailable');
    console.log('Connection: FAILED');
    console.log('Error: GEMINI_API_KEY est absente.');
    return false;
  }

  let model = config.model;
  try {
    const client = new GoogleGenAI({ apiKey: config.apiKey });
    const availableModels = await getAvailableTextModels(client);
    model = chooseModel(config.model, availableModels);
    console.log(`Model: ${model || 'unavailable'}`);

    if (!model || !availableModels.includes(model)) {
      console.log('Connection: FAILED');
      console.log('Error: Modèle indisponible pour cette clé.');
      return false;
    }

    const response = await client.interactions.create(
      {
        model,
        input: 'Réponds exactement avec le texte GEMINI_OK, sans ponctuation ni explication.',
        store: false,
      },
      { timeout_ms: 30000 },
    );
    const answer = String(response.output_text || '').trim();
    if (answer !== 'GEMINI_OK') {
      console.log('Connection: FAILED');
      console.log('Error: La réponse Gemini ne correspond pas au diagnostic attendu.');
      return false;
    }

    console.log('Connection: OK');
    console.log('Response: GEMINI_OK');
    return true;
  } catch (error) {
    if (!model) console.log('Model: unavailable');
    console.log('Connection: FAILED');
    console.log(`Error: ${classifyError(error)}`);
    return false;
  }
}

if (require.main === module) {
  runGeminiDiagnostic().then((success) => {
    process.exitCode = success ? 0 : 1;
  });
}

module.exports = Object.freeze({ runGeminiDiagnostic });
