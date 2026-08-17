# Com&Dev KPI

Application desktop Electron de pilotage des sprints et des équipes projet. Cette première version fonctionne exclusivement avec des données fictives réalistes et ne nécessite aucun accès externe.

## Technologies

- Electron.js et Node.js pour l’application desktop ;
- HTML, CSS et JavaScript vanilla pour l’interface ;
- aucun framework frontend, CDN ou dépendance CSS externe.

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

## Structure

```text
├── main.js                         Processus principal Electron
├── preload.js                      Pont IPC sécurisé
├── package.json                    Configuration et scripts npm
└── src/
    ├── index.html                  Structure de l’interface
    ├── styles/style.css            Design responsive Com&Dev
    ├── scripts/navigation.js       Navigation sans rechargement
    ├── scripts/renderer.js         Rendu et interactions du dashboard
    └── services/
        ├── fakeDataService.js      Jeu de données fictives
        └── sprintKpiService.js     Calcul des indicateurs du sprint
```

## Données disponibles

`FakeDataService` fournit un sprint, des tickets, des développeurs, des testeurs QA, des commits, des pull requests, des bugs et un historique de vélocité. `SprintKpiService` calcule automatiquement les points, le taux de complétion, la vélocité et les nombres de tickets par statut.

## Sécurité Electron

- `nodeIntegration: false` ;
- `contextIsolation: true` ;
- renderer placé dans une sandbox ;
- API minimale exposée avec `contextBridge` ;
- politique CSP locale stricte ;
- aucun accès direct à Node.js depuis l’interface.

## Intégrations futures

Cette version n’appelle ni Jira ni GitHub, ne contient aucun token et ne se connecte pas à SQL Server Express. Ces intégrations seront ajoutées ultérieurement derrière des services dédiés, sans exposer les secrets au renderer.
