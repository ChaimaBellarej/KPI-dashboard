const { getSqlConfiguration } = require('../config/sqlConfig');

let sqlClient = null;
let pool = null;
let pendingConnection = null;

function getSqlClient() {
  if (!sqlClient) sqlClient = require('mssql/msnodesqlv8');
  return sqlClient;
}

function createControlledError(code, message, cause) {
  const error = new Error(message);
  error.code = code;
  error.cause = cause;
  return error;
}

function getConfigurationStatus() {
  const configuration = getSqlConfiguration();
  const { settings } = configuration;
  return Object.freeze({
    configured: configuration.configured,
    missing: configuration.missing,
    unsupportedAuthentication: configuration.unsupportedAuthentication,
    server: settings.server || null,
    instance: settings.instance,
    database: settings.database || null,
    authMode: settings.authMode || null,
    driver: settings.driver,
    encrypt: settings.encrypt,
    trustServerCertificate: settings.trustServerCertificate,
  });
}

async function connect() {
  if (process.platform !== 'win32') {
    throw createControlledError(
      'SQL_WINDOWS_AUTH_UNSUPPORTED',
      "L'authentification Windows intégrée nécessite l'exécution de l'application sous Windows.",
    );
  }

  if (pool?.connected) return pool;
  if (pendingConnection) return pendingConnection;

  const configuration = getSqlConfiguration();
  if (!configuration.configured) {
    const message = configuration.unsupportedAuthentication
      ? "Le mode d'authentification SQL configuré n'est pas pris en charge à cette étape."
      : `Configuration SQL incomplète : ${configuration.missing.join(', ')}`;
    throw createControlledError('SQL_CONFIG_INVALID', message);
  }

  const nextPool = new (getSqlClient().ConnectionPool)(configuration.connection);
  pendingConnection = nextPool.connect()
    .then((connectedPool) => {
      pool = connectedPool;
      return pool;
    })
    .catch((cause) => {
      pool = null;
      throw createControlledError(
        'SQL_CONNECTION_FAILED',
        'Connexion à SQL Server impossible. Vérifiez que SQL Server Express est démarré et accessible.',
        cause,
      );
    })
    .finally(() => {
      pendingConnection = null;
    });

  return pendingConnection;
}

async function runDiagnostic() {
  try {
    const connection = await connect();
    const [databaseResult, loginResult, versionResult] = await Promise.all([
      connection.request().query('SELECT DB_NAME() AS databaseName;'),
      connection.request().query('SELECT SUSER_SNAME() AS loginName;'),
      connection.request().query('SELECT @@VERSION AS version;'),
    ]);
    return Object.freeze({
      connected: true,
      databaseName: databaseResult.recordset?.[0]?.databaseName || null,
      loginName: loginResult.recordset?.[0]?.loginName || null,
      version: versionResult.recordset?.[0]?.version || null,
    });
  } catch (error) {
    if (error.code?.startsWith('SQL_')) throw error;
    throw createControlledError(
      'SQL_DIAGNOSTIC_FAILED',
      "La requête de diagnostic SQL Server n'a pas pu être exécutée.",
      error,
    );
  }
}

async function close() {
  if (!pool) return;
  const activePool = pool;
  pool = null;
  try {
    await activePool.close();
  } catch (cause) {
    throw createControlledError('SQL_CLOSE_FAILED', 'La connexion SQL Server ne peut pas être fermée proprement.', cause);
  }
}

module.exports = Object.freeze({
  getConfigurationStatus,
  connect,
  runDiagnostic,
  close,
});
