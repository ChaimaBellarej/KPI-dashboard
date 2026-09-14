import AppIcon from '../AppIcon';

function ThresholdField({ field, value, bounds, error, disabled, onChange }) {
  const errorId = `react-setting-${field.path.replace('.', '-')}-error`;
  return (
    <label className={`react-settings-field ${error ? 'react-settings-field--error' : ''}`}>
      <span className={`react-settings-field__icon react-settings-field__icon--${field.tone}`}><AppIcon name={field.icon} size={17} /></span>
      <span className="react-settings-field__copy"><strong>{field.label}</strong><small>{field.description}</small>{error && <em id={errorId}>{error}</em>}</span>
      <span className="react-settings-number"><input type="number" required step="1" min={bounds.min} max={bounds.max} value={value} disabled={disabled} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} onChange={(event) => onChange(field.path, event.target.value)} /><i>%</i></span>
    </label>
  );
}

export default ThresholdField;
