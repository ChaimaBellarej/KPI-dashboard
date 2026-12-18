(function createFakeDataService(globalScope) {
  const EPIC_KEYS = Object.freeze({
    'EPIC-AUTH': 'SCRUM-E1',
    'EPIC-TASK': 'SCRUM-E2',
    'EPIC-DASH': 'SCRUM-E3',
  });

  function ticket(id, title, platform, type, status, priority, points, assignee, reporter, epicId, sprintId, dates, labels, description) {
    return {
      id, key: id, title, summary: title, platform, type, status, priority, points, assignee, reporter,
      epicId, epicKey: EPIC_KEYS[epicId], sprintId, sprintIds: [sprintId],
      createdAt: dates[0], updatedAt: dates[1], labels, description,
    };
  }

  function bug(id, title, platform, severity, status, priority, assignee, reporter, epicId, sprintId, dates, ageDays, impact, linkedTicket, targetDays, description, recommendation) {
    return {
      id, title, platform, severity, status, priority, assignee, reporter, epicId, sprintId, sprintIds: [sprintId],
      createdAt: dates[0], updatedAt: dates[1], ageDays, impact, environment: status === 'Open' ? 'Production pilote' : 'Préproduction',
      linkedTicket, targetDays, description, recommendation,
    };
  }

  const data = {
    source: 'mock',
    project: { key: 'SCRUM', name: 'TaskFlow Development' },
    sources: { jira: 'mock', github: 'mock', sql: 'mock' },
    capabilities: { teamCapacity: true, teamQuality: true, qaMetrics: true },
    epics: [
      { id: 'EPIC-TASK', key: 'SCRUM-E2', name: 'Gestion des tâches Web et mobile', status: 'En cours', objective: 'Fluidifier la création, le suivi et la synchronisation des tâches sur Web et Mobile.', owner: 'Karim Jaziri', sprintIds: ['SPR-06', 'SPR-03'] },
      { id: 'EPIC-AUTH', key: 'SCRUM-E1', name: 'Accès sécurisé à TaskFlow', status: 'Terminé', objective: 'Sécuriser la connexion, la validation des mots de passe et la gestion des sessions.', owner: 'Youssef Gharbi', sprintIds: ['SPR-04'] },
      { id: 'EPIC-DASH', key: 'SCRUM-E3', name: 'Suivi de l’avancement du projet', status: 'Terminé', objective: 'Rendre le pilotage du projet lisible, rapide et responsive sur tous les écrans.', owner: 'Amine Ben Salah', sprintIds: ['SPR-05'] },
    ],
    currentSprint: {
      id: 'SPR-06', name: 'Sprint 6 – Synchronisation mobile', status: 'En cours',
      goal: 'Finaliser le flux de gestion des tâches et stabiliser la synchronisation Mobile.',
      startDate: '2026-08-17', endDate: '2026-08-28', plannedStoryPoints: 44, previousVelocity: 16, daysRemaining: 3,
    },
    tickets: [
      ticket('SCRUM-24', 'Create task quick-add workflow', 'Web', 'Story', 'Done', 'High', 5, 'Amine Ben Salah', 'Mariem Khelifi', 'EPIC-TASK', 'SPR-06', ['2026-08-13', '2026-08-19'], ['web', 'frontend', 'task'], 'Ajouter une création rapide de tâche avec validation progressive.'),
      ticket('SCRUM-25', 'Implement mobile task list', 'Mobile', 'Story', 'Done', 'High', 5, 'Rania Trabelsi', 'Oussama Ben Yedder', 'EPIC-TASK', 'SPR-06', ['2026-08-13', '2026-08-20'], ['mobile', 'task-list'], 'Afficher les tâches mobiles avec pagination et états de chargement.'),
      ticket('SCRUM-26', 'Integrate task status API', 'Web', 'Story', 'Done', 'High', 5, 'Youssef Gharbi', 'Karim Jaziri', 'EPIC-TASK', 'SPR-06', ['2026-08-14', '2026-08-20'], ['web', 'backend', 'api'], 'Exposer et intégrer les transitions de statut autorisées.'),
      ticket('SCRUM-27', 'Prevent duplicate task creation', 'Web', 'Bug', 'Done', 'Medium', 3, 'Karim Jaziri', 'Mariem Khelifi', 'EPIC-TASK', 'SPR-06', ['2026-08-17', '2026-08-21'], ['web', 'bug', 'idempotency'], 'Empêcher la création en double après plusieurs clics rapides.'),
      ticket('SCRUM-28', 'Add sprint progress widget', 'Web', 'Story', 'Done', 'Medium', 5, 'Amine Ben Salah', 'Karim Jaziri', 'EPIC-TASK', 'SPR-06', ['2026-08-14', '2026-08-22'], ['web', 'dashboard', 'progress'], 'Afficher l’avancement du sprint à partir des tâches du périmètre.'),
      ticket('SCRUM-29', 'Improve task search and filters', 'Web', 'Story', 'Done', 'Medium', 3, 'Amine Ben Salah', 'Oussama Ben Yedder', 'EPIC-TASK', 'SPR-06', ['2026-08-15', '2026-08-23'], ['web', 'search', 'filters'], 'Combiner recherche textuelle, statut et priorité sans rechargement.'),
      ticket('SCRUM-30', 'Add offline task synchronization', 'Mobile', 'Story', 'Done', 'High', 5, 'Rania Trabelsi', 'Karim Jaziri', 'EPIC-TASK', 'SPR-06', ['2026-08-14', '2026-08-23'], ['mobile', 'offline', 'sync'], 'Mettre en file les changements hors ligne puis résoudre les conflits à la reconnexion.'),
      ticket('SCRUM-31', 'Validate mobile task workflow', 'Mobile', 'Task', 'Testing', 'Medium', 2, 'Mariem Khelifi', 'Rania Trabelsi', 'EPIC-TASK', 'SPR-06', ['2026-08-18', '2026-08-25'], ['mobile', 'qa', 'regression'], 'Exécuter la recette du cycle complet de création et de clôture d’une tâche.'),
      ticket('SCRUM-32', 'Configure task reminder notifications', 'Mobile', 'Task', 'To Do', 'Low', 1, 'Rania Trabelsi', 'Oussama Ben Yedder', 'EPIC-TASK', 'SPR-06', ['2026-08-19', '2026-08-19'], ['mobile', 'notifications'], 'Configurer les rappels locaux selon l’échéance de la tâche.'),
      ticket('SCRUM-33', 'Expose task permissions API', 'Web', 'Story', 'Blocked', 'High', 2, 'Karim Jaziri', 'Youssef Gharbi', 'EPIC-TASK', 'SPR-06', ['2026-08-17', '2026-08-25'], ['web', 'backend', 'blocked'], 'Bloqué dans l’attente de la validation métier de la matrice des permissions.'),
      ticket('SCRUM-34', 'Integrate mobile attachment upload', 'Mobile', 'Story', 'Blocked', 'Medium', 3, 'Rania Trabelsi', 'Mariem Khelifi', 'EPIC-TASK', 'SPR-06', ['2026-08-18', '2026-08-25'], ['mobile', 'attachment', 'blocked'], 'Bloqué par l’indisponibilité de l’API de stockage des pièces jointes.'),
      ticket('SCRUM-35', 'Fix stale sprint completion percentage', 'Web', 'Bug', 'Testing', 'High', 2, 'Karim Jaziri', 'Oussama Ben Yedder', 'EPIC-TASK', 'SPR-06', ['2026-08-20', '2026-08-25'], ['web', 'bug', 'kpi'], 'Le pourcentage reste obsolète après une transition rapide de statut.'),
      ticket('SCRUM-36', 'Fix mobile task list freeze after refresh', 'Mobile', 'Bug', 'In Progress', 'Critical', 3, 'Youssef Gharbi', 'Mariem Khelifi', 'EPIC-TASK', 'SPR-06', ['2026-08-21', '2026-08-25'], ['mobile', 'bug', 'critical'], 'Un conflit de synchronisation bloque la liste après un rafraîchissement réseau.'),

      ticket('SCRUM-20', 'Fix responsive dashboard layout', 'Web', 'Bug', 'Done', 'Medium', 3, 'Amine Ben Salah', 'Oussama Ben Yedder', 'EPIC-DASH', 'SPR-05', ['2026-07-31', '2026-08-06'], ['web', 'bug', 'responsive'], 'Corriger le chevauchement des cartes sur les petits écrans.'),
      ticket('SCRUM-21', 'Add dashboard KPI cards', 'Web', 'Story', 'Done', 'High', 5, 'Amine Ben Salah', 'Karim Jaziri', 'EPIC-DASH', 'SPR-05', ['2026-07-30', '2026-08-08'], ['web', 'dashboard', 'kpi'], 'Présenter les indicateurs de sprint dans des cartes accessibles.'),
      ticket('SCRUM-22', 'Create mobile progress charts', 'Mobile', 'Story', 'Done', 'Medium', 5, 'Rania Trabelsi', 'Mariem Khelifi', 'EPIC-DASH', 'SPR-05', ['2026-07-31', '2026-08-11'], ['mobile', 'charts', 'dashboard'], 'Adapter les graphiques d’avancement aux écrans mobiles.'),
      ticket('SCRUM-23', 'Optimize dashboard loading', 'Web', 'Bug', 'Done', 'High', 3, 'Karim Jaziri', 'Mariem Khelifi', 'EPIC-DASH', 'SPR-05', ['2026-08-04', '2026-08-13'], ['web', 'bug', 'performance'], 'Éviter les recalculs inutiles pendant le changement de filtre.'),

      ticket('SCRUM-16', 'Implement user login form', 'Web', 'Story', 'Done', 'High', 5, 'Amine Ben Salah', 'Mariem Khelifi', 'EPIC-AUTH', 'SPR-04', ['2026-07-16', '2026-07-23'], ['web', 'authentication'], 'Créer le formulaire de connexion et ses états accessibles.'),
      ticket('SCRUM-17', 'Add password validation rules', 'Web', 'Story', 'Done', 'Medium', 3, 'Youssef Gharbi', 'Karim Jaziri', 'EPIC-AUTH', 'SPR-04', ['2026-07-16', '2026-07-24'], ['web', 'security'], 'Valider les règles de mot de passe côté service.'),
      ticket('SCRUM-18', 'Redirect expired sessions to login', 'Web', 'Bug', 'Done', 'Critical', 3, 'Karim Jaziri', 'Oussama Ben Yedder', 'EPIC-AUTH', 'SPR-04', ['2026-07-21', '2026-07-28'], ['web', 'bug', 'security'], 'Rediriger proprement les sessions expirées sans perdre le contexte.'),
      ticket('SCRUM-19', 'Add biometric login on mobile', 'Mobile', 'Story', 'Done', 'Medium', 5, 'Rania Trabelsi', 'Mariem Khelifi', 'EPIC-AUTH', 'SPR-04', ['2026-07-17', '2026-07-29'], ['mobile', 'authentication', 'biometric'], 'Permettre une reconnexion biométrique après une première authentification.'),

      ticket('SCRUM-13', 'Create task creation workflow', 'Web', 'Story', 'Done', 'High', 5, 'Amine Ben Salah', 'Karim Jaziri', 'EPIC-TASK', 'SPR-03', ['2026-07-01', '2026-07-09'], ['web', 'task'], 'Mettre en place le premier workflow de création des tâches.'),
      ticket('SCRUM-14', 'Create task status service', 'Web', 'Story', 'Done', 'High', 5, 'Youssef Gharbi', 'Karim Jaziri', 'EPIC-TASK', 'SPR-03', ['2026-07-01', '2026-07-10'], ['web', 'backend', 'api'], 'Centraliser les règles de transition du statut des tâches.'),
      ticket('SCRUM-15', 'Build initial mobile task list', 'Mobile', 'Story', 'Done', 'Medium', 5, 'Rania Trabelsi', 'Oussama Ben Yedder', 'EPIC-TASK', 'SPR-03', ['2026-07-02', '2026-07-14'], ['mobile', 'task-list'], 'Construire la première version de la liste des tâches mobiles.'),
    ],
    developers: [
      { id: 1, name: 'Amine Ben Salah', username: 'amine.bensalah', initials: 'AB', role: 'Développeur Frontend', teamPlatforms: ['Web'], capacityPoints: 15, assignedPoints: 13, deliveredPoints: 13, availabilityPercent: 100, activeTickets: 0, commits: 18, pullRequests: 2, reviews: 2, codeQuality: 95, mainRepository: 'taskflow-web', skills: ['React', 'CSS', 'Accessibilité'], focus: 'Recherche de tâches et expérience Web.', joinedAt: '2025-02-10' },
      { id: 2, name: 'Rania Trabelsi', username: 'rania.trabelsi', initials: 'RT', role: 'Développeuse Mobile', teamPlatforms: ['Mobile'], capacityPoints: 13, assignedPoints: 14, deliveredPoints: 10, availabilityPercent: 100, activeTickets: 2, commits: 15, pullRequests: 2, reviews: 2, codeQuality: 84, mainRepository: 'taskflow-mobile', skills: ['React Native', 'Offline first', 'UX Mobile'], focus: 'Synchronisation hors ligne et pièces jointes.', joinedAt: '2024-09-16' },
      { id: 3, name: 'Youssef Gharbi', username: 'youssef.gharbi', initials: 'YG', role: 'Développeur Backend', teamPlatforms: ['Web', 'Mobile'], capacityPoints: 12, assignedPoints: 8, deliveredPoints: 5, availabilityPercent: 100, activeTickets: 1, commits: 14, pullRequests: 2, reviews: 2, codeQuality: 88, mainRepository: 'taskflow-api', skills: ['Node.js', 'SQL', 'Sécurité'], focus: 'API des statuts et correction de la synchronisation.', joinedAt: '2024-04-08' },
      { id: 4, name: 'Karim Jaziri', username: 'karim.jaziri', initials: 'KJ', role: 'Développeur Full Stack', teamPlatforms: ['Web', 'Mobile'], capacityPoints: 10, assignedPoints: 7, deliveredPoints: 3, availabilityPercent: 90, activeTickets: 2, commits: 11, pullRequests: 2, reviews: 2, codeQuality: 86, mainRepository: 'taskflow-app', skills: ['React', 'Node.js', 'Tests'], focus: 'Permissions et fiabilité des indicateurs.', joinedAt: '2025-01-06' },
    ],
    testers: [
      { id: 1, name: 'Mariem Khelifi', username: 'mariem.khelifi', initials: 'MK', role: 'QA Engineer', teamPlatforms: ['Web', 'Mobile'], capacityTests: 48, plannedTests: 46, testsExecuted: 42, successRate: 91, availabilityPercent: 100, activeTickets: 1, validatedBugs: 2, bugsFound: 4, automationRate: 65, scenariosAutomated: 28, coverage: 84, deliveredPoints: 2, platformStats: { Web: { ticketsTested: 6, bugsDetected: 2, bugsFixed: 1, rejected: 1 }, Mobile: { ticketsTested: 7, bugsDetected: 2, bugsFixed: 0, rejected: 2 } }, skills: ['Test API', 'E2E', 'Mobile'], focus: 'Recette Mobile et scénarios de synchronisation.', joinedAt: '2024-11-04' },
      { id: 2, name: 'Oussama Ben Yedder', username: 'oussama.benyedder', initials: 'OB', role: 'Software Tester', teamPlatforms: ['Web', 'Mobile'], capacityTests: 36, plannedTests: 32, testsExecuted: 29, successRate: 94, availabilityPercent: 100, activeTickets: 0, validatedBugs: 2, bugsFound: 2, automationRate: 40, scenariosAutomated: 12, coverage: 76, deliveredPoints: 0, platformStats: { Web: { ticketsTested: 5, bugsDetected: 2, bugsFixed: 2, rejected: 0 }, Mobile: { ticketsTested: 3, bugsDetected: 0, bugsFixed: 0, rejected: 1 } }, skills: ['Recette fonctionnelle', 'Exploratoire', 'Responsive'], focus: 'Non-régression Web et validation des KPI.', joinedAt: '2025-03-03' },
    ],
    teamSprintStats: {
      'SPR-06': {
        developers: {
          1: { capacity: 15, assigned: 13, delivered: 13, activeTickets: 0, blockedTickets: 0, commits: 18, mergeCommits: 2, pullRequests: 2, mergedPullRequests: 2, reviews: 2, approvals: 2, bugsLinked: 0, quality: 95 },
          2: { capacity: 13, assigned: 14, delivered: 10, activeTickets: 2, blockedTickets: 1, commits: 15, mergeCommits: 1, pullRequests: 2, mergedPullRequests: 2, reviews: 2, approvals: 1, bugsLinked: 1, quality: 84 },
          3: { capacity: 12, assigned: 8, delivered: 5, activeTickets: 1, blockedTickets: 0, commits: 14, mergeCommits: 2, pullRequests: 2, mergedPullRequests: 1, reviews: 2, approvals: 2, bugsLinked: 1, quality: 88 },
          4: { capacity: 10, assigned: 7, delivered: 3, activeTickets: 2, blockedTickets: 1, commits: 11, mergeCommits: 1, pullRequests: 2, mergedPullRequests: 1, reviews: 2, approvals: 1, bugsLinked: 2, quality: 86 },
        },
        testers: {
          1: { capacity: 48, assigned: 46, delivered: 42, activeTickets: 1, blockedTickets: 0, validatedBugs: 2, bugsFound: 4, successRate: 91 },
          2: { capacity: 36, assigned: 32, delivered: 29, activeTickets: 0, blockedTickets: 0, validatedBugs: 2, bugsFound: 2, successRate: 94 },
        },
      },
      'SPR-05': {
        developers: {
          1: { capacity: 13, assigned: 8, delivered: 8, activeTickets: 0, blockedTickets: 0, commits: 16, pullRequests: 2, bugsLinked: 1, quality: 93 },
          2: { capacity: 13, assigned: 5, delivered: 5, activeTickets: 0, blockedTickets: 0, commits: 12, pullRequests: 1, bugsLinked: 0, quality: 92 },
          3: { capacity: 12, assigned: 0, delivered: 0, activeTickets: 0, blockedTickets: 0, commits: 8, pullRequests: 1, bugsLinked: 0, quality: 95 },
          4: { capacity: 11, assigned: 3, delivered: 3, activeTickets: 0, blockedTickets: 0, commits: 13, pullRequests: 2, bugsLinked: 1, quality: 91 },
        },
        testers: {
          1: { capacity: 44, assigned: 40, delivered: 39, activeTickets: 0, blockedTickets: 0, validatedBugs: 2, bugsFound: 2, successRate: 97 },
          2: { capacity: 34, assigned: 30, delivered: 30, activeTickets: 0, blockedTickets: 0, validatedBugs: 2, bugsFound: 2, successRate: 96 },
        },
      },
      'SPR-04': {
        developers: {
          1: { capacity: 13, assigned: 5, delivered: 5, activeTickets: 0, blockedTickets: 0, commits: 11, pullRequests: 1, bugsLinked: 0, quality: 95 },
          2: { capacity: 12, assigned: 5, delivered: 5, activeTickets: 0, blockedTickets: 0, commits: 10, pullRequests: 1, bugsLinked: 0, quality: 94 },
          3: { capacity: 12, assigned: 3, delivered: 3, activeTickets: 0, blockedTickets: 0, commits: 14, pullRequests: 2, bugsLinked: 0, quality: 96 },
          4: { capacity: 10, assigned: 3, delivered: 3, activeTickets: 0, blockedTickets: 0, commits: 12, pullRequests: 1, bugsLinked: 1, quality: 93 },
        },
        testers: {
          1: { capacity: 42, assigned: 38, delivered: 38, activeTickets: 0, blockedTickets: 0, validatedBugs: 1, bugsFound: 1, successRate: 98 },
          2: { capacity: 34, assigned: 30, delivered: 29, activeTickets: 0, blockedTickets: 0, validatedBugs: 1, bugsFound: 1, successRate: 97 },
        },
      },
      'SPR-03': {
        developers: {
          1: { capacity: 12, assigned: 5, delivered: 5, activeTickets: 0, blockedTickets: 0, commits: 12, pullRequests: 1, bugsLinked: 0, quality: 94 },
          2: { capacity: 12, assigned: 5, delivered: 5, activeTickets: 0, blockedTickets: 0, commits: 13, pullRequests: 1, bugsLinked: 0, quality: 93 },
          3: { capacity: 12, assigned: 5, delivered: 5, activeTickets: 0, blockedTickets: 0, commits: 15, pullRequests: 2, bugsLinked: 0, quality: 95 },
          4: { capacity: 10, assigned: 0, delivered: 0, activeTickets: 0, blockedTickets: 0, commits: 7, pullRequests: 1, bugsLinked: 0, quality: 94 },
        },
        testers: {
          1: { capacity: 40, assigned: 34, delivered: 33, activeTickets: 0, blockedTickets: 0, validatedBugs: 0, bugsFound: 1, successRate: 97 },
          2: { capacity: 32, assigned: 26, delivered: 25, activeTickets: 0, blockedTickets: 0, validatedBugs: 0, bugsFound: 1, successRate: 96 },
        },
      },
    },
    pullRequests: [
      { id: 41, title: 'SCRUM-24 create task quick-add workflow', status: 'Merged', author: 'Amine Ben Salah', repository: 'taskflow-web', createdAt: '2026-08-17', updatedAt: '2026-08-19', additions: 184, deletions: 28, comments: 4, reviews: 2, reviewers: ['Youssef Gharbi', 'Mariem Khelifi'], checks: 'Passed', sourceBranch: 'feature/SCRUM-24-task-quick-add', targetBranch: 'main', firstReviewHours: 4, mergeHours: 18, jiraKey: 'SCRUM-24', description: 'Ajoute le formulaire compact et ses validations.' },
      { id: 42, title: 'SCRUM-29 improve task filters', status: 'Merged', author: 'Amine Ben Salah', repository: 'taskflow-web', createdAt: '2026-08-21', updatedAt: '2026-08-23', additions: 126, deletions: 34, comments: 3, reviews: 2, reviewers: ['Rania Trabelsi', 'Oussama Ben Yedder'], checks: 'Passed', sourceBranch: 'feature/SCRUM-29-task-filters', targetBranch: 'main', firstReviewHours: 6, mergeHours: 20, jiraKey: 'SCRUM-29', description: 'Ajoute la recherche combinée aux filtres de statut.' },
      { id: 43, title: 'SCRUM-25 implement mobile task list', status: 'Merged', author: 'Rania Trabelsi', repository: 'taskflow-mobile', createdAt: '2026-08-17', updatedAt: '2026-08-20', additions: 312, deletions: 47, comments: 5, reviews: 2, reviewers: ['Karim Jaziri', 'Oussama Ben Yedder'], checks: 'Passed', sourceBranch: 'feature/SCRUM-25-mobile-task-list', targetBranch: 'main', firstReviewHours: 5, mergeHours: 26, jiraKey: 'SCRUM-25', description: 'Livre la liste paginée et ses états de chargement.' },
      { id: 44, title: 'SCRUM-30 add offline task synchronization', status: 'Merged', author: 'Rania Trabelsi', repository: 'taskflow-mobile', createdAt: '2026-08-20', updatedAt: '2026-08-23', additions: 428, deletions: 91, comments: 6, reviews: 2, reviewers: ['Amine Ben Salah', 'Mariem Khelifi'], checks: 'Passed', sourceBranch: 'feature/SCRUM-30-offline-sync', targetBranch: 'main', firstReviewHours: 9, mergeHours: 36, jiraKey: 'SCRUM-30', description: 'Livre la synchronisation différée ; un défaut de rafraîchissement a ensuite été détecté en pilote.' },
      { id: 45, title: 'SCRUM-26 integrate task status API', status: 'Merged', author: 'Youssef Gharbi', repository: 'taskflow-api', createdAt: '2026-08-16', updatedAt: '2026-08-20', additions: 236, deletions: 52, comments: 4, reviews: 2, reviewers: ['Karim Jaziri', 'Mariem Khelifi'], checks: 'Passed', sourceBranch: 'feature/SCRUM-26-status-api', targetBranch: 'main', firstReviewHours: 3, mergeHours: 22, jiraKey: 'SCRUM-26', description: 'Expose les transitions de statut et leurs contrôles.' },
      { id: 46, title: 'fix(SCRUM-36): prevent mobile refresh freeze', status: 'Open', author: 'Youssef Gharbi', repository: 'taskflow-api', createdAt: '2026-08-24', updatedAt: '2026-08-25', additions: 94, deletions: 31, comments: 2, reviews: 1, reviewers: ['Amine Ben Salah'], checks: 'Pending', sourceBranch: 'fix/SCRUM-36-refresh-freeze', targetBranch: 'main', firstReviewHours: 7, mergeHours: null, jiraKey: 'SCRUM-36', description: 'Sérialise les événements de synchronisation reçus après reconnexion.' },
      { id: 47, title: 'fix(SCRUM-27): prevent duplicate task creation', status: 'Merged', author: 'Karim Jaziri', repository: 'taskflow-app', createdAt: '2026-08-18', updatedAt: '2026-08-21', additions: 88, deletions: 19, comments: 3, reviews: 2, reviewers: ['Rania Trabelsi', 'Oussama Ben Yedder'], checks: 'Passed', sourceBranch: 'fix/SCRUM-27-duplicate-task', targetBranch: 'main', firstReviewHours: 4, mergeHours: 16, jiraKey: 'SCRUM-27', description: 'Ajoute une clé d’idempotence à la création de tâche.' },
      { id: 48, title: 'SCRUM-35 refresh sprint completion KPI', status: 'Review', author: 'Karim Jaziri', repository: 'taskflow-app', createdAt: '2026-08-23', updatedAt: '2026-08-25', additions: 71, deletions: 22, comments: 4, reviews: 1, reviewers: ['Youssef Gharbi', 'Mariem Khelifi'], checks: 'Passed', sourceBranch: 'fix/SCRUM-35-stale-kpi', targetBranch: 'main', firstReviewHours: 5, mergeHours: null, jiraKey: 'SCRUM-35', description: 'Invalide le cache KPI après chaque transition de statut.' },
    ],
    bugs: [
      bug('SCRUM-27', 'Duplicate task created after double click', 'Web', 'Minor', 'Closed', 'Medium', 'Karim Jaziri', 'Mariem Khelifi', 'EPIC-TASK', 'SPR-06', ['2026-08-17', '2026-08-21'], 4, 'Faible', 'SCRUM-24', 5, 'Deux requêtes simultanées créaient la même tâche.', 'Correctif d’idempotence livré et validé.'),
      bug('SCRUM-35', 'Dashboard displays stale completion percentage', 'Web', 'Major', 'Open', 'High', 'Karim Jaziri', 'Oussama Ben Yedder', 'EPIC-TASK', 'SPR-06', ['2026-08-20', '2026-08-25'], 5, 'Modéré', 'SCRUM-28', 7, 'La carte conserve une ancienne valeur après une transition rapide.', 'Valider l’invalidation du cache et ajouter un test de non-régression.'),
      bug('SCRUM-36', 'Mobile task list freezes after refresh', 'Mobile', 'Critical', 'Open', 'Critical', 'Youssef Gharbi', 'Mariem Khelifi', 'EPIC-TASK', 'SPR-06', ['2026-08-21', '2026-08-25'], 4, 'Critique', 'SCRUM-30', 1, 'La liste reste bloquée lorsqu’un conflit de synchronisation survient après reconnexion.', 'Prioriser la correction et bloquer la livraison Mobile tant que le test de conflit échoue.'),
      bug('SCRUM-20', 'Responsive layout breaks on small screens', 'Web', 'Minor', 'Closed', 'Medium', 'Amine Ben Salah', 'Oussama Ben Yedder', 'EPIC-DASH', 'SPR-05', ['2026-07-31', '2026-08-06'], 6, 'Modéré', 'SCRUM-22', 5, 'Les cartes se chevauchaient sous 768 pixels.', 'Correctif responsive validé.'),
      bug('SCRUM-23', 'Dashboard loading triggers duplicate requests', 'Web', 'Major', 'Closed', 'High', 'Karim Jaziri', 'Mariem Khelifi', 'EPIC-DASH', 'SPR-05', ['2026-08-04', '2026-08-13'], 9, 'Élevé', 'SCRUM-21', 3, 'Un changement de filtre pouvait déclencher deux chargements.', 'Correctif de mémoïsation livré et validé.'),
      bug('SCRUM-18', 'Login fails after session expiration', 'Web', 'Critical', 'Closed', 'Critical', 'Karim Jaziri', 'Oussama Ben Yedder', 'EPIC-AUTH', 'SPR-04', ['2026-07-21', '2026-07-28'], 7, 'Critique', 'SCRUM-16', 1, 'Une session expirée laissait l’utilisateur sur un écran inutilisable.', 'Redirection et conservation du contexte validées.'),
    ],
    bugTrend: [
      { sprint: 'Sprint 3 – Création des tâches', created: 1, resolved: 1 },
      { sprint: 'Sprint 4 – Connexion sécurisée', created: 1, resolved: 1 },
      { sprint: 'Sprint 5 – Tableau de bord', created: 2, resolved: 2 },
      { sprint: 'Sprint 6 – Synchronisation mobile', created: 3, resolved: 1 },
    ],
    sprints: [
      { id: 'SPR-06', name: 'Sprint 6 – Synchronisation mobile', status: 'En cours', goal: 'Finaliser le flux de gestion des tâches et stabiliser la synchronisation Mobile.', startDate: '2026-08-17', endDate: '2026-08-28', plannedPoints: 44, deliveredPoints: 31, tickets: { toDo: 1, inProgress: 1, testing: 2, done: 7, blocked: 2 }, openBugs: 2, fixedBugs: 1, criticalBugs: 1, platforms: { Web: { plannedPoints: 25, deliveredPoints: 21, tickets: { toDo: 0, inProgress: 0, testing: 1, done: 5, blocked: 1 }, openBugs: 1, fixedBugs: 1, criticalBugs: 0 }, Mobile: { plannedPoints: 19, deliveredPoints: 10, tickets: { toDo: 1, inProgress: 1, testing: 1, done: 2, blocked: 1 }, openBugs: 1, fixedBugs: 0, criticalBugs: 1 } }, burndown: [44, 44, 40, 36, 33, 29, 25, 20, 16, 13] },
      { id: 'SPR-05', name: 'Sprint 5 – Tableau de bord', status: 'Terminé', goal: 'Livrer les indicateurs du Dashboard et améliorer l’expérience responsive.', startDate: '2026-08-03', endDate: '2026-08-14', plannedPoints: 16, deliveredPoints: 16, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 4, blocked: 0 }, openBugs: 0, fixedBugs: 2, criticalBugs: 0, platforms: { Web: { plannedPoints: 11, deliveredPoints: 11, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 3, blocked: 0 }, openBugs: 0, fixedBugs: 2, criticalBugs: 0 }, Mobile: { plannedPoints: 5, deliveredPoints: 5, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 1, blocked: 0 }, openBugs: 0, fixedBugs: 0, criticalBugs: 0 } }, burndown: [16, 16, 13, 13, 8, 8, 5, 3, 3, 0] },
      { id: 'SPR-04', name: 'Sprint 4 – Connexion sécurisée', status: 'Terminé', goal: 'Sécuriser la connexion et la gestion des sessions sur Web et Mobile.', startDate: '2026-07-20', endDate: '2026-07-31', plannedPoints: 16, deliveredPoints: 16, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 4, blocked: 0 }, openBugs: 0, fixedBugs: 1, criticalBugs: 0, platforms: { Web: { plannedPoints: 11, deliveredPoints: 11, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 3, blocked: 0 }, openBugs: 0, fixedBugs: 1, criticalBugs: 0 }, Mobile: { plannedPoints: 5, deliveredPoints: 5, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 1, blocked: 0 }, openBugs: 0, fixedBugs: 0, criticalBugs: 0 } }, burndown: [16, 16, 13, 13, 11, 8, 8, 5, 3, 0] },
      { id: 'SPR-03', name: 'Sprint 3 – Création des tâches', status: 'Terminé', goal: 'Construire le socle de création et de suivi des tâches.', startDate: '2026-07-06', endDate: '2026-07-17', plannedPoints: 15, deliveredPoints: 15, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 3, blocked: 0 }, openBugs: 0, fixedBugs: 0, criticalBugs: 0, platforms: { Web: { plannedPoints: 10, deliveredPoints: 10, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 2, blocked: 0 }, openBugs: 0, fixedBugs: 0, criticalBugs: 0 }, Mobile: { plannedPoints: 5, deliveredPoints: 5, tickets: { toDo: 0, inProgress: 0, testing: 0, done: 1, blocked: 0 }, openBugs: 0, fixedBugs: 0, criticalBugs: 0 } }, burndown: [15, 15, 15, 10, 10, 8, 5, 5, 2, 0] },
    ],
    velocityHistory: [
      { sprint: 'Sprint 3 – Création des tâches', points: 15 },
      { sprint: 'Sprint 4 – Connexion sécurisée', points: 16 },
      { sprint: 'Sprint 5 – Tableau de bord', points: 16 },
      { sprint: 'Sprint 6 – Synchronisation mobile', points: 31 },
    ],
  };

  let activeData = data;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function getDashboardData() {
    return clone(activeData);
  }

  function getCurrentSprint() {
    return clone(activeData.currentSprint);
  }

  function getSprints() {
    return clone(activeData.sprints);
  }

  function getEpics() {
    return clone(activeData.epics);
  }

  function setDashboardData(value) {
    if (!value?.currentSprint?.id || !Array.isArray(value.epics) || !Array.isArray(value.sprints)) {
      throw new TypeError('La source du dashboard est invalide.');
    }
    activeData = clone(value);
    return getDashboardData();
  }

  const fakeDataService = Object.freeze({ getDashboardData, getCurrentSprint, getSprints, getEpics, setDashboardData });

  if (typeof module !== 'undefined' && module.exports) module.exports = fakeDataService;
  if (globalScope) globalScope.FakeDataService = fakeDataService;
}(typeof window !== 'undefined' ? window : null));
