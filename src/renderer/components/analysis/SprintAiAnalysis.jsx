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
        <header className="react-ai-drawer__header">
          <div>
            <span>Assistant de pilotage</span>
            <h2 id="sprint-ai-title"><BrainCircuit size={19} strokeWidth={1.9} aria-hidden="true" /> Synthèse IA du sprint</h2>
          </div>
          <button ref={closeRef} type="button" onClick={closeDrawer} aria-label="Fermer l'analyse IA">
            <AppIcon name="close" size={18} />
          </button>
        </header>

        <div className="react-ai-drawer__content">
          {!state.available && (
            <div className="react-ai-drawer__empty">
              <AppIcon name="info" size={20} />
              <div><strong>Analyse indisponible</strong><p>Sélectionnez un seul sprint pour demander une interprétation IA.</p></div>
            </div>
          )}

          {state.available && state.status === 'idle' && (
            <div className="react-ai-drawer__intro">
              <span aria-hidden="true"><BrainCircuit size={22} strokeWidth={1.8} /></span>
              <strong>Prête à analyser ce sprint</strong>
              <p>L’assistant interprète les KPI, alertes et priorités déjà calculés.</p>
              <button type="button" onClick={state.generate}>Générer l’analyse</button>
            </div>
          )}

          {loading && <AiAnalysisSkeleton />}

          {state.available && state.status === 'error' && (
            <div className="react-ai-drawer__error" role="alert">
              <AppIcon name="alert" size={21} />
              <strong>Impossible de générer l’analyse IA.</strong>
              <p>Le service est temporairement indisponible. Vous pouvez réessayer sans quitter ce panneau.</p>
              <button type="button" onClick={state.generate} disabled={loading}>Réessayer</button>
            </div>
          )}

          {state.status === 'success' && state.analysis && (
            <div className="react-ai-drawer__result" aria-live="polite">
              <article className="react-ai-drawer__summary">
                <span>Synthèse</span>
                <p>{state.analysis.summary}</p>
              </article>

              <section className="react-ai-drawer__section">
                <header><div><span>Points d’attention</span><h3>Signaux à surveiller</h3></div><strong>{state.analysis.attentionPoints.length}</strong></header>
                {state.analysis.attentionPoints.length ? (
                  <div className="react-ai-drawer__list">
                    {state.analysis.attentionPoints.map((item) => (
                      <article key={item.id} className={`react-ai-drawer__item react-ai-drawer__item--${item.level}`}>
                        <div><strong>{item.title}</strong><span>{levelLabels[item.level]}</span></div>
                        <p>{item.explanation}</p>
                      </article>
                    ))}
                  </div>
                ) : <p className="react-ai-drawer__none">Aucun point d’attention supplémentaire identifié.</p>}
              </section>

              <section className="react-ai-drawer__section">
                <header><div><span>Actions suggérées</span><h3>Prochaines décisions</h3></div><strong>{state.analysis.suggestedActions.length}</strong></header>
                {state.analysis.suggestedActions.length ? (
                  <ol className="react-ai-drawer__actions">
                    {state.analysis.suggestedActions.map((item, index) => (
                      <li key={`${item.priority}-${index}`}>
                        <span>{index + 1}</span>
                        <div><strong>{item.action}</strong><p>{item.reason}</p><small className={`is-${item.priority}`}>{levelLabels[item.priority]}</small></div>
                      </li>
                    ))}
                  </ol>
                ) : <p className="react-ai-drawer__none">Aucune action supplémentaire suggérée.</p>}
              </section>

              <footer>
                <span>L’analyse IA interprète les données disponibles et ne remplace pas la décision du responsable projet.</span>
                <button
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
