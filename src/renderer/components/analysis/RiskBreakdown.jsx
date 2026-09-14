function RiskBreakdown({ factors, score }) {
  return (
    <section className="react-analysis-risk-breakdown" aria-label="Calcul du risque global">
      <div className="react-analysis-risk-formula"><span>Facteurs cumulés</span><strong>{factors.reduce((total, factor) => total + factor.score, 0)}</strong><i>=</i><span>Score de risque</span><strong>{score} / 8</strong></div>
      <div>{factors.map((factor) => <article key={factor.key}><small>{factor.label}</small><strong>{factor.score} point{factor.score > 1 ? 's' : ''}</strong><span>+{factor.score}</span></article>)}</div>
      <p>Stable sous 2 points, À surveiller entre 2 et 3 points, Critique à partir de 4 points.</p>
    </section>
  );
}

export default RiskBreakdown;
