const path = require('path');
const readline = require('readline/promises');
const { stdin, stdout } = require('process');
const { loadEnvironment } = require('../config/env');
const authService = require('../services/authService');
const databaseService = require('../services/databaseService');

loadEnvironment(path.resolve(__dirname, '..', '..', '..', '.env'));

function askHidden(label) {
  if (!stdin.isTTY || !stdin.setRawMode) {
    return Promise.reject(new Error('Utilisez ADMIN_PASSWORD dans un terminal non interactif.'));
  }
  return new Promise((resolve, reject) => {
    let value = '';
    const finish = (error) => {
      stdin.off('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (character) => {
      if (character === '\u0003') return finish(new Error('Création annulée.'));
      if (character === '\r' || character === '\n') return finish();
      if (character === '\u007f' || character === '\b') {
        if (value) {
          value = value.slice(0, -1);
          stdout.write('\b \b');
        }
        return undefined;
      }
      if (character >= ' ') {
        value += character;
        stdout.write('*');
      }
      return undefined;
    };
    stdout.write(label);
    stdin.setEncoding('utf8');
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function run() {
  let username = String(process.env.ADMIN_USERNAME || '').trim();
  let displayName = String(process.env.ADMIN_DISPLAY_NAME || '').trim();
  let password = String(process.env.ADMIN_PASSWORD || '');
  const terminal = readline.createInterface({ input: stdin, output: stdout });
  try {
    if (!username) username = (await terminal.question("Nom d'utilisateur : ")).trim();
    if (!displayName) displayName = (await terminal.question('Nom affiché : ')).trim();
  } finally {
    terminal.close();
  }
  if (!password) password = await askHidden('Mot de passe (12 caractères minimum) : ');

  const user = await authService.createAdmin({ username, password, displayName });
  password = '';
  console.log(`Administrateur créé : ${user.username} (${user.displayName})`);
}

run()
  .catch((error) => {
    console.error(`[Admin] ${error.code || 'ADMIN_CREATE_FAILED'} : ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await databaseService.close().catch(() => {});
  });
