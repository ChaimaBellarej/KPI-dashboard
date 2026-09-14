import { useCallback, useState } from 'react';
import KpiCard from './KpiCard';
import KpiDetailsPanel from './details/KpiDetailsPanel';

function KpiGrid({ cards, refreshing = false, animationKey = 'initial' }) {
  const [activeCardId, setActiveCardId] = useState(null);
  const activeCard = cards.find((card) => card.id === activeCardId) || null;
  const closeDetails = useCallback(() => setActiveCardId(null), []);

  return (
    <section className={`react-kpi-section${refreshing ? ' is-refreshing' : ''}`} aria-labelledby="react-kpi-title" aria-busy={refreshing}>
      <header>
        <span>Indicateurs essentiels</span>
        <h2 id="react-kpi-title">Pilotage du périmètre sélectionné</h2>
      </header>
      <div className="react-kpi-grid" key={animationKey}>
        {cards.map((card) => <KpiCard card={card} key={card.id} onOpen={setActiveCardId} />)}
      </div>
      {activeCard && <KpiDetailsPanel card={activeCard} onClose={closeDetails} />}
    </section>
  );
}

export default KpiGrid;
