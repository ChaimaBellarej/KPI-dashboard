import { useEffect, useRef } from 'react';
import AppIcon from '../../AppIcon';

function AlertDetailsDialog({ alert, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  return (
    <div className="react-alert-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="react-alert-dialog" role="dialog" aria-modal="true" aria-labelledby="react-alert-dialog-title">
        <header>
          <div><span className={`react-alert-card__icon react-alert-card__icon--${alert.tone}`}><AppIcon name={alert.iconName} size={19} /></span><strong>Action prioritaire</strong></div>
          <button ref={closeRef} type="button" aria-label="Fermer" onClick={onClose}><AppIcon name="close" size={18} /></button>
        </header>
        <div className="react-alert-dialog__content">
          <div className="react-alert-dialog__heading">
            <span className={`react-alert-severity react-alert-severity--${alert.tone}`}>{alert.toneLabel}</span>
            <small>{alert.reference}</small>
            <h2 id="react-alert-dialog-title">{alert.title}</h2>
          </div>
          <dl>
            <div><dt>Responsable</dt><dd>{alert.owner}</dd></div>
            <div><dt>Échéance</dt><dd>{alert.deadline}</dd></div>
            <div><dt>Périmètre</dt><dd>{alert.scope}</dd></div>
          </dl>
          <section><AppIcon name="info" size={18} /><div><strong>Cause identifiée</strong><p>{alert.cause}</p></div></section>
          <section className="impact"><AppIcon name="alert" size={18} /><div><strong>Impact sur le sprint</strong><p>{alert.impact}</p></div></section>
          <section className="action"><AppIcon name="target" size={18} /><div><strong>Action recommandée</strong><p>{alert.action}</p></div></section>
        </div>
      </section>
    </div>
  );
}

export default AlertDetailsDialog;
