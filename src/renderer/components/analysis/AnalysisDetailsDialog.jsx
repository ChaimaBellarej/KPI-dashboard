import { useEffect, useRef } from 'react';
import AppIcon from '../AppIcon';

const levelLabels = Object.freeze({ high: 'Forte', medium: 'Moyenne', low: 'Faible' });
const severityBadge = 'px-[7px] py-[3px] rounded-pill text-badge font-extrabold uppercase transition-colors duration-[180ms]';
const severityTones = Object.freeze({
  critical: 'bg-[#ffebeb] text-[#bd3030]',
  warning: 'bg-[#fff0d5] text-[#9a6200]',
});
const detailCountBadge = 'min-w-[24px] h-[24px] grid place-items-center rounded-[8px] bg-brand-soft text-inherit text-badge';
const detailsAlert = 'grid gap-compact';
const detailsAlertSection = 'grid grid-cols-[26px_minmax(0,1fr)] gap-[9px] p-[11px] rounded-[11px] bg-[#f7f8f5] text-muted [&_strong]:text-foreground [&_strong]:text-secondary [&_p]:mt-[3px] [&_p]:mb-0 [&_p]:text-muted [&_p]:text-secondary [&_p]:leading-normal';
const detailsItems = 'react-analysis-details__items !grid !grid-cols-1 !gap-compact !p-0 !bg-transparent !text-foreground';
const detailsItem = 'p-[11px] border border-border border-l-[3px] border-l-[#8bb8e8] rounded-[11px] bg-[#fbfcfa]';
const detailsItemTones = Object.freeze({ critical: 'border-l-danger', warning: 'border-l-[#f59e0b]' });

function AnalysisDetailsDialog({ detail, contextLabel, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className="react-alert-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="react-alert-dialog react-analysis-details !w-[min(760px,calc(100vw-32px))]" role="dialog" aria-modal="true" aria-labelledby="react-analysis-details-title">
        <header>
          <div><span className="react-alert-card__icon"><AppIcon name={detail.type === 'matrix' ? 'target' : detail.alert?.iconName || 'alert'} size={19} /></span><strong>{detail.eyebrow}</strong></div>
          <button ref={closeRef} type="button" aria-label="Fermer le détail" onClick={onClose}><AppIcon name="close" size={18} /></button>
        </header>
        <div className="react-alert-dialog__content">
          <div className="react-alert-dialog__heading">
            {detail.alert && <span className={`${severityBadge} ${severityTones[detail.alert.tone] || severityTones.warning}`}>{detail.alert.toneLabel}</span>}
            <small>{contextLabel}</small>
            <h2 id="react-analysis-details-title">{detail.title}</h2>
          </div>

          {detail.alert && <dl><div><dt>Responsable</dt><dd>{detail.alert.owner || '—'}</dd></div><div><dt>Échéance</dt><dd>{detail.alert.deadline || '—'}</dd></div><div><dt>Périmètre</dt><dd>{detail.alert.scope || '—'}</dd></div></dl>}
          {detail.type === 'matrix' && (detail.mode === 'live-prioritization' ? <>
            <dl><div><dt>Priorité Jira</dt><dd>{detail.priority || 'Indisponible'}</dd></div><div><dt>Statut Jira</dt><dd>{detail.jiraStatus || 'Indisponible'}</dd></div><div><dt>Priorité regroupée</dt><dd>{levelLabels[detail.priorityLevel] || 'Indisponible'}</dd></div><div><dt>Signal de suivi calculé</dt><dd>{detail.followUpLevel === 'high' ? 'Fort — statut bloqué' : 'Indisponible'}</dd></div><div><dt>Impact métier</dt><dd>Indisponible</dd></div><div><dt>Urgence renseignée dans Jira</dt><dd>Indisponible</dd></div></dl>
            <section className={detailsAlertSection}><AppIcon name="info" size={17} /><div><strong>Critères de classement — règles internes</strong>{detail.criteria.map((criterion) => <p key={criterion}>{criterion}</p>)}</div></section>
          </> : <dl><div><dt>Impact</dt><dd>{levelLabels[detail.impact] || '—'}</dd></div><div><dt>Urgence</dt><dd>{levelLabels[detail.urgency] || '—'}</dd></div><div><dt>Éléments liés</dt><dd>{detail.items.length}</dd></div></dl>)}

          {detail.alert && <div className={detailsAlert}><section className={detailsAlertSection}><AppIcon name="info" size={17} /><div><strong>Cause identifiée</strong><p>{detail.alert.cause || 'Indisponible'}</p></div></section><section className={`${detailsAlertSection} bg-[#fff8ee] text-[#a36700]`}><AppIcon name="alert" size={17} /><div><strong>Impact sur le sprint</strong><p>{detail.alert.impact || 'Indisponible'}</p></div></section><section className={`${detailsAlertSection} bg-[#f3faed] text-[#397708]`}><AppIcon name="target" size={17} /><div><strong>Action recommandée</strong><p>{detail.alert.action || 'Indisponible'}</p></div></section></div>}

          <section className={detailsItems} aria-label="Éléments concernés">
            <header className="flex items-end justify-between py-0.5"><div><span className="text-[#4a8f0d] text-label font-[750] uppercase">Données disponibles</span><h3 className="mt-0.5 mb-0 text-chart-title">Éléments concernés</h3></div><strong className={detailCountBadge}>{detail.items.length}</strong></header>
            {detail.items.length ? detail.items.map((item) => (
              <article className={`${detailsItem} ${detailsItemTones[item.tone] || ''}`} key={`${item.kind}-${item.id}`}>
                <div className="flex items-center justify-between gap-control"><span className="text-muted text-small font-bold uppercase">{item.kind}</span><strong className="text-[#4a8f0d] text-label">{item.id}</strong></div>
                <h4 className="mt-[5px] mb-0 text-card-title">{item.title}</h4>
                <p className="mt-[4px] mb-0 text-muted text-secondary leading-normal">{item.description || 'Description indisponible.'}</p>
                {item.meta.length > 0 && <footer className="mt-compact flex flex-wrap gap-[5px]">{item.meta.map((value, index) => <span className="rounded-[6px] bg-[#f0f3ed] px-[6px] py-[4px] text-muted text-small" key={`${value}-${index}`}>{value}</span>)}</footer>}
                {item.linkedTicket && <small className="mt-[7px] inline-block rounded-[6px] bg-[#f0f3ed] px-[6px] py-[4px] text-muted text-small">Ticket lié : {item.linkedTicket}</small>}
                {item.recommendation && <em className="mt-compact block text-[#397708] text-secondary not-italic font-[650]">{item.recommendation}</em>}
              </article>
            )) : <div className="flex items-start gap-[9px] p-[13px] border border-dashed border-border rounded-[11px] text-muted"><AppIcon name="info" size={18} /><div><strong className="text-foreground text-secondary">Détail indisponible</strong><p className="mt-[3px] mb-0 text-secondary">Aucun élément détaillé ne correspond à cette alerte dans le contexte sélectionné.</p></div></div>}
          </section>
        </div>
      </section>
    </div>
  );
}

export default AnalysisDetailsDialog;
