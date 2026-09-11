const fs = require('fs');

function loadEnvironment(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return false;
  try {
    process.loadEnvFile(filePath);
    return true;
  } catch (cause) {
    const error = new Error('Le fichier .env ne peut pas être chargé.');
    error.code = 'ENV_FILE_INVALID';
    error.cause = cause;
    throw error;
  }
}

module.exports = Object.freeze({ loadEnvironment });
