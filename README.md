# Com&Dev KPI Dashboard

Application de bureau de pilotage et d’aide à la décision pour un projet Scrum. Elle rapproche les tickets Jira des activités GitHub pour suivre l’avancement d’un sprint, repérer les blocages et comparer les périmètres Web et Mobile.

> **Avant de commencer :** l’authentification de l’application nécessite Windows et SQL Server, même avec les données de démonstration. Les accès Jira et GitHub ne sont nécessaires que pour suivre un projet réel. Gemini est facultatif.

## Fonctionnalités

| Vue | Ce que le responsable de projet peut faire |
| --- | --- |
| **Tableau de bord** | Consulter la vélocité, la complétion, le blocage, la qualité du sprint, la fiabilité de livraison et le risque global. Examiner les graphiques, le Burndown et les alertes. |
| **Équipe** | Rechercher un membre, consulter ses tickets, ses Story Points et les activités GitHub qui peuvent lui être attribuées. |
| **Analyse** | Examiner les facteurs de risque, comparer les performances, prioriser les éléments à surveiller et consulter les recommandations. |
| **Paramètres** | Consulter et modifier les huit seuils d’interprétation des KPI. |

Le contexte de pilotage combine **un Epic, un ou plusieurs sprints et un périmètre** (Global, Web ou Mobile). Les trois vues de suivi reprennent la sélection. Pour exporter un rapport PDF ou demander une synthèse à Gemini, sélectionnez **un seul sprint**.

## Installation sous Windows

### 1. Préparer l’environnement

- Node.js **22.12.0 ou supérieur** et npm.
- Une instance SQL Server accessible avec votre compte Windows et une **base déjà créée**, de préférence dédiée à l’application.
- Le pilote **ODBC Driver 18 for SQL Server**, ou un pilote compatible dont vous préciserez le nom dans `SQL_DRIVER`.

Depuis la racine du dépôt, ouvrez PowerShell et exécutez :

