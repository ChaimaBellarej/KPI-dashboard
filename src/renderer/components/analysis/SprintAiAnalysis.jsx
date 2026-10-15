import { useEffect, useRef } from 'react';
import { BrainCircuit } from 'lucide-react';
import Skeleton from 'react-loading-skeleton';
import AppIcon from '../AppIcon';
import RainbowButton from '../ui/RainbowButton';

const levelLabels = Object.freeze({ high: 'Priorité haute', medium: 'Priorité moyenne', low: 'Priorité basse' });
const skeletonColors = Object.freeze({
  baseColor: 'var(--ai-skeleton-base)',
  highlightColor: 'var(--ai-skeleton-highlight)',
  duration: 1.45,
});
const drawerHeader = 'react-ai-drawer__header flex items-center justify-between gap-content px-[17px] py-[16px] border-b border-border bg-[rgba(255,255,255,0.96)] backdrop-blur-[8px] max-[480px]:p-content';
const drawerEyebrow = 'text-[#4a8f0d] text-label font-extrabold tracking-[0.08em] uppercase';
const drawerTitle = 'mt-[4px] mb-0 flex items-center gap-[7px] text-section-title tracking-[-0.015em] [&>svg]:text-[#4a8f0d]';
const drawerClose = 'size-[34px] grid place-items-center shrink-0 p-0 border border-border rounded-[11px] bg-[#f7f9f5] text-muted cursor-pointer transition-[background-color,border-color,color,transform] duration-[180ms] hover:border-[#c6ddb3] hover:bg-brand-soft hover:text-[#397708] focus-visible:outline-2 focus-visible:outline-[rgba(100,195,9,0.48)] focus-visible:outline-offset-2';
const drawerContent = 'react-ai-drawer__content min-h-0 overflow-x-hidden overflow-y-auto p-[15px] [scrollbar-color:#c9d5c0_transparent] [scrollbar-width:thin] max-[480px]:p-[12px]';
const drawerState = 'min-h-[190px] flex flex-col items-center justify-center gap-compact p-panel border border-dashed border-[#cfddc4] rounded-app-card bg-[linear-gradient(145deg,#fbfef9,#f3f8ef)] text-center [&_strong]:text-card-title [&_p]:m-0 [&_p]:max-w-[300px] [&_p]:text-muted [&_p]:text-secondary [&_p]:leading-[1.55]';
const drawerSection = 'min-w-0 p-[13px] border border-border rounded-[14px] bg-[#fbfcfa]';
const drawerSectionHeader = 'flex items-center justify-between gap-control';
const drawerSectionCount = 'min-w-[25px] h-[25px] grid place-items-center rounded-[8px] bg-brand-soft text-[#397708] text-badge';
const drawerPriorityTones = Object.freeze({
  high: 'border-l-danger',
  medium: 'border-l-[#f59e0b]',
  low: 'border-l-[#8db96b]',
});
const drawerPriorityBadgeTones = Object.freeze({
  high: 'bg-[#ffeded] text-[#b64040]',
  medium: 'bg-[#fff4df] text-[#99600a]',
  low: 'bg-[#edf6e5] text-[#4a8f0d]',
});

function AiSparklesIcon() {
  return (
    <svg width="21" height="19" viewBox="0 0 72 64" fill="currentColor" aria-hidden="true">
      <path d="M49 4c2.2 13.1 9.1 21.8 22 25-12.9 3.2-19.8 11.9-22 25-2.2-13.1-9.1-21.8-22-25 12.9-3.2 19.8-11.9 22-25Z" />
      <path d="M20 28c1.7 9.2 7 14.6 16 17-9 2.4-14.3 7.8-16 17-1.7-9.2-7-14.6-16-17 9-2.4 14.3-7.8 16-17Z" />
      <path d="M23 2c.8 4.8 3.5 7.4 8 8.5-4.5 1.1-7.2 3.7-8 8.5-.8-4.8-3.5-7.4-8-8.5 4.5-1.1 7.2-3.7 8-8.5Z" />
    </svg>
  );
}

