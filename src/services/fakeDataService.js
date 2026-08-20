(function createFakeDataService() {
  const PERSON_ALIASES = Object.freeze({
    'Lina Moreau': 'Dev 1',
    'Hugo Bernard': 'Dev 2',
    'Mehdi El Amrani': 'Dev 3',
    'Chloé Robert': 'Dev 4',
    'Noah Petit': 'Dev 5',
    'Sarah Cohen': 'Testeur 1',
    'Émilie Laurent': 'Testeur 2',
    'Rayan Dubois': 'Testeur 3',
  });

  const data = {
    projects: [
      {
        id: 'PRJ-CX', key: 'CX', name: 'Portail Expérience Client', status: 'En bonne voie', healthScore: 84, progress: 77,
        description: 'Moderniser le parcours de souscription, l’espace client et les communications transactionnelles.',
        owner: 'Alex Martin', technicalLead: 'Lina Moreau', sponsor: 'Direction Produit',
        startDate: '2026-05-04', endDate: '2026-09-30', currentSprint: 'SPR-24',
        plannedPoints: 210, deliveredPoints: 162, openTickets: 5, openBugs: 5, blockers: 1, members: 8,
        sprintPlatforms: { Web: { plannedPoints: 47, deliveredPoints: 39, totalTickets: 6 }, Mobile: { plannedPoints: 27, deliveredPoints: 18, totalTickets: 5 } },
        repositories: ['client-portal', 'identity-api', 'catalog-api', 'notification-service'],
        team: ['Lina Moreau', 'Hugo Bernard', 'Mehdi El Amrani', 'Chloé Robert', 'Noah Petit', 'Sarah Cohen', 'Émilie Laurent', 'Rayan Dubois'],
        milestones: [
          { name: 'Cadrage & architecture', date: '2026-05-22', status: 'Done', detail: 'Socle technique et parcours cibles validés.' },
          { name: 'Identité & accès', date: '2026-07-31', status: 'Done', detail: 'SSO entreprise et gestion des sessions livrés.' },
          { name: 'Expérience de souscription', date: '2026-08-14', status: 'Current', detail: 'Tunnel, préférences et notifications en finalisation.' },
          { name: 'Stabilisation & lancement', date: '2026-09-30', status: 'Upcoming', detail: 'Recette finale, performance et mise en production.' },
        ],
        risks: [
          { level: 'Critical', title: 'Dépendance fournisseur SMS', detail: 'La validation contractuelle bloque l’activation des notifications.' },
          { level: 'High', title: 'Exports volumineux', detail: 'Le traitement synchrone provoque encore des timeouts en production.' },
          { level: 'Medium', title: 'Charge frontend élevée', detail: 'La capacité de la lead frontend dépasse légèrement le seuil prévu.' },
        ],
      },
      {
        id: 'PRJ-IAM', key: 'IAM', name: 'Identity Hub', status: 'À surveiller', healthScore: 72, progress: 64,
        description: 'Unifier les identités, les habilitations et la gouvernance des accès pour les applications internes.',
        owner: 'Sophie Renard', technicalLead: 'Hugo Bernard', sponsor: 'Direction Sécurité',
        startDate: '2026-04-13', endDate: '2026-10-16', currentSprint: 'SPR-18',
        plannedPoints: 180, deliveredPoints: 115, openTickets: 7, openBugs: 3, blockers: 2, members: 6,
        sprintPlatforms: { Web: { plannedPoints: 38, deliveredPoints: 25, totalTickets: 7 }, Mobile: { plannedPoints: 28, deliveredPoints: 20, totalTickets: 6 } },
        repositories: ['identity-api', 'access-console'],
        team: ['Hugo Bernard', 'Chloé Robert', 'Noah Petit', 'Sarah Cohen', 'Émilie Laurent', 'Rayan Dubois'],
        milestones: [
          { name: 'Référentiel des identités', date: '2026-05-29', status: 'Done', detail: 'Modèle d’identité et règles de synchronisation validés.' },
          { name: 'Authentification fédérée', date: '2026-07-24', status: 'Done', detail: 'Connexion des premiers fournisseurs SAML.' },
          { name: 'Console d’habilitation', date: '2026-08-28', status: 'Current', detail: 'Délégation des rôles et circuit de validation.' },
          { name: 'Audit & généralisation', date: '2026-10-16', status: 'Upcoming', detail: 'Journalisation, audit sécurité et déploiement global.' },
        ],
        risks: [
          { level: 'Critical', title: 'Validation sécurité en attente', detail: 'Deux flux d’authentification nécessitent une revue de sécurité.' },
          { level: 'High', title: 'Dépendance annuaire historique', detail: 'La qualité des attributs ralentit les tests de synchronisation.' },
          { level: 'Medium', title: 'Couverture de tests', detail: 'Les scénarios de délégation restent partiellement automatisés.' },
        ],
      },
      {
        id: 'PRJ-DATA', key: 'DATA', name: 'DataOps Insights', status: 'En préparation', healthScore: 91, progress: 31,
        description: 'Industrialiser la collecte des métriques produit et fournir des indicateurs fiables aux équipes métier.',
        owner: 'Camille Petit', technicalLead: 'Mehdi El Amrani', sponsor: 'Direction Data',
        startDate: '2026-07-06', endDate: '2026-12-11', currentSprint: 'SPR-06',
        plannedPoints: 144, deliveredPoints: 45, openTickets: 12, openBugs: 1, blockers: 0, members: 5,
        sprintPlatforms: { Web: { plannedPoints: 31, deliveredPoints: 12, totalTickets: 8 }, Mobile: { plannedPoints: 21, deliveredPoints: 8, totalTickets: 6 } },
        repositories: ['analytics-pipeline', 'insights-dashboard'],
        team: ['Mehdi El Amrani', 'Chloé Robert', 'Noah Petit', 'Émilie Laurent', 'Rayan Dubois'],
        milestones: [
          { name: 'Cadrage des sources', date: '2026-07-24', status: 'Done', detail: 'Sources, responsabilités et contrats de données définis.' },
          { name: 'Pipeline pilote', date: '2026-08-21', status: 'Current', detail: 'Première chaîne de collecte en environnement de test.' },
          { name: 'Qualité & observabilité', date: '2026-10-09', status: 'Upcoming', detail: 'Contrôles de qualité et alertes sur les traitements.' },
          { name: 'Tableaux métier', date: '2026-12-11', status: 'Upcoming', detail: 'Mise à disposition des premiers indicateurs certifiés.' },
        ],
        risks: [
          { level: 'Medium', title: 'Qualité des données sources', detail: 'Deux sources ne disposent pas encore de règles de validation.' },
          { level: 'Low', title: 'Disponibilité métier', detail: 'Les ateliers de définition des KPI doivent être sécurisés.' },
        ],
      },
    ],
    epics: [
      {
        id: 'EPIC-CX', key: 'EPIC-1', name: 'Epic 1', status: 'En cours',
        objective: 'Unifier l’identité, le catalogue et le parcours de souscription sur Web et Mobile.',
        owner: 'Alex Martin', sprintIds: ['SPR-24', 'SPR-23', 'SPR-22'],
      },
      {
        id: 'EPIC-CORE', key: 'EPIC-2', name: 'Epic 2', status: 'Terminé',
        objective: 'Consolider la facturation, l’automatisation et le socle technique de livraison.',
        owner: 'Noah Petit', sprintIds: ['SPR-21', 'SPR-20'],
      },
    ],
    currentSprint: {
      id: 'SPR-24',
      name: 'Sprint 1',
      goal: 'Finaliser le nouveau parcours de souscription et fiabiliser les notifications.',
      startDate: '2026-08-03',
      endDate: '2026-08-14',
      plannedStoryPoints: 74,
      previousVelocity: 51,
      daysRemaining: 6,
    },
    tickets: [
      { id: 'CD-341', title: 'Nouveau tunnel de souscription', platform: 'Web', type: 'Story', status: 'Done', priority: 'High', points: 13, assignee: 'Lina Moreau', reporter: 'Alex Martin', createdAt: '2026-07-28', updatedAt: '2026-08-05', labels: ['frontend', 'conversion'], description: 'Concevoir et intégrer le nouveau parcours de souscription en trois étapes avec validation progressive.' },
      { id: 'CD-344', title: 'Authentification SSO entreprise', platform: 'Web', type: 'Story', status: 'Done', priority: 'Critical', points: 8, assignee: 'Hugo Bernard', reporter: 'Alex Martin', createdAt: '2026-07-29', updatedAt: '2026-08-05', labels: ['backend', 'security'], description: 'Permettre aux comptes entreprise de se connecter via leur fournisseur d’identité compatible SAML.' },
      { id: 'CD-347', title: 'Optimisation des requêtes catalogue', platform: 'Web', type: 'Task', status: 'Done', priority: 'High', points: 8, assignee: 'Mehdi El Amrani', reporter: 'Lina Moreau', createdAt: '2026-07-30', updatedAt: '2026-08-04', labels: ['backend', 'performance'], description: 'Réduire le temps de réponse du catalogue sous 300 ms au percentile 95.' },
      { id: 'CD-350', title: 'Tests E2E du parcours principal mobile', platform: 'Mobile', type: 'Task', status: 'Done', priority: 'Medium', points: 5, assignee: 'Sarah Cohen', reporter: 'Lina Moreau', createdAt: '2026-07-31', updatedAt: '2026-08-06', labels: ['qa', 'automation'], description: 'Automatiser les scénarios critiques de souscription, paiement et confirmation.' },
      { id: 'CD-353', title: 'Notifications push transactionnelles', platform: 'Mobile', type: 'Story', status: 'Done', priority: 'High', points: 13, assignee: 'Chloé Robert', reporter: 'Alex Martin', createdAt: '2026-08-01', updatedAt: '2026-08-06', labels: ['backend', 'notifications'], description: 'Migrer les notifications transactionnelles vers le nouveau service asynchrone.' },
      { id: 'CD-355', title: 'Refonte du tableau des abonnements', platform: 'Web', type: 'Story', status: 'Done', priority: 'Medium', points: 10, assignee: 'Lina Moreau', reporter: 'Alex Martin', createdAt: '2026-08-01', updatedAt: '2026-08-05', labels: ['frontend', 'ux'], description: 'Améliorer la lisibilité, le tri et la consultation des abonnements actifs.' },
      { id: 'CD-358', title: 'Gestion des préférences e-mail', platform: 'Web', type: 'Story', status: 'In Progress', priority: 'High', points: 5, assignee: 'Hugo Bernard', reporter: 'Chloé Robert', createdAt: '2026-08-02', updatedAt: '2026-08-06', labels: ['backend', 'privacy'], description: 'Exposer les préférences de communication et garantir leur prise en compte immédiate.' },
      { id: 'CD-360', title: 'Audit accessibilité de l’application', platform: 'Mobile', type: 'Task', status: 'Testing', priority: 'Medium', points: 5, assignee: 'Sarah Cohen', reporter: 'Lina Moreau', createdAt: '2026-08-03', updatedAt: '2026-08-06', labels: ['qa', 'accessibility'], description: 'Auditer les écrans du parcours principal selon les critères WCAG 2.2 niveau AA.' },
      { id: 'CD-362', title: 'Documentation de l’API publique', platform: 'Web', type: 'Task', status: 'To Do', priority: 'Low', points: 3, assignee: 'Mehdi El Amrani', reporter: 'Hugo Bernard', createdAt: '2026-08-03', updatedAt: '2026-08-04', labels: ['documentation', 'api'], description: 'Documenter les endpoints publics, les erreurs et les exemples d’intégration.' },
      { id: 'CD-364', title: 'Journalisation des exports mobile', platform: 'Mobile', type: 'Task', status: 'To Do', priority: 'Medium', points: 2, assignee: 'Chloé Robert', reporter: 'Alex Martin', createdAt: '2026-08-03', updatedAt: '2026-08-03', labels: ['backend', 'audit'], description: 'Tracer les demandes d’export et leur résultat dans le journal fonctionnel.' },
      { id: 'CD-366', title: 'Validation du fournisseur SMS', platform: 'Mobile', type: 'Task', status: 'Blocked', priority: 'Critical', points: 2, assignee: 'Hugo Bernard', reporter: 'Alex Martin', createdAt: '2026-08-04', updatedAt: '2026-08-06', labels: ['dependency', 'notifications'], description: 'Valider le fournisseur SMS avant l’activation des notifications en production.' },
    ],
    developers: [
      { id: 1, name: 'Lina Moreau', initials: 'LM', role: 'Lead Frontend', teamPlatforms: ['Web'], capacityPoints: 22, assignedPoints: 23, deliveredPoints: 23, availabilityPercent: 80, activeTickets: 0, commits: 48, pullRequests: 6, reviews: 8, codeQuality: 92, mainRepository: 'client-portal', skills: ['JavaScript', 'CSS', 'Accessibilité'], focus: 'Finalisation du nouveau parcours de souscription.', joinedAt: '2024-02-12' },
      { id: 2, name: 'Hugo Bernard', initials: 'HB', role: 'Développeur Backend', teamPlatforms: ['Web', 'Mobile'], capacityPoints: 16, assignedPoints: 15, deliveredPoints: 8, availabilityPercent: 100, activeTickets: 2, commits: 42, pullRequests: 5, reviews: 7, codeQuality: 89, mainRepository: 'identity-api', skills: ['Node.js', 'Sécurité', 'SQL'], focus: 'Préférences utilisateur et sécurisation du SSO.', joinedAt: '2023-09-04' },
      { id: 3, name: 'Mehdi El Amrani', initials: 'ME', role: 'Développeur Full Stack', teamPlatforms: ['Web'], capacityPoints: 18, assignedPoints: 11, deliveredPoints: 8, availabilityPercent: 100, activeTickets: 1, commits: 37, pullRequests: 4, reviews: 6, codeQuality: 91, mainRepository: 'catalog-api', skills: ['Node.js', 'JavaScript', 'Performance'], focus: 'Optimisation des requêtes et documentation API.', joinedAt: '2024-06-17' },
      { id: 4, name: 'Chloé Robert', initials: 'CR', role: 'Développeuse Backend', teamPlatforms: ['Mobile'], capacityPoints: 16, assignedPoints: 15, deliveredPoints: 13, availabilityPercent: 90, activeTickets: 1, commits: 35, pullRequests: 4, reviews: 9, codeQuality: 94, mainRepository: 'notification-service', skills: ['Node.js', 'Messaging', 'Tests'], focus: 'Migration du service de notifications transactionnelles.', joinedAt: '2022-11-21' },
      { id: 5, name: 'Noah Petit', initials: 'NP', role: 'DevOps', teamPlatforms: ['Web', 'Mobile'], capacityPoints: 8, assignedPoints: 0, deliveredPoints: 0, availabilityPercent: 50, activeTickets: 0, commits: 31, pullRequests: 3, reviews: 4, codeQuality: 96, mainRepository: 'infrastructure', skills: ['CI/CD', 'Docker', 'Observabilité'], focus: 'Fiabilisation de la pipeline et des contrôles de sécurité.', joinedAt: '2024-01-08' },
    ],
    testers: [
      { id: 1, name: 'Sarah Cohen', initials: 'SC', role: 'QA Lead', teamPlatforms: ['Web', 'Mobile'], capacityTests: 80, plannedTests: 86, testsExecuted: 86, successRate: 96, availabilityPercent: 100, activeTickets: 2, validatedBugs: 4, bugsFound: 7, automationRate: 68, scenariosAutomated: 54, coverage: 88, deliveredPoints: 5, platformStats: { Web: { ticketsTested: 7, bugsDetected: 5, bugsFixed: 2, rejected: 1 }, Mobile: { ticketsTested: 6, bugsDetected: 2, bugsFixed: 1, rejected: 1 } }, skills: ['Stratégie QA', 'E2E', 'Accessibilité'], focus: 'Recette du parcours principal et audit WCAG.', joinedAt: '2023-03-13' },
      { id: 2, name: 'Émilie Laurent', initials: 'EL', role: 'QA Automation', teamPlatforms: ['Web'], capacityTests: 80, plannedTests: 72, testsExecuted: 72, successRate: 94, availabilityPercent: 100, activeTickets: 1, validatedBugs: 2, bugsFound: 4, automationRate: 84, scenariosAutomated: 67, coverage: 91, deliveredPoints: 0, platformStats: { Web: { ticketsTested: 6, bugsDetected: 2, bugsFixed: 1, rejected: 1 }, Mobile: { ticketsTested: 5, bugsDetected: 2, bugsFixed: 1, rejected: 0 } }, skills: ['Playwright', 'API Testing', 'CI/CD'], focus: 'Automatisation des non-régressions du tunnel client.', joinedAt: '2024-05-06' },
      { id: 3, name: 'Rayan Dubois', initials: 'RD', role: 'Testeur fonctionnel', teamPlatforms: ['Mobile'], capacityTests: 70, plannedTests: 58, testsExecuted: 58, successRate: 91, availabilityPercent: 90, activeTickets: 1, validatedBugs: 3, bugsFound: 5, automationRate: 42, scenariosAutomated: 29, coverage: 82, deliveredPoints: 0, platformStats: { Web: { ticketsTested: 4, bugsDetected: 1, bugsFixed: 1, rejected: 1 }, Mobile: { ticketsTested: 7, bugsDetected: 4, bugsFixed: 1, rejected: 2 } }, skills: ['Recette métier', 'Exploratoire', 'Mobile'], focus: 'Validation fonctionnelle des préférences et notifications.', joinedAt: '2025-01-20' },
    ],
    // Historique individuel fictif utilisé par la page Équipe. Les valeurs sont
    // conservées par sprint pour permettre une consolidation sur plusieurs sprints.
    teamSprintStats: {
      'SPR-24': {
        developers: {
          1: { capacity: 22, assigned: 23, delivered: 23, activeTickets: 0, blockedTickets: 0, commits: 48, pullRequests: 6, bugsLinked: 2, quality: 92 },
          2: { capacity: 16, assigned: 15, delivered: 8, activeTickets: 2, blockedTickets: 1, commits: 42, pullRequests: 5, bugsLinked: 2, quality: 89 },
          3: { capacity: 18, assigned: 11, delivered: 8, activeTickets: 1, blockedTickets: 0, commits: 37, pullRequests: 4, bugsLinked: 1, quality: 91 },
          4: { capacity: 16, assigned: 15, delivered: 13, activeTickets: 1, blockedTickets: 0, commits: 35, pullRequests: 4, bugsLinked: 1, quality: 94 },
          5: { capacity: 8, assigned: 0, delivered: 0, activeTickets: 0, blockedTickets: 0, commits: 31, pullRequests: 3, bugsLinked: 0, quality: 96 },
        },
        testers: {
          1: { capacity: 80, assigned: 86, delivered: 86, activeTickets: 2, blockedTickets: 0, validatedBugs: 4, bugsFound: 7, successRate: 96 },
          2: { capacity: 80, assigned: 72, delivered: 72, activeTickets: 1, blockedTickets: 0, validatedBugs: 2, bugsFound: 4, successRate: 94 },
          3: { capacity: 70, assigned: 58, delivered: 58, activeTickets: 1, blockedTickets: 0, validatedBugs: 3, bugsFound: 5, successRate: 91 },
        },
      },
      'SPR-23': {
        developers: {
          1: { capacity: 20, assigned: 18, delivered: 16, activeTickets: 1, blockedTickets: 0, commits: 43, pullRequests: 5, bugsLinked: 1, quality: 91 },
          2: { capacity: 18, assigned: 17, delivered: 15, activeTickets: 1, blockedTickets: 0, commits: 46, pullRequests: 6, bugsLinked: 1, quality: 90 },
          3: { capacity: 16, assigned: 13, delivered: 11, activeTickets: 0, blockedTickets: 0, commits: 34, pullRequests: 4, bugsLinked: 0, quality: 92 },
          4: { capacity: 14, assigned: 12, delivered: 9, activeTickets: 1, blockedTickets: 0, commits: 30, pullRequests: 3, bugsLinked: 1, quality: 93 },
          5: { capacity: 8, assigned: 4, delivered: 0, activeTickets: 0, blockedTickets: 0, commits: 27, pullRequests: 3, bugsLinked: 0, quality: 95 },
        },
        testers: {
          1: { capacity: 80, assigned: 78, delivered: 75, activeTickets: 1, blockedTickets: 0, validatedBugs: 5, bugsFound: 5, successRate: 96 },
          2: { capacity: 75, assigned: 68, delivered: 66, activeTickets: 1, blockedTickets: 0, validatedBugs: 3, bugsFound: 3, successRate: 97 },
          3: { capacity: 65, assigned: 54, delivered: 51, activeTickets: 1, blockedTickets: 0, validatedBugs: 3, bugsFound: 4, successRate: 94 },
        },
      },
      'SPR-22': {
        developers: {
          1: { capacity: 20, assigned: 17, delivered: 15, activeTickets: 0, blockedTickets: 0, commits: 41, pullRequests: 5, bugsLinked: 1, quality: 93 },
          2: { capacity: 18, assigned: 15, delivered: 12, activeTickets: 1, blockedTickets: 0, commits: 39, pullRequests: 5, bugsLinked: 1, quality: 91 },
          3: { capacity: 16, assigned: 14, delivered: 12, activeTickets: 0, blockedTickets: 0, commits: 45, pullRequests: 5, bugsLinked: 1, quality: 94 },
          4: { capacity: 14, assigned: 11, delivered: 8, activeTickets: 1, blockedTickets: 0, commits: 28, pullRequests: 3, bugsLinked: 0, quality: 92 },
          5: { capacity: 8, assigned: 3, delivered: 0, activeTickets: 0, blockedTickets: 0, commits: 25, pullRequests: 2, bugsLinked: 0, quality: 96 },
        },
        testers: {
          1: { capacity: 78, assigned: 74, delivered: 71, activeTickets: 1, blockedTickets: 0, validatedBugs: 4, bugsFound: 6, successRate: 95 },
          2: { capacity: 75, assigned: 70, delivered: 67, activeTickets: 0, blockedTickets: 0, validatedBugs: 4, bugsFound: 5, successRate: 96 },
          3: { capacity: 65, assigned: 50, delivered: 46, activeTickets: 1, blockedTickets: 0, validatedBugs: 2, bugsFound: 3, successRate: 92 },
        },
      },
      'SPR-21': {
        developers: {
          1: { capacity: 18, assigned: 15, delivered: 13, activeTickets: 0, blockedTickets: 0, commits: 36, pullRequests: 4, bugsLinked: 1, quality: 92 },
          2: { capacity: 18, assigned: 16, delivered: 14, activeTickets: 0, blockedTickets: 0, commits: 44, pullRequests: 5, bugsLinked: 1, quality: 93 },
          3: { capacity: 16, assigned: 13, delivered: 12, activeTickets: 0, blockedTickets: 0, commits: 32, pullRequests: 4, bugsLinked: 0, quality: 93 },
          4: { capacity: 14, assigned: 12, delivered: 10, activeTickets: 0, blockedTickets: 0, commits: 29, pullRequests: 3, bugsLinked: 1, quality: 94 },
          5: { capacity: 10, assigned: 5, delivered: 0, activeTickets: 0, blockedTickets: 0, commits: 34, pullRequests: 4, bugsLinked: 0, quality: 97 },
        },
        testers: {
          1: { capacity: 80, assigned: 76, delivered: 74, activeTickets: 0, blockedTickets: 0, validatedBugs: 4, bugsFound: 5, successRate: 97 },
          2: { capacity: 75, assigned: 66, delivered: 64, activeTickets: 0, blockedTickets: 0, validatedBugs: 3, bugsFound: 4, successRate: 97 },
          3: { capacity: 65, assigned: 52, delivered: 49, activeTickets: 0, blockedTickets: 0, validatedBugs: 3, bugsFound: 4, successRate: 94 },
        },
      },
      'SPR-20': {
        developers: {
          1: { capacity: 18, assigned: 14, delivered: 12, activeTickets: 0, blockedTickets: 0, commits: 33, pullRequests: 4, bugsLinked: 1, quality: 91 },
          2: { capacity: 16, assigned: 14, delivered: 12, activeTickets: 0, blockedTickets: 0, commits: 38, pullRequests: 5, bugsLinked: 1, quality: 92 },
          3: { capacity: 16, assigned: 12, delivered: 10, activeTickets: 0, blockedTickets: 0, commits: 30, pullRequests: 3, bugsLinked: 0, quality: 92 },
          4: { capacity: 14, assigned: 11, delivered: 10, activeTickets: 0, blockedTickets: 0, commits: 27, pullRequests: 3, bugsLinked: 0, quality: 95 },
          5: { capacity: 10, assigned: 6, delivered: 0, activeTickets: 0, blockedTickets: 0, commits: 41, pullRequests: 5, bugsLinked: 0, quality: 97 },
        },
        testers: {
          1: { capacity: 76, assigned: 70, delivered: 67, activeTickets: 0, blockedTickets: 0, validatedBugs: 4, bugsFound: 5, successRate: 96 },
          2: { capacity: 72, assigned: 64, delivered: 61, activeTickets: 0, blockedTickets: 0, validatedBugs: 3, bugsFound: 3, successRate: 96 },
          3: { capacity: 62, assigned: 48, delivered: 45, activeTickets: 0, blockedTickets: 0, validatedBugs: 2, bugsFound: 3, successRate: 93 },
        },
      },
    },
    commits: [
      { sha: 'a72f3c1', author: 'Lina Moreau', initials: 'LM', message: 'feat: finalise le parcours de souscription', repository: 'client-portal', minutesAgo: 18 },
      { sha: '9be48d2', author: 'Hugo Bernard', initials: 'HB', message: 'fix: sécurise le renouvellement des jetons SSO', repository: 'identity-api', minutesAgo: 42 },
      { sha: 'c18e905', author: 'Mehdi El Amrani', initials: 'ME', message: 'perf: réduit le temps de réponse du catalogue', repository: 'catalog-api', minutesAgo: 68 },
      { sha: '4f0bc77', author: 'Chloé Robert', initials: 'CR', message: 'test: complète la couverture des notifications', repository: 'notification-service', minutesAgo: 105 },
    ],
    pullRequests: [
      { id: 184, title: 'Nouveau parcours de souscription', status: 'Merged', author: 'Lina Moreau', repository: 'client-portal', createdAt: '2026-08-02', updatedAt: '2026-08-05', additions: 268, deletions: 42, comments: 7, reviews: 3, reviewers: ['Hugo Bernard', 'Sarah Cohen'], checks: 'Passed', sourceBranch: 'feat/subscription-flow', targetBranch: 'main', firstReviewHours: 4, mergeHours: 18, description: 'Intègre le nouveau tunnel de souscription en trois étapes et les validations associées.' },
      { id: 187, title: 'Préférences de communication', status: 'Open', author: 'Hugo Bernard', repository: 'identity-api', createdAt: '2026-08-03', updatedAt: '2026-08-06', additions: 510, deletions: 97, comments: 4, reviews: 1, reviewers: ['Chloé Robert'], checks: 'Pending', sourceBranch: 'feat/email-preferences', targetBranch: 'main', firstReviewHours: 22, mergeHours: null, description: 'Expose les préférences utilisateur et sécurise leur mise à jour.' },
      { id: 189, title: 'Correctifs accessibilité', status: 'Review', author: 'Sarah Cohen', repository: 'client-portal', createdAt: '2026-08-04', updatedAt: '2026-08-06', additions: 95, deletions: 18, comments: 6, reviews: 2, reviewers: ['Lina Moreau', 'Rayan Dubois'], checks: 'Failed', sourceBranch: 'fix/wcag-audit', targetBranch: 'main', firstReviewHours: 8, mergeHours: null, description: 'Corrige les contrastes, les labels et la navigation clavier identifiés pendant l’audit.' },
      { id: 191, title: 'Optimisation catalogue', status: 'Merged', author: 'Mehdi El Amrani', repository: 'catalog-api', createdAt: '2026-08-01', updatedAt: '2026-08-04', additions: 184, deletions: 75, comments: 5, reviews: 2, reviewers: ['Hugo Bernard', 'Chloé Robert'], checks: 'Passed', sourceBranch: 'perf/catalog-queries', targetBranch: 'main', firstReviewHours: 3, mergeHours: 28, description: 'Réduit les temps de réponse du catalogue grâce à la mise en cache et aux nouveaux index.' },
      { id: 193, title: 'Migration des notifications SMS', status: 'Open', author: 'Chloé Robert', repository: 'notification-service', createdAt: '2026-08-04', updatedAt: '2026-08-06', additions: 820, deletions: 210, comments: 0, reviews: 0, reviewers: [], checks: 'Pending', sourceBranch: 'feat/sms-provider', targetBranch: 'main', firstReviewHours: null, mergeHours: null, description: 'Prépare la migration vers le nouveau fournisseur SMS et son mécanisme de repli.' },
      { id: 195, title: 'Composants du tableau d’abonnements', status: 'Review', author: 'Lina Moreau', repository: 'client-portal', createdAt: '2026-08-05', updatedAt: '2026-08-06', additions: 143, deletions: 36, comments: 3, reviews: 1, reviewers: ['Sarah Cohen'], checks: 'Passed', sourceBranch: 'feat/subscription-table', targetBranch: 'main', firstReviewHours: 6, mergeHours: null, description: 'Ajoute le tri, la pagination et les nouveaux états visuels du tableau.' },
      { id: 197, title: 'Mise à jour de la pipeline de déploiement', status: 'Merged', author: 'Noah Petit', repository: 'infrastructure', createdAt: '2026-08-03', updatedAt: '2026-08-05', additions: 76, deletions: 20, comments: 2, reviews: 2, reviewers: ['Mehdi El Amrani'], checks: 'Passed', sourceBranch: 'chore/deployment-pipeline', targetBranch: 'main', firstReviewHours: 5, mergeHours: 14, description: 'Parallélise les tests et ajoute le contrôle de sécurité avant déploiement.' },
      { id: 198, title: 'Gestion centralisée des erreurs SSO', status: 'Draft', author: 'Hugo Bernard', repository: 'identity-api', createdAt: '2026-08-06', updatedAt: '2026-08-06', additions: 45, deletions: 8, comments: 0, reviews: 0, reviewers: [], checks: 'Pending', sourceBranch: 'wip/sso-errors', targetBranch: 'main', firstReviewHours: null, mergeHours: null, description: 'Prototype la gestion centralisée des erreurs d’authentification.' },
    ],
    githubDailyActivity: [
      { label: '28 juil.', commits: 14, opened: 1, merged: 0 },
      { label: '29 juil.', commits: 18, opened: 0, merged: 1 },
      { label: '30 juil.', commits: 21, opened: 1, merged: 0 },
      { label: '31 juil.', commits: 16, opened: 0, merged: 1 },
      { label: '1 août', commits: 25, opened: 2, merged: 0 },
      { label: '2 août', commits: 12, opened: 1, merged: 1 },
      { label: '3 août', commits: 27, opened: 2, merged: 0 },
      { label: '4 août', commits: 23, opened: 2, merged: 1 },
      { label: '5 août', commits: 31, opened: 1, merged: 2 },
      { label: '6 août', commits: 26, opened: 1, merged: 0 },
    ],
    repositories: [
      { name: 'client-portal', language: 'JavaScript', commits: 68, openPullRequests: 2, coverage: 87, defaultBranch: 'main' },
      { name: 'identity-api', language: 'Node.js', commits: 47, openPullRequests: 2, coverage: 91, defaultBranch: 'main' },
      { name: 'catalog-api', language: 'Node.js', commits: 42, openPullRequests: 0, coverage: 89, defaultBranch: 'main' },
      { name: 'notification-service', language: 'Node.js', commits: 36, openPullRequests: 1, coverage: 84, defaultBranch: 'main' },
    ],
    bugs: [
      { id: 'BUG-91', title: 'Double notification après reconnexion', platform: 'Mobile', severity: 'Major', status: 'Open', assignee: 'Chloé Robert', reporter: 'Sarah Cohen', createdAt: '2026-08-01', updatedAt: '2026-08-06', ageDays: 5, impact: 'Élevé', environment: 'Production', linkedTicket: 'CD-353', targetDays: 3, description: 'Une reconnexion réseau déclenche deux fois la notification de confirmation.', recommendation: 'Ajouter une clé d’idempotence avant le prochain déploiement.' },
      { id: 'BUG-94', title: 'Contraste insuffisant sur le portail', platform: 'Web', severity: 'Minor', status: 'In Progress', assignee: 'Lina Moreau', reporter: 'Sarah Cohen', createdAt: '2026-08-02', updatedAt: '2026-08-06', ageDays: 4, impact: 'Modéré', environment: 'Préproduction', linkedTicket: 'CD-355', targetDays: 7, description: 'Plusieurs composants secondaires ne respectent pas le contraste WCAG attendu.', recommendation: 'Appliquer les nouveaux tokens de couleur puis relancer l’audit automatique.' },
      { id: 'BUG-96', title: 'Timeout lors d’un export volumineux', platform: 'Web', severity: 'Critical', status: 'Open', assignee: 'Mehdi El Amrani', reporter: 'Alex Martin', createdAt: '2026-07-30', updatedAt: '2026-08-06', ageDays: 7, impact: 'Critique', environment: 'Production', linkedTicket: 'CD-347', targetDays: 1, description: 'Les exports supérieurs à 50 000 lignes expirent avant la génération du fichier.', recommendation: 'Basculer la génération en tâche asynchrone et notifier l’utilisateur à la fin.' },
      { id: 'BUG-98', title: 'Tri incorrect sur la colonne date', platform: 'Web', severity: 'Minor', status: 'Open', assignee: 'Lina Moreau', reporter: 'Rayan Dubois', createdAt: '2026-08-03', updatedAt: '2026-08-05', ageDays: 3, impact: 'Faible', environment: 'Préproduction', linkedTicket: 'CD-355', targetDays: 7, description: 'Le tri utilise la chaîne affichée au lieu de la valeur ISO de la date.', recommendation: 'Trier sur le timestamp source et ajouter un test de non-régression.' },
      { id: 'BUG-99', title: 'Session expirée sans redirection', platform: 'Web', severity: 'Major', status: 'Open', assignee: 'Hugo Bernard', reporter: 'Sarah Cohen', createdAt: '2026-08-02', updatedAt: '2026-08-06', ageDays: 4, impact: 'Élevé', environment: 'Production', linkedTicket: 'CD-344', targetDays: 3, description: 'Après expiration, certaines requêtes échouent sans rediriger vers la connexion.', recommendation: 'Centraliser la gestion des réponses 401 dans l’intercepteur HTTP.' },
      { id: 'BUG-101', title: 'Libellé mobile tronqué', platform: 'Mobile', severity: 'Minor', status: 'Closed', assignee: 'Lina Moreau', reporter: 'Rayan Dubois', createdAt: '2026-08-04', updatedAt: '2026-08-05', ageDays: 1, impact: 'Faible', environment: 'Préproduction', linkedTicket: 'CD-350', targetDays: 7, description: 'Le libellé du bouton de confirmation était tronqué sous 360 pixels.', recommendation: 'Correctif livré et validé par la QA.' },
    ],
    bugTrend: [
      { sprint: 'Sprint 5', created: 8, resolved: 6 },
      { sprint: 'Sprint 4', created: 6, resolved: 7 },
      { sprint: 'Sprint 3', created: 7, resolved: 5 },
      { sprint: 'Sprint 2', created: 5, resolved: 6 },
      { sprint: 'Sprint 1', created: 6, resolved: 1 },
    ],
    sprints: [
      {
        id: 'SPR-24', name: 'Sprint 1', status: 'En cours',
        goal: 'Finaliser le nouveau parcours de souscription et fiabiliser les notifications.',
        startDate: '2026-08-03', endDate: '2026-08-14', plannedPoints: 74, deliveredPoints: 57,
        tickets: { toDo: 2, inProgress: 1, testing: 1, done: 6, blocked: 1 }, openBugs: 5,
        platforms: {
          Web: { plannedPoints: 47, deliveredPoints: 39, tickets: { toDo: 1, inProgress: 1, testing: 0, done: 4, blocked: 0 }, openBugs: 4, fixedBugs: 0, criticalBugs: 1 },
          Mobile: { plannedPoints: 27, deliveredPoints: 18, tickets: { toDo: 1, inProgress: 0, testing: 1, done: 2, blocked: 1 }, openBugs: 1, fixedBugs: 1, criticalBugs: 0 },
        },
        burndown: [74, 70, 64, 58, 50, 42, 35, 29, 22, 17],
      },
      {
        id: 'SPR-23', name: 'Sprint 2', status: 'Terminé',
        goal: 'Déployer le SSO entreprise et renforcer la gestion des sessions utilisateurs.',
        startDate: '2026-07-20', endDate: '2026-07-31', plannedPoints: 68, deliveredPoints: 51,
        tickets: { toDo: 0, inProgress: 0, testing: 0, done: 10, blocked: 0 }, openBugs: 1,
        platforms: {
          Web: { plannedPoints: 40, deliveredPoints: 32, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 6, blocked: 0 }, openBugs: 1, fixedBugs: 3, criticalBugs: 0 },
          Mobile: { plannedPoints: 28, deliveredPoints: 19, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 4, blocked: 0 }, openBugs: 0, fixedBugs: 2, criticalBugs: 0 },
        },
        burndown: [68, 65, 59, 53, 46, 39, 33, 27, 21, 17],
      },
      {
        id: 'SPR-22', name: 'Sprint 3', status: 'Terminé',
        goal: 'Réduire les temps de réponse du catalogue et stabiliser les imports produits.',
        startDate: '2026-07-06', endDate: '2026-07-17', plannedPoints: 63, deliveredPoints: 47,
        tickets: { toDo: 0, inProgress: 0, testing: 0, done: 9, blocked: 0 }, openBugs: 0,
        platforms: {
          Web: { plannedPoints: 38, deliveredPoints: 30, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 5, blocked: 0 }, openBugs: 0, fixedBugs: 4, criticalBugs: 0 },
          Mobile: { plannedPoints: 25, deliveredPoints: 17, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 4, blocked: 0 }, openBugs: 0, fixedBugs: 1, criticalBugs: 0 },
        },
        burndown: [63, 60, 55, 50, 43, 37, 31, 25, 20, 16],
      },
      {
        id: 'SPR-21', name: 'Sprint 4', status: 'Terminé',
        goal: 'Automatiser les contrôles de facturation et améliorer le suivi des paiements.',
        startDate: '2026-06-22', endDate: '2026-07-03', plannedPoints: 60, deliveredPoints: 49,
        tickets: { toDo: 0, inProgress: 0, testing: 0, done: 11, blocked: 0 }, openBugs: 2,
        platforms: {
          Web: { plannedPoints: 34, deliveredPoints: 30, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 6, blocked: 0 }, openBugs: 1, fixedBugs: 3, criticalBugs: 0 },
          Mobile: { plannedPoints: 26, deliveredPoints: 19, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 5, blocked: 0 }, openBugs: 1, fixedBugs: 2, criticalBugs: 0 },
        },
        burndown: [60, 55, 50, 43, 38, 31, 25, 19, 14, 11],
      },
      {
        id: 'SPR-20', name: 'Sprint 5', status: 'Terminé',
        goal: 'Mettre à niveau le socle applicatif et consolider la chaîne de déploiement.',
        startDate: '2026-06-08', endDate: '2026-06-19', plannedPoints: 58, deliveredPoints: 44,
        tickets: { toDo: 0, inProgress: 0, testing: 0, done: 8, blocked: 0 }, openBugs: 1,
        platforms: {
          Web: { plannedPoints: 35, deliveredPoints: 28, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 5, blocked: 0 }, openBugs: 1, fixedBugs: 3, criticalBugs: 0 },
          Mobile: { plannedPoints: 23, deliveredPoints: 16, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 3, blocked: 0 }, openBugs: 0, fixedBugs: 2, criticalBugs: 0 },
        },
        burndown: [58, 54, 49, 45, 39, 34, 28, 23, 18, 14],
      },
    ],
    velocityHistory: [
      { sprint: 'Sprint 5', points: 44 },
      { sprint: 'Sprint 4', points: 49 },
      { sprint: 'Sprint 3', points: 47 },
      { sprint: 'Sprint 2', points: 51 },
      { sprint: 'Sprint 1', points: 57 },
    ],
  };

  function applyPersonAliases(value) {
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        if (typeof item === 'string' && PERSON_ALIASES[item]) {
          value[index] = PERSON_ALIASES[item];
        } else {
          applyPersonAliases(item);
        }
      });
      return;
    }
    if (!value || typeof value !== 'object') return;
    Object.keys(value).forEach((key) => {
      const currentValue = value[key];
      if (typeof currentValue === 'string' && PERSON_ALIASES[currentValue]) {
        value[key] = PERSON_ALIASES[currentValue];
      } else {
        applyPersonAliases(currentValue);
      }
    });
  }

  applyPersonAliases(data);
  data.developers.forEach((developer, index) => { developer.initials = `D${index + 1}`; });
  data.testers.forEach((tester, index) => { tester.initials = `T${index + 1}`; });
  data.commits.forEach((commit) => {
    const developer = data.developers.find((member) => member.name === commit.author);
    const tester = data.testers.find((member) => member.name === commit.author);
    commit.initials = developer?.initials || tester?.initials || commit.initials;
  });

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function getDashboardData() {
    return clone(data);
  }

  function getCurrentSprint() {
    return clone(data.currentSprint);
  }

  function getTickets() {
    return clone(data.tickets);
  }

  function getTicketsByPlatform(platform = 'All') {
    const normalizedPlatform = String(platform).trim().toLowerCase();
    const platformMap = { all: 'All', web: 'Web', mobile: 'Mobile' };
    const selectedPlatform = platformMap[normalizedPlatform];

    if (!selectedPlatform) {
      return [];
    }

    const tickets = selectedPlatform === 'All'
      ? data.tickets
      : data.tickets.filter((ticket) => ticket.platform === selectedPlatform);

    return clone(tickets);
  }

  function getBugs() {
    return clone(data.bugs);
  }

  function getBugsByPlatform(platform = 'All') {
    const selectedPlatform = String(platform).trim().toLowerCase();
    if (selectedPlatform === 'all') return clone(data.bugs);
    return clone(data.bugs.filter((bug) => bug.platform.toLowerCase() === selectedPlatform));
  }

  function getBugTrend() {
    return clone(data.bugTrend);
  }

  function getTeam() {
    return { developers: clone(data.developers), testers: clone(data.testers) };
  }

  function getGithubActivity() {
    return {
      commits: clone(data.commits),
      pullRequests: clone(data.pullRequests),
      dailyActivity: clone(data.githubDailyActivity),
      repositories: clone(data.repositories),
    };
  }

  function getSprints() {
    return clone(data.sprints);
  }

  function getEpics() {
    return clone(data.epics);
  }

  function getProjects() {
    return clone(data.projects);
  }

  function getProjectById(projectId) {
    const project = data.projects.find((item) => item.id === projectId);
    return project ? clone(project) : null;
  }

  function getSprintById(sprintId) {
    const sprint = data.sprints.find((item) => item.id === sprintId);
    return sprint ? clone(sprint) : null;
  }

  window.FakeDataService = Object.freeze({
    getDashboardData,
    getCurrentSprint,
    getTickets,
    getTicketsByPlatform,
    getBugs,
    getBugsByPlatform,
    getBugTrend,
    getTeam,
    getGithubActivity,
    getSprints,
    getEpics,
    getProjects,
    getProjectById,
    getSprintById,
  });
}());
