import { useEffect, useId, useRef, useState } from 'react';
import AppIcon from './AppIcon';

export default function SprintDropdown({ sprints, selectedIds, onToggle, disabled = false }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const trigger = useRef(null);
  const listId = useId();
  const selected = sprints.filter(sprint => selectedIds.includes(String(sprint.id)));
  const caption = selected.length > 1 ? `${selected.length} sprints sélectionnés`
    : selected[0]?.name || selected[0]?.id || 'Choisir un sprint';

  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  return (
    <fieldset className="react-context-filter-field react-context-filter-sprints" disabled={disabled}>
      <legend>Sprints</legend>
      <div ref={root} className="relative" onKeyDown={event => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}>
        <button ref={trigger} type="button" disabled={!sprints.length}
          className="tw-button flex h-[30px] w-full min-w-0 items-center justify-between gap-2 rounded-compact border border-border bg-surface px-[9px] text-left font-sans text-[11px] font-bold text-[#397708] focus-visible:outline-brand"
          aria-label={`Sprints : ${caption}`} aria-expanded={open} aria-controls={listId}
          onClick={() => setOpen(value => !value)}>
          <span className="truncate">{caption}</span><AppIcon name="chevronDown" size={14} className="shrink-0" />
        </button>
        {open && <div id={listId} className="absolute inset-x-0 top-full z-10 mt-1 grid max-h-52 overflow-y-auto rounded-control border border-border bg-surface p-1 shadow-app-panel">
          {sprints.map(sprint => {
            const checked = selectedIds.includes(String(sprint.id));
            return <label key={sprint.id} className="flex items-center gap-2 rounded-compact px-2 py-1.5 text-secondary hover:bg-brand-soft">
              <input type="checkbox" className="shrink-0 accent-brand" checked={checked}
                disabled={checked && selected.length === 1} onChange={() => onToggle(sprint.id)} />
              {sprint.name || sprint.id}
            </label>;
          })}
        </div>}
      </div>
    </fieldset>
  );
}
