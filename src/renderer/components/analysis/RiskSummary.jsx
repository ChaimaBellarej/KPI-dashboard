import { useState } from 'react';
import AppIcon from '../AppIcon';
import RiskBreakdown from './RiskBreakdown';

function RiskSummary({ analysis, scope }) {
  const [explanationOpen, setExplanationOpen] = useState(false);
  const tone = analysis.forecast.tone === 'danger' ? 'critical' : analysis.forecast.tone === 'warning' ? 'warning' : 'stable';
  const facts = [
    ['blocked', 'Tickets bloqués', analysis.values.blockedTickets],
    ['bug', 'Bugs critiques', analysis.values.criticalBugs],
    ['percentage', 'Complétion', `${analysis.values.completion} %`],
    ['target', 'Fiabilité', `${analysis.values.reliability} %`],
  ];
  return (
    <>
      <section className="react-analysis-risk-summary">
        <article className="react-analysis-risk-lead"><span>{scope === 'All' ? 'Risque global' : `Risque ${scope}`}</span><strong className={tone}>{analysis.forecast.value}</strong><p>{analysis.signalCount} facteur{analysis.signalCount > 1 ? 's' : ''} de risque actif{analysis.signalCount > 1 ? 's' : ''} · {analysis.values.remainingStoryPoints} points restants</p><button type="button" aria-expanded={explanationOpen} onClick={() => setExplanationOpen((value) => !value)}><AppIcon name="info" size={14} />{explanationOpen ? 'Masquer le calcul' : 'Comprendre le calcul'}</button></article>
        <div className="react-analysis-risk-facts">{facts.map(([icon, label, value]) => <article key={label}><span><AppIcon name={icon} size={15} /></span><small>{label}</small><strong>{value}</strong></article>)}</div>
      </section>
      {explanationOpen && <RiskBreakdown factors={analysis.factors} score={analysis.forecast.riskScore} />}
    </>
  );
}

export default RiskSummary;
