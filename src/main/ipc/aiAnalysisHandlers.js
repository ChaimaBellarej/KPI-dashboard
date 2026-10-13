const PUBLIC_MESSAGES = Object.freeze({
  AI_CONFIG_MISSING: 'Service d’analyse IA non configuré.',
  AI_INVALID_KEY: 'Service d’analyse IA non autorisé. Vérifiez sa configuration.',
  AI_MODEL_UNAVAILABLE: 'Le modèle d’analyse IA est actuellement indisponible.',
  AI_QUOTA_EXCEEDED: 'Le quota d’analyse IA est temporairement dépassé.',
  AI_TIMEOUT: 'Le service d’analyse IA met trop de temps à répondre.',
  AI_NETWORK_ERROR: 'Le service d’analyse IA est inaccessible pour le moment.',
  AI_INVALID_PAYLOAD: 'Le contexte du sprint est incomplet ou invalide.',
  AI_PAYLOAD_TOO_LARGE: 'Le contexte du sprint est trop volumineux.',
  AI_INVALID_RESPONSE: 'La réponse reçue du service IA est invalide.',
  AI_REQUEST_FAILED: 'L’analyse IA n’a pas pu être générée.',
});

function registerAiAnalysisHandlers(ipcMain, geminiSprintAnalysisService, authService) {
  ipcMain.handle('ai:analyze-sprint', async (_event, payload) => {
    authService.requireAuthenticated();
    try {
      const analysis = await geminiSprintAnalysisService.analyzeSprint(payload);
      return Object.freeze({
        success: true,
        analysis,
        generatedAt: new Date().toISOString(),
      });
    } catch (error) {
      const code = PUBLIC_MESSAGES[error?.code] ? error.code : 'AI_REQUEST_FAILED';
      console.warn(`[AI] Analyse du sprint refusée : ${code}`);
      return Object.freeze({ success: false, error: code, message: PUBLIC_MESSAGES[code] });
    }
  });
}

module.exports = Object.freeze({ registerAiAnalysisHandlers });
