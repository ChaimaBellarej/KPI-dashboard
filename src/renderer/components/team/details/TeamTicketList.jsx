const statusTones = Object.freeze({
  'To Do': 'todo',
  'In Progress': 'progress',
  Testing: 'testing',
  Done: 'done',
  Blocked: 'blocked',
});

function TeamTicketList({ tickets }) {
  return (
    <section className="react-team-details__section" aria-labelledby="react-team-ticket-title">
      <header><div><span>Jira</span><h3 id="react-team-ticket-title">Tickets associés</h3></div><strong>{tickets.length}</strong></header>
      {tickets.length ? (
        <div className="react-team-ticket-list">
          {tickets.map((ticket) => (
            <article key={ticket.id}>
              <span className={`react-team-ticket-status react-team-ticket-status--${statusTones[ticket.status] || 'todo'}`}>{ticket.status || 'Statut indisponible'}</span>
              <div><strong>{ticket.id} · {ticket.title || ticket.summary || 'Ticket sans titre'}</strong><small>{ticket.platform || 'Périmètre indisponible'} · {ticket.points ?? ticket.storyPoints ?? 0} points · {ticket.sprintLabel}</small></div>
            </article>
          ))}
        </div>
      ) : <p className="react-team-details__empty">Aucun ticket directement associé dans le contexte sélectionné.</p>}
    </section>
  );
}

export default TeamTicketList;
