const fs = require('fs/promises');
const path = require('path');
const { app, safeStorage } = require('electron');

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function storageError(cause) {
  const error = new Error('Le stockage sécurisé de la session est indisponible.');
  error.code = 'AUTH_SERVICE_UNAVAILABLE';
  error.cause = cause;
  return error;
}

function getSessionPath() {
  return path.join(app.getPath('userData'), 'auth', 'remembered-session.bin');
}

async function ensureSecureStorage() {
  if (!app?.isReady() || !safeStorage || !await safeStorage.isAsyncEncryptionAvailable()
    || (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text')) {
    throw storageError();
  }
}

async function clearToken() {
  try {
    await fs.unlink(getSessionPath());
  } catch (error) {
    if (error.code !== 'ENOENT') throw storageError(error);
  }
}

async function readToken() {
  let encrypted;
  try {
    encrypted = await fs.readFile(getSessionPath());
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw storageError(error);
  }

  await ensureSecureStorage();
  try {
    const { result: token } = await safeStorage.decryptStringAsync(encrypted);
    if (TOKEN_PATTERN.test(token)) return token;
  } catch {
    // An unreadable local session is treated as invalid.
  }
  await clearToken();
  return null;
}

async function writeToken(token) {
  if (!TOKEN_PATTERN.test(token)) throw storageError();
  await ensureSecureStorage();
  try {
    const encrypted = await safeStorage.encryptStringAsync(token);
    const sessionPath = getSessionPath();
    await fs.mkdir(path.dirname(sessionPath), { recursive: true, mode: 0o700 });
    await fs.writeFile(sessionPath, encrypted, { mode: 0o600 });
  } catch (error) {
    throw storageError(error);
  }
}

module.exports = Object.freeze({ readToken, writeToken, clearToken });
