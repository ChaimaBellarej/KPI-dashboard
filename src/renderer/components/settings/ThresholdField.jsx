import AppIcon from '../AppIcon';

const fieldShell = 'min-w-0 hover:border-[#d6ddcf] min-h-[76px] grid grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-compact p-control border border-border rounded-[11px] bg-[#fbfcfa] transition-[border-color,background-color] duration-150 focus-within:border-[#9fd56f] focus-within:bg-surface focus-within:shadow-[0_0_0_3px_rgba(100,195,9,0.09)] max-[460px]:grid-cols-[32px_minmax(0,1fr)]';
const fieldIcon = 'w-[34px] h-[34px] grid place-items-center rounded-compact bg-brand-soft text-[#397708] max-[460px]:w-[32px] max-[460px]:h-[32px]';
const fieldIconTones = Object.freeze({
  blue: 'bg-[#edf4ff] text-[#3973c8]',
  green: '',
  orange: 'bg-[#fff4df] text-[#a5650e]',
  red: 'bg-[#ffeded] text-[#b64040]',
});

function ThresholdField({ field, value, bounds, error, disabled, onChange }) {
  const errorId = `react-setting-${field.path.replace('.', '-')}-error`;
  const numberControl = 'h-[34px] flex items-center overflow-hidden border border-[#d4dace] rounded-compact bg-surface transition-[background-color,border-color,color,box-shadow] duration-[190ms] max-[520px]:col-start-2 max-[520px]:w-[78px]';
  const numberInput = 'w-[52px] h-full py-0 pr-[3px] pl-compact border-0 outline-none bg-transparent text-foreground font-sans text-body font-[750] disabled:opacity-60';
  return (
    <label className={`${fieldShell} ${error ? 'border-[#efb8b8] bg-[#fffafa]' : ''}`}>
      <span className={`${fieldIcon} ${fieldIconTones[field.tone] || ''}`}><AppIcon name={field.icon} size={17} /></span>
      <span className="min-w-0"><strong className="block text-card-title">{field.label}</strong><small className="block mt-[3px] text-muted text-small leading-[1.4]">{field.description}</small>{error && <em className="ui-alert-enter block mt-[4px] text-[#b64040] text-small not-italic font-[650]" id={errorId}>{error}</em>}</span>
      <span className={numberControl}><input className={numberInput} type="number" required step="1" min={bounds.min} max={bounds.max} value={value} disabled={disabled} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} onChange={(event) => onChange(field.path, event.target.value)} /><i className="pr-compact text-muted text-small not-italic font-[650]">%</i></span>
    </label>
  );
}

export default ThresholdField;