```powershell
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

### 2. Configurer la connexion SQL

Ouvrez le fichier local `.env` et adaptez les valeurs de [`.env.example`](.env.example).

| Variable | Valeur attendue |
| --- | --- |
| `SQL_SERVER` | Nom ou adresse du serveur SQL. |
| `SQL_INSTANCE` | Nom de l’instance si elle est nommée ; laisser vide pour l’instance par défaut. |
| `SQL_DATABASE` | Nom de la base existante. |
| `SQL_AUTH_MODE` | `windows` : authentification Windows intégrée. |
| `SQL_DRIVER` | Nom exact du pilote ODBC installé. |

Pour découvrir l’interface sans appeler Jira ni GitHub, choisissez `USE_MOCK_DATA=true`. La [configuration du projet réel](#connecter-un-projet-jira-et-github) est décrite plus bas.

### 3. Initialiser la base et le premier compte

Vérifiez d’abord la connexion et le nom de la base cible :

```powershell
npm run sql:test
```

Sur une nouvelle installation, exécutez ensuite ces deux commandes **une seule fois** :

```powershell
npm run sql:init
npm run admin:create
```

La première applique le [schéma SQL](src/main/database/schema.sql) à la base configurée. Le compte Windows doit avoir les droits nécessaires pour créer les tables et les index. La seconde demande un identifiant, un nom affiché et un mot de passe de 12 à 128 caractères. Ce compte sert à se connecter à l’application ; il est distinct du compte Windows.

### 4. Lancer l’application

```powershell
npm start
```

Cette commande compile l’interface puis démarre Electron. Connectez-vous avec le compte créé précédemment. Pour ouvrir également les outils de développement, utilisez `npm run dev`.

## Connecter un projet Jira et GitHub

Dans `.env`, définissez `USE_MOCK_DATA=false`, renseignez les accès ci-dessous, puis redémarrez l’application. Ne publiez jamais ce fichier ni vos jetons.

| Service | Configuration |
| --- | --- |
| Jira | Renseignez `JIRA_BASE_URL` (HTTPS), `JIRA_EMAIL`, `JIRA_API_TOKEN` et `JIRA_PROJECT_KEY` pour cibler le projet. |
| Champs Jira | Si nécessaire, précisez `JIRA_BOARD_ID`, `JIRA_STORY_POINTS_FIELD` et `JIRA_SPRINT_FIELD`. |
| GitHub | Renseignez `GITHUB_OWNER`, `GITHUB_REPO` et `GITHUB_TOKEN` avec un accès en lecture au dépôt et aux pull requests. |
| Identités | Facultatif : `JIRA_GITHUB_USER_MAP` accepte un objet JSON de la forme `{"accountId-jira":"login-github"}`. N’ajoutez que des correspondances vérifiées. |
| Gemini | Pour activer la synthèse à la demande, renseignez `GEMINI_API_KEY`. Le modèle peut être précisé avec `GEMINI_MODEL`. |

### Interpréter les données

- **Associations Jira/GitHub :** une clé de ticket dans un message de commit, un titre de pull request ou une branche doit correspondre à un ticket chargé. Sans correspondance d’identité vérifiée, les métriques GitHub individuelles restent indisponibles.
- **Périmètre :** Global inclut aussi les tickets sans label de plateforme ou portant les deux labels. Les totaux Web et Mobile ne s’additionnent donc pas toujours au total global.
- **KPI :** des Story Points manquants peuvent rendre un indicateur indisponible. La qualité du sprint est fondée sur les bugs ouverts, pas sur une analyse du code. La fiabilité de livraison et le risque global sont deux indicateurs distincts.
- **Historique :** changer les filtres réutilise les données chargées. Le bouton **Actualiser** relit Jira et GitHub et tente d’enregistrer une capture des KPI par sprint dans SQL Server. Le Burndown nécessite un seul sprint et un historique exploitable.

Les seuils de démonstration sont conservés localement. Pour un projet réel, SQL Server conserve les versions des seuils et les captures de KPI. Si aucun seuil actif n’existe pour ce projet, l’application enregistre les valeurs par défaut.

## Vérifications

Les commandes suivantes utilisent les diagnostics locaux du projet ou compilent l’interface :

| Commande | Vérification |
| --- | --- |
| `npm run renderer:build` | Compilation de l’interface React avec Vite. |
| `npm run kpi:availability:test` | Données absentes et calcul des KPI. |
| `npm run jira-github:association:test` | Rattachement des activités GitHub aux tickets Jira. |
| `npm run team:availability:test` | Disponibilité des métriques individuelles. |
| `npm run bugs:quality:test` | Bugs et indicateur de qualité. |
| `npm run matrix:availability:test` | Matrice de priorisation. |

Pour tester les **connexions réelles** avec les accès configurés, utilisez `npm run jira:test`, `npm run github:test` ou `npm run jira-github:test`. Ne partagez pas les sorties de diagnostic sans en retirer les informations privées.

## Architecture

L’interface utilise **React, Vite et Tailwind CSS v4**, avec du CSS dédié aux graphiques et animations. Le processus principal **Electron / Node.js** communique avec Jira, GitHub, Gemini et SQL Server. React passe par les opérations exposées par `preload.js` via `contextBridge` et IPC, sans accès direct à Node.js.

```text
main.js                 Démarrage d’Electron et enregistrement des gestionnaires IPC
preload.js              Opérations accessibles à l’interface
src/
├── main/               Configuration, intégrations, accès SQL et diagnostics
├── renderer/           Pages React, composants, hooks et styles
├── shared/             Calculs partagés : KPI, historique, Burndown et seuils
├── services/           Services de performance et données de démonstration
└── assets/             Logos, icônes et images
```

## Créer un installateur

- **Windows x64 :** `npm run build:win` ou `npm run build` génère un installateur NSIS dans `dist/`.
- **macOS :** `npm run build:mac` sur Mac produit les images disque Intel et Apple Silicon. Le [workflow GitHub Actions](.github/workflows/build-macos.yml) permet aussi de les générer manuellement ou après des changements applicatifs sur `main`. Les artefacts sont conservés 30 jours.

La génération d’un installateur macOS ne garantit pas le fonctionnement de l’application sur Mac : le [service SQL actuel](src/main/services/databaseService.js) exige Windows pour l’authentification intégrée.
