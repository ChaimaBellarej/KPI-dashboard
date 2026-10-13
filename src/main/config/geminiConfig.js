function clean(value) {
  return String(value || '').trim();
}

const DEFAULT_MODEL_CANDIDATES = Object.freeze([
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
]);

function getGeminiConfig(environment = process.env) {
  const apiKey = clean(environment.GEMINI_API_KEY);
  const model = clean(environment.GEMINI_MODEL);
  return Object.freeze({
    apiKey,
    model: model || null,
    configured: Boolean(apiKey),
    missing: Object.freeze(apiKey ? [] : ['GEMINI_API_KEY']),
  });
}

module.exports = Object.freeze({ DEFAULT_MODEL_CANDIDATES, getGeminiConfig });
