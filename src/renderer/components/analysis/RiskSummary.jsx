import { useState } from 'react';
import AppIcon from '../AppIcon';
import RiskBreakdown from './RiskBreakdown';

const summaryPanel = 'react-analysis-risk-summary grid grid-cols-[minmax(210px,0.65fr)_minmax(0,1.35fr)] p-[15px] border border-border rounded-app-panel bg-surface shadow-app-panel max-[1200px]:grid-cols-1';
const riskLead = 'py-[5px] pr-[17px] pl-[3px] border-r border-border max-[1200px]:py-[3px] max-[1200px]:px-[3px] max-[1200px]:pb-[13px] max-[1200px]:border-r-0 max-[1200px]:border-b';
const riskTones = Object.freeze({ stable: 'text-[#397708]', warning: 'text-[#a5650e]', critical: 'text-[#c14343]', unavailable: 'text-muted' });
const factsGrid = 'react-analysis-risk-facts grid grid-cols-4 gap-[7px] pl-[15px] max-[1200px]:pt-[13px] max-[1200px]:pl-0 max-[700px]:grid-cols-1';
const factCard = 'min-w-0 grid content-center gap-[4px] p-control rounded-[11px] bg-[#f7f9f5] max-[700px]:grid-cols-[28px_minmax(0,1fr)_auto] max-[700px]:items-center';
const factIcon = 'size-[26px] grid place-items-center rounded-[8px] bg-brand-soft text-[#397708]';

function RiskSummary({ analysis, scope }) {
  const [explanationOpen, setExplanationOpen] = useState(false);
  const tone = analysis.forecast.tone === 'danger' ? 'critical' : analysis.forecast.tone === 'warning' ? 'warning' : analysis.forecast.tone === 'neutral' ? 'unavailable' : 'stable';
  const metric = (value, suffix = '') => (value === null || value === undefined ? '—' : `${value}${suffix}`);
  const facts = [
    ['blocked', 'Tickets bloqués', analysis.values.blockedTickets],
    ['bug', 'Bugs critiques', metric(analysis.values.criticalBugs)],
    ['percentage', 'Complétion', metric(analysis.values.completion, ' %')],
    ['target', 'Fiabilité', metric(analysis.values.reliability, ' %')],
  ];
  return (
    <>
      <section className={summaryPanel}>
        <article className={riskLead}><span className="text-muted text-label font-bold">{scope === 'All' ? 'Risque global' : `Risque ${scope}`}</span><strong className={`react-analysis-risk-value mt-[6px] mb-[4px] block text-kpi-value leading-[1.1] transition-[color,opacity] duration-[180ms] ${riskTones[tone]}`}>{analysis.forecast.value}</strong><p className="m-0 text-muted text-secondary leading-[1.45]">{analysis.forecast.available === false ? analysis.forecast.caption : `${analysis.signalCount} facteur${analysis.signalCount > 1 ? 's' : ''} de risque actif${analysis.signalCount > 1 ? 's' : ''} · ${metric(analysis.values.remainingStoryPoints, ' points restants')}`}</p><button className="tw-button mt-[9px] flex items-center gap-[5px] border-0 bg-transparent px-0 py-[4px] font-sans text-[#397708] text-button font-[750] cursor-pointer" type="button" aria-expanded={explanationOpen} onClick={() => setExplanationOpen((value) => !value)}><AppIcon name="info" size={14} />{explanationOpen ? 'Masquer le calcul' : 'Comprendre le calcul'}</button></article>
        <div className={factsGrid}>{facts.map(([icon, label, value]) => <article className={factCard} key={label}><span className={factIcon}><AppIcon name={icon} size={15} /></span><small className="min-h-[24px] text-muted text-small leading-[1.35] max-[700px]:min-h-0">{label}</small><strong className="text-section-title [overflow-wrap:anywhere]">{value}</strong></article>)}</div>
      </section>
      {explanationOpen && <RiskBreakdown metrics={analysis.metrics} factors={analysis.factors} score={analysis.forecast.riskScore} />}
    </>
  );
}

export default RiskSummary;
