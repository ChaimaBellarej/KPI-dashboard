const messages = Object.freeze({
  no_history: 'Aucun snapshot disponible pour ce sprint.',
  insufficient_history: 'Burndown indisponible : deux journées de snapshots distinctes sont nécessaires.',
  multiple_sprints: 'Burndown indisponible lorsque plusieurs sprints sont sélectionnés.',
  sql_unavailable: 'Le Dashboard reste disponible, mais l’historique SQL du Burndown est inaccessible.',
});

function BurndownEmpty({ reason, message }) {
  return (
    <div className="react-burndown-empty" role={message ? 'alert' : 'status'}>
      <span aria-hidden="true">—</span>
      <p>{message || messages[reason] || 'Burndown indisponible pour ce sprint.'}</p>
    </div>
  );
}

export default BurndownEmpty;
