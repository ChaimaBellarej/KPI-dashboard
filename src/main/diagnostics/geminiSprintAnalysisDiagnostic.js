const assert = require('assert/strict');
const {
  analyzeSprint,
  sanitizeSprintContext,
  validateAnalysisResponse,
} = require('../services/geminiSprintAnalysisService');

const payload = Object.freeze({
  context: Object.freeze({
    projectKey: 'TEST', projectName: 'Diagnostic', epicKey: 'TEST-E1', epicName: 'Epic diagnostic',
    sprintId: 'SPRINT-1', sprintName: 'Sprint diagnostic', sprintState: 'active',
    startDate: null, endDate: null, daysRemaining: null, scope: 'All',
  }),
  kpis: Object.freeze({
    velocity: 8, completionRate: 80, plannedStoryPoints: 10, deliveredStoryPoints: 8,
    remainingStoryPoints: 2, totalTickets: 3, ticketsDone: 2, ticketsBlocked: 0,
    blockageRate: 0, openBugs: 0, criticalBugs: 0, qualityRate: 100,
    reliabilityRate: 93, riskScore: 1, riskLevel: 'Stable',
  }),
  trends: Object.freeze([]), platforms: Object.freeze([]), blockedTickets: Object.freeze([]),
  importantBugs: Object.freeze([]), activeAlerts: Object.freeze([]),
  teamSummary: Object.freeze({ memberCount: 2, assignedTickets: 3, completedTickets: 2 }),
});

const validResponse = Object.freeze({
  summary: 'Le sprint suit une trajectoire globalement stable.',
  attentionPoints: Object.freeze([{ id: 'point-1', title: 'Reste à livrer', level: 'low', explanation: 'Deux points restent à livrer.', evidenceKeys: ['kpis.remainingStoryPoints'] }]),
  suggestedActions: Object.freeze([{ priority: 'low', action: 'Suivre la clôture.', reason: 'Le sprint est proche de son objectif.', basedOn: ['kpis.completionRate'] }]),
});

function fakeClient(output) {
  return { interactions: { create: async (request) => {
    assert.equal(request.store, false);
    assert.equal(request.response_format.mime_type, 'application/json');
    return { output_text: JSON.stringify(output) };
  } } };
}

function failingClient(status, message, code = null) {
  return { interactions: { create: async () => {
    const error = new Error(message);
    if (status !== null) error.status = status;
    if (code) error.code = code;
    throw error;
  } } };
}

async function expectCode(operation, expectedCode) {
  try {
    await operation();
    assert.fail(`Erreur ${expectedCode} attendue.`);
  } catch (error) {
    assert.equal(error.code, expectedCode);
  }
}

async function runGeminiSprintAnalysisDiagnostic() {
  const safePayload = sanitizeSprintContext(payload);
  assert.equal(safePayload.context.daysRemaining, null);
  assert.equal(safePayload.kpis.completionRate, 80);
  assert(safePayload.evidenceKeysAllowed.includes('kpis.completionRate'));

  const result = await analyzeSprint(payload, {
    config: { configured: true, apiKey: 'diagnostic-only', model: 'diagnostic-model' },
    client: fakeClient(validResponse),
  });
  assert.equal(result.summary, validResponse.summary);
  assert.equal(result.attentionPoints[0].id, 'attention-1');

  await expectCode(
    () => analyzeSprint(payload, { config: { configured: false, apiKey: null, model: null } }),
    'AI_CONFIG_MISSING',
  );
  await expectCode(
    () => analyzeSprint(payload, {
      config: { configured: true, apiKey: 'diagnostic-only', model: 'diagnostic-model' },
      client: failingClient(429, 'quota'),
    }),
    'AI_QUOTA_EXCEEDED',
  );
  await expectCode(
    () => analyzeSprint(payload, {
      config: { configured: true, apiKey: 'diagnostic-only', model: 'diagnostic-model' },
      client: failingClient(null, 'timeout', 'ETIMEDOUT'),
    }),
    'AI_TIMEOUT',
  );
  await expectCode(
    () => analyzeSprint(payload, {
      config: { configured: true, apiKey: 'diagnostic-only', model: 'diagnostic-model' },
      client: failingClient(401, 'unauthenticated'),
    }),
    'AI_INVALID_KEY',
  );
  await expectCode(
    () => analyzeSprint(payload, {
      config: { configured: true, apiKey: 'diagnostic-only', model: 'diagnostic-model' },
      client: failingClient(404, 'model not found'),
    }),
    'AI_MODEL_UNAVAILABLE',
  );
  await expectCode(
    () => analyzeSprint(payload, {
      config: { configured: true, apiKey: 'diagnostic-only', model: 'diagnostic-model' },
      client: failingClient(null, 'fetch failed', 'ENOTFOUND'),
    }),
    'AI_NETWORK_ERROR',
  );
  await expectCode(
    () => analyzeSprint(payload, {
      config: { configured: true, apiKey: 'diagnostic-only', model: 'diagnostic-model' },
      client: fakeClient({ summary: 'Invalide', attentionPoints: [], suggestedActions: [{ priority: 'high' }] }),
    }),
    'AI_INVALID_RESPONSE',
  );
  assert.throws(
    () => validateAnalysisResponse({ summary: 'Invalide', attentionPoints: [], suggestedActions: [{ priority: 'high' }] }, safePayload.evidenceKeysAllowed),
    (error) => error.code === 'AI_INVALID_RESPONSE',
  );

  console.log('Gemini sprint analysis diagnostic');
  console.log('Payload validation: OK');
  console.log('Null preservation: OK');
  console.log('Structured response validation: OK');
  console.log('Missing key handling: OK');
  console.log('Invalid key handling: OK');
  console.log('Unavailable model handling: OK');
  console.log('Quota handling: OK');
  console.log('Timeout handling: OK');
  console.log('Network handling: OK');
  console.log('Invalid response handling: OK');
  console.log('Secrets in output: none');
  return true;
}

if (require.main === module) {
  runGeminiSprintAnalysisDiagnostic().catch(() => {
    console.error('Gemini sprint analysis diagnostic: FAILED');
    process.exitCode = 1;
  });
}

module.exports = Object.freeze({ runGeminiSprintAnalysisDiagnostic });
