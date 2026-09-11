const REQUIRED_KEYS = Object.freeze([
  'SQL_SERVER',
  'SQL_DATABASE',
  'SQL_AUTH_MODE',
]);

function parseBoolean(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).trim().toLowerCase());
}

function escapeOdbcValue(value) {
  return `{${String(value).replace(/}/g, '}}')}}`;
}

function createConnectionString(settings) {
  const server = settings.instance
    ? `${settings.server}\\${settings.instance}`
    : settings.server;

  return [
    `Driver=${escapeOdbcValue(settings.driver)}`,
    `Server=${escapeOdbcValue(server)}`,
    `Database=${escapeOdbcValue(settings.database)}`,
    'Trusted_Connection=Yes',
    `Encrypt=${settings.encrypt ? 'Yes' : 'No'}`,
    `TrustServerCertificate=${settings.trustServerCertificate ? 'Yes' : 'No'}`,
  ].join(';');
}

function getSqlConfiguration(environment = process.env) {
  const missing = REQUIRED_KEYS.filter((key) => !String(environment[key] || '').trim());
  const authMode = String(environment.SQL_AUTH_MODE || '').trim().toLowerCase();
  const settings = Object.freeze({
    server: String(environment.SQL_SERVER || '').trim(),
    instance: String(environment.SQL_INSTANCE || '').trim() || null,
    database: String(environment.SQL_DATABASE || '').trim(),
    authMode,
    driver: String(environment.SQL_DRIVER || 'ODBC Driver 18 for SQL Server').trim(),
    encrypt: parseBoolean(environment.SQL_ENCRYPT, true),
    trustServerCertificate: parseBoolean(environment.SQL_TRUST_SERVER_CERTIFICATE, true),
  });

  const unsupportedAuthentication = authMode && authMode !== 'windows';
  const configured = missing.length === 0 && !unsupportedAuthentication;

  return Object.freeze({
    configured,
    missing: Object.freeze(missing),
    unsupportedAuthentication,
    settings,
    connection: configured
      ? {
        connectionString: createConnectionString(settings),
        connectionTimeout: 10000,
        requestTimeout: 10000,
        pool: { max: 4, min: 0, idleTimeoutMillis: 30000 },
      }
      : null,
  });
}

module.exports = Object.freeze({ getSqlConfiguration });
