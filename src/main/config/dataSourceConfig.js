const TRUE_VALUES = new Set(['1', 'true', 'yes', 'on']);
const FALSE_VALUES = new Set(['0', 'false', 'no', 'off']);

function getDataMode(environment = process.env) {
  const configuredValue = String(environment.USE_MOCK_DATA ?? 'true').trim().toLowerCase();
  if (FALSE_VALUES.has(configuredValue)) return 'real';
  if (TRUE_VALUES.has(configuredValue)) return 'mock';
  return 'mock';
}

module.exports = Object.freeze({ getDataMode });
