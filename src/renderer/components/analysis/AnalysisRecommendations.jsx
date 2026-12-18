import AppIcon from '../AppIcon';
import { presentDeadlineAlerts } from '../../services/deadlinePresentation';
import { analysisEyebrow, analysisSection, analysisSectionHeader, analysisSectionTitle, analysisUnavailable } from './analysisClasses';

const recommendationCountBadge = 'min-w-[25px] h-[25px] grid place-items-center rounded-[8px] bg-[#fff4df] text-[#9d630f] text-badge';
const recommendationCard = 'react-analysis-recommendation w-full grid grid-cols-[29px_minmax(0,1fr)_auto] items-center gap-[9px] p-control border border-border rounded-[11px] bg-[#fbfcfa] text-inherit [font:inherit] text-left cursor-pointer transition-[background-color,border-color,color,box-shadow,filter,transform] duration-200 ease hover:-translate-y-[2px] hover:border-[#cddbc4] hover:shadow-app-card-hover focus-visible:outline-2 focus-visible:outline-[rgba(100,195,9,0.48)] focus-visible:outline-offset-2';
const recommendationNumberTones = Object.freeze({
  critical: 'bg-[#ffeded] text-[#b64040]',
  warning: 'bg-[#fff4df] text-[#9d630f]',
});

function AnalysisRecommendations({ recommendations, detailedAvailable, evaluationAvailable = false, onOpenAlert, metrics }) {
  const values = detailedAvailable ? presentDeadlineAlerts(recommendations, metrics) : [];
  return (
    <section className={`${analysisSection} react-analysis-recommendations`} aria-labelledby="react-analysis-recommendations-title">
      <header className={analysisSectionHeader}><div><span className={analysisEyebrow}>Décision</span><h2 className={analysisSectionTitle} id="react-analysis-recommendations-title">Recommandations principales</h2></div><strong className={recommendationCountBadge}>{values.length}</strong></header>
      {!detailedAvailable ? <div className={`react-analysis-unavailable ${analysisUnavailable}`}><AppIcon name="info" size={18} /><div><strong>Analyse historique agrégée</strong><p>Les recommandations détaillées nécessitent les tickets du contexte sélectionné.</p></div></div> : values.length ? <div className="mt-[11px] grid gap-[7px]">{values.map((item, index) => <button type="button" aria-label={`Consulter les éléments concernés par ${item.title}`} onClick={() => onOpenAlert(item)} className={recommendationCard} key={item.id}><span className={`size-[29px] grid place-items-center rounded-compact text-badge font-extrabold ${recommendationNumberTones[item.tone] || recommendationNumberTones.warning}`}>{index + 1}</span><div><small className="text-[#4a8f0d] text-small font-[750]">{item.reference}</small><strong className="mt-0.5 block text-card-title">{item.title}</strong><p className="mt-[4px] mb-0 text-muted text-secondary leading-[1.45]">{item.cause}</p><em className="mt-[6px] block text-foreground text-secondary not-italic font-[650]">{item.action}</em></div><AppIcon name="arrowRight" size={15} /></button>)}</div> : !evaluationAvailable ? (
        <div className={`react-analysis-unavailable ${analysisUnavailable}`}><AppIcon name="info" size={18} /><div><strong>Données insuffisantes pour évaluer ce contexte</strong><p>Un ou plusieurs indicateurs essentiels sont indisponibles. L’absence d’alerte ne permet pas de conclure.</p></div></div>
      ) : <div className={`react-analysis-unavailable ${analysisUnavailable} bg-brand-soft`}><AppIcon name="quality" size={18} /><div><strong>Aucune action urgente</strong><p>Les indicateurs restent dans les seuils attendus.</p></div></div>}
    </section>
  );
}

export default AnalysisRecommendations;