function AiAnalysisSkeleton() {
  return (
    <div className="react-ai-drawer__skeleton" role="status" aria-live="polite" aria-label="Génération de l’analyse IA en cours">
      <section>
        <Skeleton width={72} height={10} {...skeletonColors} />
        <Skeleton count={3} height={11} {...skeletonColors} />
      </section>
      <section>
        <Skeleton width={126} height={10} {...skeletonColors} />
        <div className="react-ai-drawer__skeleton-card"><Skeleton count={2} height={10} {...skeletonColors} /></div>
        <div className="react-ai-drawer__skeleton-card"><Skeleton count={2} height={10} {...skeletonColors} /></div>
      </section>
      <section>
        <Skeleton width={118} height={10} {...skeletonColors} />
        <div className="react-ai-drawer__skeleton-action"><Skeleton circle width={26} height={26} {...skeletonColors} /><Skeleton count={2} height={10} {...skeletonColors} /></div>
        <div className="react-ai-drawer__skeleton-action"><Skeleton circle width={26} height={26} {...skeletonColors} /><Skeleton count={2} height={10} {...skeletonColors} /></div>
      </section>
      <span className="react-sr-only">L’analyse du sprint est en cours de génération.</span>
    </div>
  );
}

function SprintAiAnalysis({ state, open, onOpen, onClose }) {
  const triggerRef = useRef(null);
  const closeRef = useRef(null);
  const loading = state.status === 'loading';

  useEffect(() => {
    if (!open) return undefined;
    const animationFrame = window.requestAnimationFrame(() => closeRef.current?.focus());
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, open]);

  const closeDrawer = () => {
    onClose();
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  };

  return (
    <>
      <RainbowButton
        ref={triggerRef}
        type="button"
        className={`react-ai-trigger${open ? ' is-drawer-open' : ''}${loading ? ' is-loading' : ''}`}
        onClick={onOpen}
        aria-label="Ouvrir l'analyse IA du sprint"
        aria-controls="sprint-ai-drawer"
        aria-expanded={open}
        aria-busy={loading}
      >
        <span className="react-ai-trigger__icon" aria-hidden="true"><AiSparklesIcon /></span>
        <span>Générer synthèse</span>
      </RainbowButton>

      <button
        type="button"
        className={`react-ai-drawer-backdrop${open ? ' is-open' : ''}`}
        onClick={closeDrawer}
        aria-label="Fermer l'analyse IA"
        tabIndex={open ? 0 : -1}
      />

      <aside
        id="sprint-ai-drawer"
        className={`react-ai-drawer${open ? ' is-open' : ''}`}
        role="dialog"
        aria-modal="false"
        aria-labelledby="sprint-ai-title"
        aria-hidden={!open}
      >
        <header className={drawerHeader}>
          <div>
            <span className={drawerEyebrow}>Assistant de pilotage</span>
            <h2 className={drawerTitle} id="sprint-ai-title"><BrainCircuit size={19} strokeWidth={1.9} aria-hidden="true" /> Synthèse IA du sprint</h2>
          </div>
          <button className={drawerClose} ref={closeRef} type="button" onClick={closeDrawer} aria-label="Fermer l'analyse IA">
            <AppIcon name="close" size={18} />
          </button>
        </header>

        <div className={drawerContent}>
          {!state.available && (
            <div className={`react-ai-drawer__empty ${drawerState}`}>
              <AppIcon className="text-[#4a8f0d]" name="info" size={20} />
              <div><strong>Analyse indisponible</strong><p>Sélectionnez un seul sprint pour demander une interprétation IA.</p></div>
            </div>
          )}

          {state.available && state.status === 'idle' && (
            <div className={`react-ai-drawer__intro ${drawerState}`}>
              <span className="size-[45px] grid place-items-center rounded-[14px] bg-brand-soft text-[21px]" aria-hidden="true"><BrainCircuit size={22} strokeWidth={1.8} /></span>
              <strong>Prête à analyser ce sprint</strong>
              <p>L’assistant interprète les KPI, alertes et priorités déjà calculés.</p>
              <button type="button" onClick={state.generate}>Générer l’analyse</button>
            </div>
          )}

          {loading && <AiAnalysisSkeleton />}

          {state.available && state.status === 'error' && (
            <div className={`react-ai-drawer__error ${drawerState} border-[#efcaca] bg-[#fff8f8]`} role="alert">
              <AppIcon className="text-danger" name="alert" size={21} />
              <strong>Impossible de générer l’analyse IA.</strong>
              <p>Le service est temporairement indisponible. Vous pouvez réessayer sans quitter ce panneau.</p>
              <button type="button" onClick={state.generate} disabled={loading}>Réessayer</button>
            </div>
          )}

          {state.status === 'success' && state.analysis && (
            <div className="react-ai-drawer__result grid gap-[12px]" aria-live="polite">
              <article className="p-content border border-[#d4e7c4] border-l-4 border-l-brand rounded-[13px] bg-[#f7fcf3]">
                <span className="text-[#4a8f0d] text-label font-extrabold tracking-[0.07em] uppercase">Synthèse</span>
                <p className="mt-[7px] mb-0 text-foreground text-body leading-[1.6]">{state.analysis.summary}</p>
              </article>

              <section className={drawerSection}>
                <header className={drawerSectionHeader}><div><span className="text-[#4a8f0d] text-label font-extrabold tracking-[0.07em] uppercase">Points d’attention</span><h3 className="mt-[3px] mb-0 text-card-title">Signaux à surveiller</h3></div><strong className={drawerSectionCount}>{state.analysis.attentionPoints.length}</strong></header>
                {state.analysis.attentionPoints.length ? (
                  <div className="mt-control grid gap-compact">
                    {state.analysis.attentionPoints.map((item) => (
                      <article key={item.id} className={`p-[11px] border border-border border-l-[3px] rounded-[11px] bg-surface ${drawerPriorityTones[item.level] || drawerPriorityTones.low}`}>
                        <div className="flex items-start justify-between gap-compact"><strong className="text-secondary">{item.title}</strong><span className={`shrink-0 px-[6px] py-[3px] rounded-pill text-small font-[750] ${drawerPriorityBadgeTones[item.level] || drawerPriorityBadgeTones.low}`}>{levelLabels[item.level]}</span></div>
                        <p className="mt-[5px] mb-0 text-muted text-secondary leading-normal">{item.explanation}</p>
                      </article>
                    ))}
                  </div>
                ) : <p className="mt-control mb-0 p-[11px] border border-dashed border-border rounded-control text-muted text-secondary">Aucun point d’attention supplémentaire identifié.</p>}
              </section>

              <section className={drawerSection}>
                <header className={drawerSectionHeader}><div><span className="text-[#4a8f0d] text-label font-extrabold tracking-[0.07em] uppercase">Actions suggérées</span><h3 className="mt-[3px] mb-0 text-card-title">Prochaines décisions</h3></div><strong className={drawerSectionCount}>{state.analysis.suggestedActions.length}</strong></header>
                {state.analysis.suggestedActions.length ? (
                  <ol className="mt-control grid list-none gap-compact p-0">
                    {state.analysis.suggestedActions.map((item, index) => (
                      <li className="grid grid-cols-[28px_minmax(0,1fr)] items-start gap-[9px] p-[11px] border border-border rounded-[11px] bg-surface" key={`${item.priority}-${index}`}>
                        <span className="size-7 grid place-items-center rounded-compact bg-brand-soft text-[#397708] text-badge font-extrabold">{index + 1}</span>
                        <div><strong className="text-secondary">{item.action}</strong><p className="mt-[5px] mb-0 text-muted text-secondary leading-normal">{item.reason}</p><small className={`mt-[6px] inline-block px-[6px] py-[3px] rounded-pill text-small font-[750] ${drawerPriorityBadgeTones[item.priority] || drawerPriorityBadgeTones.low}`}>{levelLabels[item.priority]}</small></div>
                      </li>
                    ))}
                  </ol>
                ) : <p className="mt-control mb-0 p-[11px] border border-dashed border-border rounded-control text-muted text-secondary">Aucune action supplémentaire suggérée.</p>}
              </section>

              <footer className="flex items-center justify-between gap-[12px] px-px pt-[3px] pb-px max-[480px]:items-stretch max-[480px]:flex-col">
                <span className="text-muted text-small leading-[1.45]">L’analyse IA interprète les données disponibles et ne remplace pas la décision du responsable projet.</span>
                <button
                  className="shrink-0 max-[480px]:w-full"
                  type="button"
                  onClick={state.generate}
                  disabled={loading}
                  aria-label="Régénérer l'analyse IA du sprint"
                  title="Une nouvelle génération effectue un nouvel appel IA"
                >
                  ↻ Régénérer
                </button>
              </footer>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

export default SprintAiAnalysis;
