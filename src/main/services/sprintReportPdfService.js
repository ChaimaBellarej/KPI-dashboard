const fs = require('fs');
const path = require('path');

const REPORT_ARRAY_LIMITS = Object.freeze({
  kpis: 12,
  blockedTickets: 100,
  team: 100,
  alerts: 20,
  recommendations: 20,
  bugItems: 100,
});

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function text(value, fallback = 'Indisponible') {
  return value === null || value === undefined || value === '' ? fallback : String(value);
}

function limitedText(value, fallback = 'Indisponible') {
  return escapeHtml(text(value, fallback).slice(0, 600));
}

function boundedArray(value, limit) {
  return Array.isArray(value) ? value.slice(0, limit) : [];
}

function formatDate(value, includeTime = false) {
  if (!value) return 'Indisponible';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return text(value);
  return new Intl.DateTimeFormat('fr-FR', includeTime
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
}

function normalizeState(value) {
  const state = String(value || '').toLowerCase();
  if (['danger', 'critical', 'critique'].some((item) => state.includes(item))) return 'danger';
  if (['warning', 'surveiller', 'attention'].some((item) => state.includes(item))) return 'warning';
  if (['positive', 'stable', 'healthy'].some((item) => state.includes(item))) return 'positive';
  return 'neutral';
}

function getLogoDataUri() {
  try {
    const logoPath = path.join(__dirname, '..', '..', 'assets', 'logo', 'logo.jpg');
    return `data:image/jpeg;base64,${fs.readFileSync(logoPath).toString('base64')}`;
  } catch {
    return null;
  }
}

function renderEmpty(message) {
  return `<p class="empty">${escapeHtml(message)}</p>`;
}

function renderKpis(report) {
  const values = boundedArray(report.kpis, REPORT_ARRAY_LIMITS.kpis);
  if (!values.length) return renderEmpty('Aucun KPI disponible.');
  return `<div class="kpi-grid">${values.map((kpi) => {
    const tone = normalizeState(kpi.statusTone || kpi.status);
    return `<article class="kpi-card ${tone}">
      <span>${limitedText(kpi.label)}</span>
      <strong>${limitedText(kpi.value)}${kpi.unit ? ` <small>${limitedText(kpi.unit, '')}</small>` : ''}</strong>
      <em>${limitedText(kpi.status)}</em>
      ${kpi.caption ? `<p>${limitedText(kpi.caption)}</p>` : ''}
    </article>`;
  }).join('')}</div>`;
}

function renderProgress(report) {
  const progress = report.progress || {};
  const facts = [
    ['Points planifiés', progress.plannedStoryPoints],
    ['Points terminés', progress.deliveredStoryPoints],
    ['Points restants', progress.remainingStoryPoints],
    ['Tickets totaux', progress.totalTickets],
  ];
  const statuses = [
    ['To Do', progress.ticketsToDo],
    ['In Progress', progress.ticketsInProgress],
    ['Testing', progress.ticketsTesting],
    ['Done', progress.ticketsDone],
    ['Blocked', progress.ticketsBlocked],
  ];
  return `<div class="fact-grid">${facts.map(([label, value]) => `<div><span>${label}</span><strong>${limitedText(value)}</strong></div>`).join('')}</div>
    <div class="status-grid">${statuses.map(([label, value]) => `<div><span>${label}</span><strong>${limitedText(value)}</strong></div>`).join('')}</div>`;
}

function renderBlockedTickets(report) {
  const tickets = boundedArray(report.blockedTickets, REPORT_ARRAY_LIMITS.blockedTickets);
  if (!tickets.length) return renderEmpty('Aucun ticket bloqué.');
  return `<table><thead><tr><th>Ticket</th><th>Intitulé</th><th>Responsable</th><th>Priorité</th><th>SP</th></tr></thead><tbody>${tickets.map((ticket) => `<tr>
    <td><strong>${limitedText(ticket.key, '—')}</strong></td><td>${limitedText(ticket.title, '—')}</td>
    <td>${limitedText(ticket.assignee, 'Non assigné')}</td><td>${limitedText(ticket.priority, '—')}</td><td>${limitedText(ticket.storyPoints, '—')}</td>
  </tr>`).join('')}</tbody></table>`;
}

function renderBugs(report) {
  const bugs = report.bugs || {};
  const items = boundedArray(bugs.items, REPORT_ARRAY_LIMITS.bugItems);
  const summary = `<div class="fact-grid four"><div><span>Total</span><strong>${limitedText(bugs.total)}</strong></div><div><span>Ouverts</span><strong>${limitedText(bugs.open)}</strong></div><div><span>Critiques</span><strong>${limitedText(bugs.critical)}</strong></div><div><span>Corrigés</span><strong>${limitedText(bugs.fixed)}</strong></div></div>`;
  if (!items.length) return `${summary}${renderEmpty('Aucun bug ouvert dans ce contexte.')}`;
  return `${summary}<table><thead><tr><th>Bug</th><th>Intitulé</th><th>${report.source === 'jira' ? 'Priorité Jira / Sévérité' : 'Criticité'}</th><th>Responsable</th><th>État</th></tr></thead><tbody>${items.map((bug) => `<tr>
    <td><strong>${limitedText(bug.key, '—')}</strong></td><td>${limitedText(bug.title, '—')}</td>
    <td>${report.source === 'jira' ? `Priorité : ${limitedText(bug.priority)}<br>Sévérité : ${limitedText(bug.severity)}` : limitedText(bug.severity || bug.priority, '—')}</td><td>${limitedText(bug.assignee, 'Non assigné')}</td><td>${limitedText(bug.status, '—')}</td>
  </tr>`).join('')}</tbody></table>`;
}

function renderTeam(report) {
  const members = boundedArray(report.team, REPORT_ARRAY_LIMITS.team);
  if (!members.length) return renderEmpty('Aucune donnée d’équipe disponible.');
  return `<table><thead><tr><th>Membre</th><th>Rôle</th><th>Tickets</th><th>SP livrés</th><th>Activité</th><th>État</th></tr></thead><tbody>${members.map((member) => {
    const development = [
      member.commits === null || member.commits === undefined ? null : `${member.commits} commits`,
      member.pullRequests === null || member.pullRequests === undefined ? null : `${member.pullRequests} PR`,
      member.reviews === null || member.reviews === undefined ? null : `${member.reviews} reviews`,
    ].filter(Boolean).join(' · ');
    const qa = [
      member.testsExecuted === null || member.testsExecuted === undefined ? null : `${member.testsExecuted} tests`,
      member.testsSuccessRate === null || member.testsSuccessRate === undefined ? null : `${member.testsSuccessRate} % réussis`,
    ].filter(Boolean).join(' · ');
    return `<tr><td><strong>${limitedText(member.name)}</strong></td><td>${limitedText(member.role, '—')}</td>
      <td>${limitedText(member.tickets, '—')}</td><td>${limitedText(member.deliveredStoryPoints, '—')}</td>
      <td>${limitedText(development || qa, 'Indisponible')}</td><td>${limitedText(member.status, '—')}</td></tr>`;
  }).join('')}</tbody></table>`;
}

function renderGithub(report) {
  const github = report.github || {};
  const metrics = [
    ['Commits', github.commits],
    ['Merge commits', github.mergeCommits],
    ['Pull Requests', github.pullRequests],
    ['PR mergées', github.mergedPullRequests],
    ['Reviews', github.reviews],
    ['Approvals', github.approvals],
  ];
  return `<div class="fact-grid github">${metrics.map(([label, value]) => `<div><span>${label}</span><strong>${limitedText(value)}</strong></div>`).join('')}</div>`;
}

function renderAlerts(report) {
  const alerts = boundedArray(report.alerts, REPORT_ARRAY_LIMITS.alerts);
  if (!alerts.length) return renderEmpty('Aucune alerte pour ce contexte.');
  return `<div class="alert-list">${alerts.map((alert) => `<article class="alert ${normalizeState(alert.level)}">
    <header><strong>${limitedText(alert.title)}</strong><span>${limitedText(alert.level, 'Information')}</span></header>
    <p>${limitedText(alert.cause, 'Cause non renseignée')}</p>
    ${alert.impact ? `<small>${limitedText(alert.impact)}</small>` : ''}
  </article>`).join('')}</div>`;
}

function renderRecommendations(report) {
  const recommendations = boundedArray(report.recommendations, REPORT_ARRAY_LIMITS.recommendations);
  if (!recommendations.length) return renderEmpty('Aucune recommandation pour ce contexte.');
  return `<ol class="recommendations">${recommendations.map((value) => `<li>${limitedText(value)}</li>`).join('')}</ol>`;
}

function createReportHtml(report = {}) {
  const context = report.context || {};
  const logo = getLogoDataUri();
  const period = context.startDate || context.endDate
    ? `${formatDate(context.startDate)} → ${formatDate(context.endDate)}`
    : 'Indisponible';
  const epic = [context.epicKey, context.epicName].filter(Boolean).join(' · ') || 'Indisponible';
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Rapport de sprint</title><style>
    @page { size: A4; margin: 13mm 12mm 15mm; }
    * { box-sizing: border-box; }
    html { color: #111; font-family: Arial, Helvetica, sans-serif; font-size: 10px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { margin: 0; background: #fff; }
    .report-header { display: grid; grid-template-columns: 1fr auto; gap: 18px; align-items: start; padding: 0 0 15px; border-bottom: 3px solid #64c309; }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand img { width: 38px; height: 38px; object-fit: contain; border-radius: 8px; }
    .brand strong { display: block; font-size: 16px; }.brand span { color: #5f6360; font-size: 8px; letter-spacing: .08em; text-transform: uppercase; }
    .report-header h1 { margin: 13px 0 3px; font-size: 25px; letter-spacing: -.03em; }.report-header p { margin: 0; color: #5f6360; }
    .source { padding: 6px 9px; border-radius: 999px; background: #eef9e5; color: #397708; font-weight: 700; text-transform: uppercase; }
    .context { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; margin: 14px 0; }
    .context div, .fact-grid div, .status-grid div { padding: 9px 10px; border: 1px solid #e2e6df; border-radius: 9px; background: #fafbf9; }
    .context span, .fact-grid span, .status-grid span { display: block; margin-bottom: 4px; color: #5f6360; font-size: 8px; text-transform: uppercase; letter-spacing: .05em; }
    .context strong, .fact-grid strong, .status-grid strong { font-size: 12px; }
    section { margin: 14px 0 0; break-inside: avoid-page; }
    section.breakable { break-inside: auto; }
    h2 { margin: 0 0 8px; padding-bottom: 5px; border-bottom: 1px solid #dfe4dc; font-size: 14px; }
    h2 b { color: #64c309; margin-right: 5px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .kpi-card { min-height: 91px; padding: 10px; border: 1px solid #e0e4dd; border-top: 3px solid #aeb5ac; border-radius: 10px; background: #fff; break-inside: avoid; }
    .kpi-card.positive { border-top-color: #64c309; }.kpi-card.warning { border-top-color: #e7a82d; }.kpi-card.danger { border-top-color: #d94f4f; }
    .kpi-card > span { color: #5f6360; font-size: 8px; text-transform: uppercase; }.kpi-card strong { display: block; margin: 7px 0 4px; font-size: 21px; }.kpi-card strong small { font-size: 10px; }.kpi-card em { font-style: normal; font-weight: 700; }.kpi-card p { margin: 6px 0 0; color: #5f6360; font-size: 8px; }
    .fact-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }.fact-grid.github { grid-template-columns: repeat(6, 1fr); }.status-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-top: 8px; }.status-grid div:last-child { background: #fff2f2; border-color: #f1cece; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 8.5px; } thead { display: table-header-group; } tr { break-inside: avoid; } th { padding: 7px; background: #eff8e8; color: #397708; text-align: left; } td { padding: 7px; border-bottom: 1px solid #e7eae5; vertical-align: top; overflow-wrap: anywhere; } th:first-child, td:first-child { width: 15%; }
    .empty { margin: 0; padding: 10px; border: 1px dashed #d9ded5; border-radius: 9px; color: #5f6360; background: #fafbf9; }
    .alert-list { display: grid; gap: 7px; }.alert { padding: 9px 10px; border: 1px solid #e4e8e1; border-left: 3px solid #e7a82d; border-radius: 8px; break-inside: avoid; }.alert.danger { border-left-color: #d94f4f; }.alert.positive { border-left-color: #64c309; }.alert header { display: flex; justify-content: space-between; gap: 10px; }.alert header span { color: #5f6360; font-size: 8px; text-transform: uppercase; }.alert p { margin: 5px 0 2px; }.alert small { color: #5f6360; }
    .recommendations { margin: 0; padding-left: 21px; }.recommendations li { margin: 0 0 7px; padding: 7px 9px; border-radius: 7px; background: #f3faed; break-inside: avoid; }
    .meta-note { margin-top: 14px; padding-top: 8px; border-top: 1px solid #e3e6e0; color: #777; font-size: 8px; }
  </style></head><body>
    <header class="report-header"><div><div class="brand">${logo ? `<img src="${logo}" alt="">` : ''}<div><strong>Com&amp;Dev KPI</strong><span>Pilotage des équipes</span></div></div><h1>Rapport de sprint</h1><p>Généré le ${escapeHtml(formatDate(report.generatedAt, true))}</p></div><span class="source">${limitedText(report.source, 'mock')}</span></header>
    <div class="context"><div><span>Projet</span><strong>${limitedText(context.projectName)}</strong><small>${context.projectKey ? ` · ${limitedText(context.projectKey, '')}` : ''}</small></div><div><span>Sprint</span><strong>${limitedText(context.sprintName)}</strong><small>${limitedText(context.sprintState, 'État indisponible')}</small></div><div><span>Périmètre</span><strong>${limitedText(context.scope)}</strong></div><div><span>Epic</span><strong>${escapeHtml(epic)}</strong></div><div><span>Période</span><strong>${escapeHtml(period)}</strong></div><div><span>Identifiant</span><strong>${limitedText(context.sprintId)}</strong></div></div>
    <section><h2><b>A.</b>Synthèse</h2>${renderKpis(report)}</section>
    <section><h2><b>B.</b>Avancement du sprint</h2>${renderProgress(report)}</section>
    <section class="breakable"><h2><b>C.</b>Tickets bloqués</h2>${renderBlockedTickets(report)}</section>
    <section class="breakable"><h2><b>D.</b>Bugs</h2>${renderBugs(report)}</section>
    <section class="breakable"><h2><b>E.</b>Équipe</h2>${renderTeam(report)}</section>
    <section><h2><b>F.</b>Activité GitHub liée</h2>${renderGithub(report)}</section>
    <section class="breakable"><h2><b>G.</b>Alertes</h2>${renderAlerts(report)}</section>
    <section class="breakable"><h2><b>H.</b>Recommandations</h2>${renderRecommendations(report)}</section>
    <p class="meta-note">Les valeurs de ce rapport proviennent du contexte affiché dans Com&amp;Dev KPI Dashboard. Les données indisponibles ne sont pas remplacées par des valeurs fictives.</p>
  </body></html>`;
}

function safeFileSegment(value, fallback) {
  const result = String(value || fallback)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 70);
  return result || fallback;
}

function createDefaultFileName(report = {}) {
  const context = report.context || {};
  const project = safeFileSegment(context.projectName || context.projectKey, 'Project');
  const sprint = safeFileSegment(context.sprintName || context.sprintId, 'Sprint');
  return `ComDev_${project}_${sprint}_Report.pdf`;
}

function ensurePdfExtension(filePath) {
  return String(filePath).toLowerCase().endsWith('.pdf') ? filePath : `${filePath}.pdf`;
}

async function createPdfBuffer(html, BrowserWindowClass) {
  const reportWindow = new BrowserWindowClass({
    show: false,
    width: 794,
    height: 1123,
    backgroundColor: '#FFFFFF',
    webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true },
  });
  try {
    await reportWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    return await reportWindow.webContents.printToPDF({
      printBackground: true,
      preferCSSPageSize: true,
      pageSize: 'A4',
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: '<div style="width:100%;padding:0 12mm;color:#777;font:8px Arial;display:flex;justify-content:space-between"><span>Com&amp;Dev KPI Dashboard</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
      margins: { top: 0.45, bottom: 0.55, left: 0.45, right: 0.45 },
    });
  } finally {
    if (!reportWindow.isDestroyed()) reportWindow.destroy();
  }
}

async function exportSprintReport(report, parentWindow = null, overrides = {}) {
  if (!report?.context?.sprintId || !Array.isArray(report.kpis) || !report.kpis.length) {
    const error = new Error('Les données du rapport sont insuffisantes.');
    error.code = 'REPORT_DATA_INVALID';
    throw error;
  }

  const electron = overrides.electron || require('electron');
  const BrowserWindowClass = overrides.BrowserWindow || electron.BrowserWindow;
  const dialog = overrides.dialog || electron.dialog;
  const app = overrides.app || electron.app;
  const writeFile = overrides.writeFile || fs.promises.writeFile;
  const html = createReportHtml(report);
  let pdf;
  try {
    pdf = await createPdfBuffer(html, BrowserWindowClass);
  } catch (cause) {
    const error = new Error('La génération du PDF a échoué.', { cause });
    error.code = 'REPORT_GENERATION_FAILED';
    throw error;
  }

  const options = {
    title: 'Enregistrer le rapport de sprint',
    defaultPath: path.join(app.getPath('documents'), createDefaultFileName(report)),
    buttonLabel: 'Enregistrer',
    filters: [{ name: 'Document PDF', extensions: ['pdf'] }],
    properties: ['createDirectory', 'showOverwriteConfirmation'],
  };
  const selection = parentWindow
    ? await dialog.showSaveDialog(parentWindow, options)
    : await dialog.showSaveDialog(options);
  if (selection.canceled || !selection.filePath) return Object.freeze({ success: false, cancelled: true });

  const outputPath = ensurePdfExtension(selection.filePath);
  try {
    await writeFile(outputPath, pdf);
  } catch (cause) {
    const error = new Error('L’enregistrement du PDF a échoué.', { cause });
    error.code = 'REPORT_WRITE_FAILED';
    throw error;
  }
  return Object.freeze({ success: true, cancelled: false, fileName: path.basename(outputPath) });
}

module.exports = Object.freeze({ createDefaultFileName, createReportHtml, exportSprintReport });
