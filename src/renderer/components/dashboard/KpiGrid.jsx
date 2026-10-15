import { useCallback, useState } from 'react';
import KpiCard from './KpiCard';
import KpiDetailsPanel from './details/KpiDetailsPanel';

const panelCard = 'react-kpi-section p-[22px] border border-border rounded-app-panel bg-surface shadow-app-panel';
const sectionEyebrow = 'text-[#4a8f0d] text-label font-[750] tracking-[0.08em] uppercase';
const sectionTitle = 'mt-[4px] mb-0 text-section-title tracking-[-0.015em]';
const kpiGrid = 'react-kpi-grid mt-section grid grid-cols-3 gap-content max-[1200px]:grid-cols-2 max-[700px]:grid-cols-1';

function KpiGrid({ cards, refreshing = false, animationKey = 'initial' }) {
  const [activeCardId, setActiveCardId] = useState(null);
  const activeCard = cards.find((card) => card.id === activeCardId) || null;
  const closeDetails = useCallback(() => setActiveCardId(null), []);

  return (
    <section className={`${panelCard}${refreshing ? ' is-refreshing' : ''}`} aria-labelledby="react-kpi-title" aria-busy={refreshing}>
      <header>
        <span className={sectionEyebrow}>Indicateurs essentiels</span>
        <h2 className={sectionTitle} id="react-kpi-title">Pilotage du périmètre sélectionné</h2>
      </header>
      <div className={kpiGrid} key={animationKey}>
        {cards.map((card) => <KpiCard card={card} key={card.id} onOpen={setActiveCardId} />)}
      </div>
      {activeCard && <KpiDetailsPanel card={activeCard} onClose={closeDetails} />}
    </section>
  );
}

export default KpiGrid;
