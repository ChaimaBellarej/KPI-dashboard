import { detailsEmpty, detailsEyebrow, detailsSection, detailsSectionHeader, detailsTitle } from './teamDetailsClasses';

const statusTones = Object.freeze({
  'To Do': 'todo',
  'In Progress': 'progress',
  Testing: 'testing',
  Done: 'done',
  Blocked: 'blocked',
});
const ticketBadge = 'px-[7px] py-[4px] rounded-[7px] text-badge font-[750] whitespace-nowrap transition-colors duration-[180ms]';
const ticketTones = Object.freeze({
  todo: 'bg-[#f0f2ee] text-muted',
  done: 'bg-brand-soft text-[#397708]',
  progress: 'bg-[#eef5ff] text-[#316db9]',
  testing: 'bg-[#f4f0ff] text-[#7551c8]',
  blocked: 'bg-[#fff0f0] text-[#c14343]',
});
const sectionCountBadge = 'min-w-[25px] h-[25px] grid place-items-center rounded-[8px] bg-brand-soft text-[#397708] text-badge';

const ticketList = 'grid gap-[7px]';
const ticketRow = 'min-w-0 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-[9px] p-[9px] border border-border rounded-control bg-surface max-[700px]:grid-cols-1 max-[700px]:items-start';
const ticketCopy = 'min-w-0 grid gap-[3px]';
const ticketTitle = 'overflow-hidden text-card-title text-ellipsis whitespace-nowrap';
const ticketMeta = 'text-muted text-small';

function storyPointsLabel(ticket) {
  const value = ticket.points ?? ticket.storyPoints;
  return value === null || value === undefined ? 'Story Points indisponibles' : `${value} points`;
}

function TeamTicketList({ tickets }) {
  return (
    <section className={detailsSection} aria-labelledby="react-team-ticket-title">
      <header className={detailsSectionHeader}><div><span className={detailsEyebrow}>Jira</span><h3 className={detailsTitle} id="react-team-ticket-title">Tickets associés</h3></div><strong className={sectionCountBadge}>{tickets.length}</strong></header>
      {tickets.length ? (
        <div className={ticketList}>
          {tickets.map((ticket) => (
            <article className={ticketRow} key={ticket.id}>
              <span className={`${ticketBadge} ${ticketTones[statusTones[ticket.status] || 'todo']}`}>{ticket.status || 'Statut indisponible'}</span>
              <div className={ticketCopy}><strong className={ticketTitle}>{ticket.id} · {ticket.title || ticket.summary || 'Ticket sans titre'}</strong><small className={ticketMeta}>{ticket.platform || 'Périmètre indisponible'} · {storyPointsLabel(ticket)} · {ticket.sprintLabel}</small></div>
            </article>
          ))}
        </div>
      ) : <p className={detailsEmpty}>Aucun ticket directement associé dans le contexte sélectionné.</p>}
    </section>
  );
}

export default TeamTicketList;
