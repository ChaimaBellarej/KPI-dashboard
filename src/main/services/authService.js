const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const adminUserRepository = require('../repositories/adminUserRepository');
const adminRememberSessionRepository = require('../repositories/adminRememberSessionRepository');
const rememberSessionStore = require('./rememberSessionStore');

const HASH_COST = 12;
let currentUser = null;
let rememberedToken = null;
let pendingRestoration = null;

function hashToken(token) {
  return crypto.createHash('sha256').update(token, 'utf8').digest();
}

function authError(code, message, cause) {
  const error = new Error(message);
  error.code = code;
  error.cause = cause;
  return error;
}

function publicUser(user) {
  if (!user) return null;
  return Object.freeze({ id: user.id, username: user.username, displayName: user.displayName });
}

function validateNewAdmin({ username, password, displayName }) {
  const cleanUsername = String(username || '').trim();
  const cleanDisplayName = String(displayName || '').trim();
  if (!/^[A-Za-z0-9._@-]{3,100}$/.test(cleanUsername)) {
    throw authError('ADMIN_USERNAME_INVALID', 'Le nom utilisateur doit contenir entre 3 et 100 caractères valides.');
  }
  if (cleanDisplayName.length < 2 || cleanDisplayName.length > 150) {
    throw authError('ADMIN_DISPLAY_NAME_INVALID', "Le nom affiché doit contenir entre 2 et 150 caractères.");
  }
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw authError('ADMIN_PASSWORD_INVALID', 'Le mot de passe doit contenir entre 12 et 128 caractères.');
  }
  return { username: cleanUsername, password, displayName: cleanDisplayName };
}

function asServiceError(error) {
  if (error.code?.startsWith('AUTH_') || error.code?.startsWith('ADMIN_')) return error;
  return authError('AUTH_SERVICE_UNAVAILABLE', "Le service d'authentification est indisponible.", error);
}

async function createAdmin(input, options = {}) {
  try {
    const values = validateNewAdmin(input);
    const passwordHash = await bcrypt.hash(values.password, HASH_COST);
    const user = await adminUserRepository.createUser({
      ...values,
      passwordHash,
      isActive: options.isActive !== false,
    });
    return publicUser(user);
  } catch (error) {
    throw asServiceError(error);
  }
}

async function login(input = {}) {
  const username = String(input.username || '').trim();
  const password = typeof input.password === 'string' ? input.password : '';
  if (!username || !password) throw authError('AUTH_INVALID_CREDENTIALS', 'Identifiants incorrects.');

  try {
    const user = await adminUserRepository.findByUsername(username);
    if (!user) throw authError('AUTH_INVALID_CREDENTIALS', 'Identifiants incorrects.');
    if (!user.isActive) throw authError('AUTH_ACCOUNT_INACTIVE', 'Compte administrateur inactif.');
    if (!await bcrypt.compare(password, user.passwordHash)) {
      throw authError('AUTH_INVALID_CREDENTIALS', 'Identifiants incorrects.');
    }
    const updated = await adminUserRepository.updateLastLogin(user.id);
    await rememberSessionStore.clearToken();
    rememberedToken = null;
    if (input.rememberMe === true) {
      const token = crypto.randomBytes(32).toString('base64url');
      const tokenHash = hashToken(token);
      await adminRememberSessionRepository.create(user.id, tokenHash);
      try {
        await rememberSessionStore.writeToken(token);
      } catch (error) {
        await adminRememberSessionRepository.remove(tokenHash).catch(() => {});
        throw error;
      }
      rememberedToken = token;
    }
    currentUser = publicUser(updated || user);
    return currentUser;
  } catch (error) {
    throw asServiceError(error);
  }
}

async function getCurrentUser() {
  try {
    await adminUserRepository.checkAvailability();
    if (currentUser) return currentUser;
    if (!pendingRestoration) {
      pendingRestoration = (async () => {
        const token = await rememberSessionStore.readToken();
        if (!token) return null;
        const user = await adminRememberSessionRepository.findActiveUser(hashToken(token));
        if (!user) {
          await rememberSessionStore.clearToken();
          return null;
        }
        const updated = await adminUserRepository.updateLastLogin(Number(user.id));
        rememberedToken = token;
        currentUser = publicUser(updated || user);
        return currentUser;
      })().finally(() => { pendingRestoration = null; });
    }
    return await pendingRestoration;
  } catch (error) {
    throw asServiceError(error);
  }
}

async function logout() {
  let token = rememberedToken;
  if (!token) {
    try {
      token = await rememberSessionStore.readToken();
    } catch {
      // The local file can still be removed if decryption is unavailable.
    }
  }

  let revokedInSql = false;
  if (token) {
    try {
      await adminRememberSessionRepository.remove(hashToken(token));
      revokedInSql = true;
    } catch {
      // Removing the local token also prevents restoration on this device.
    }
  }

  let removedLocally = false;
  try {
    await rememberSessionStore.clearToken();
    removedLocally = true;
  } catch {
    // A revoked SQL token cannot restore a session even if its file remains.
  }
  if (!revokedInSql && !removedLocally) {
    throw authError('AUTH_SERVICE_UNAVAILABLE', 'La session ne peut pas être supprimée.');
  }
  currentUser = null;
  rememberedToken = null;
  return true;
}

function clearMemorySession() {
  currentUser = null;
  rememberedToken = null;
}

function requireAuthenticated() {
  if (!currentUser) throw authError('AUTH_REQUIRED', 'Authentification requise.');
  return currentUser;
}

module.exports = Object.freeze({ createAdmin, login, getCurrentUser, logout, clearMemorySession, requireAuthenticated });
