# Com&Dev KPI

Application desktop Electron de pilotage des sprints et des équipes projet. L’application propose un mode de démonstration avec des données fictives et un mode réel connecté à Jira, GitHub et SQL Server.

## Technologies

- Electron.js et Node.js pour l’application desktop ;
- React et Vite pour l’interface ;
- CSS local, sans framework CSS ni CDN.

## Installation et lancement

Prérequis : Node.js et npm.

```bash
npm install
npm start
```

Pour lancer l’application avec les DevTools :

```bash
npm run dev
```

## Création des installateurs

Pour générer l’installateur Windows NSIS x64 dans `dist/` :

```bash
npm run build
```

La commande explicite équivalente est `npm run build:win`.

Pour générer les images d’installation macOS Intel (`x64`) et Apple Silicon
(`arm64`), exécuter la commande suivante depuis un Mac :

```bash
npm install
npm run build:mac
```

Les fichiers `.dmg` sont générés dans `dist/`. Une distribution macOS sans
avertissement de sécurité nécessite ensuite une signature et une notarisation
avec un compte Apple Developer.

Si aucun Mac de développement n’est disponible, le workflow GitHub Actions
`Build macOS installers` compile automatiquement les deux `.dmg` après un push
sur `main`. Les installateurs sont disponibles pendant 30 jours dans l’onglet
**Actions**, à l’intérieur de l’artefact `ComAndDev-KPI-Dashboard-macOS`.

## Structure

```text
├── main.js                         Processus principal Electron
├── preload.js                      Pont IPC sécurisé
├── package.json                    Configuration et scripts npm
├── dist-renderer/                  Interface React compilée par Vite
└── src/
    ├── renderer/                   Pages, composants et styles React
    ├── main/                       Providers, services, IPC et accès SQL privés
    ├── shared/                     Calculateurs partagés renderer/main
    ├── services/                   Services KPI utilisés par React et les mocks
    └── assets/                     Logo et icônes de l’application
```

## Données disponibles

Avec `USE_MOCK_DATA=true`, `FakeDataService` fournit les données de démonstration. Avec `USE_MOCK_DATA=false`, le processus principal agrège Jira et GitHub ; SQL Server conserve l’authentification, les seuils KPI, les snapshots et l’historique.

## Sécurité Electron

- `nodeIntegration: false` ;
- `contextIsolation: true` ;
- renderer placé dans une sandbox ;
- API minimale exposée avec `contextBridge` ;
- politique CSP locale stricte ;
- aucun accès direct à Node.js depuis l’interface.

## Intégrations

Les connexions Jira, GitHub et SQL Server sont exécutées exclusivement dans le processus principal. Leur configuration reste dans le fichier local `.env`, ignoré par Git, et n’est jamais exposée à React.
