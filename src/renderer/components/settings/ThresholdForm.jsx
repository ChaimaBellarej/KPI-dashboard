import AppIcon from '../AppIcon';
import ThresholdField from './ThresholdField';

const fields = Object.freeze([
  Object.freeze({ path: 'completion.riskBelow', label: 'Complétion minimale', description: 'En dessous de cette valeur, le sprint passe en risque.', icon: 'percentage', tone: 'blue' }),
  Object.freeze({ path: 'completion.targetAt', label: 'Objectif de complétion', description: 'À partir de cette valeur, l’objectif est considéré comme maîtrisé.', icon: 'target', tone: 'green' }),
  Object.freeze({ path: 'blockage.criticalAbove', label: 'Blocage critique', description: 'Au-dessus de cette proportion de tickets, une intervention est requise.', icon: 'blocked', tone: 'orange' }),
  Object.freeze({ path: 'reliability.criticalBelow', label: 'Fiabilité critique', description: 'En dessous de cette valeur, la livraison devient critique.', icon: 'alert', tone: 'orange' }),
  Object.freeze({ path: 'reliability.stableAt', label: 'Objectif de fiabilité', description: 'À partir de cette valeur, la livraison est considérée stable.', icon: 'target', tone: 'green' }),
  Object.freeze({ path: 'quality.riskBelow', label: 'Qualité critique', description: 'En dessous de cette valeur, la qualité nécessite une intervention.', icon: 'bug', tone: 'red' }),
  Object.freeze({ path: 'quality.targetAt', label: 'Objectif de qualité', description: 'Part minimale du périmètre attendue sans bug ouvert.', icon: 'quality', tone: 'green' }),
  Object.freeze({ path: 'load.overloadedAbove', label: 'Seuil de surcharge', description: 'Une charge supérieure à cette capacité signale une surcharge.', icon: 'users', tone: 'red' }),
]);

const standardButton = 'tw-button min-h-[34px] inline-flex items-center justify-center gap-[6px] px-[11px] border border-border rounded-compact bg-surface font-sans text-muted text-button font-[750] cursor-pointer enabled:hover:border-[#cfe3be] enabled:hover:bg-brand-soft enabled:hover:text-[#397708] disabled:cursor-not-allowed disabled:opacity-[0.45]';
const primaryButton = 'tw-button min-h-[34px] inline-flex items-center justify-center gap-[6px] px-[11px] border border-brand rounded-compact bg-brand font-sans text-[#173c02] text-button font-[750] cursor-pointer shadow-[0_6px_14px_rgba(100,195,9,0.16)] enabled:hover:border-brand-hover enabled:hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-[0.45]';
const settingsStateBadge = 'shrink-0 px-compact py-[6px] rounded-[8px] text-badge';
const formError = 'mt-control mb-0 px-control py-[9px] rounded-compact bg-[#ffeded] text-[#b64040] text-secondary';
const formPanel = 'p-[15px] border border-border rounded-[18px] bg-surface shadow-[0_8px_24px_rgba(42,55,31,0.03)]';
const formHeader = 'mb-[13px] flex items-start justify-between gap-content max-[700px]:flex-col';
const formEyebrow = 'text-[#4a8f0d] text-label font-extrabold tracking-[0.08em] uppercase';
const formTitle = 'mt-[3px] mb-0 text-section-title';
const formCopy = 'mt-[4px] mb-0 text-muted text-secondary';
const fieldGrid = 'grid grid-cols-2 gap-compact max-[700px]:grid-cols-1';
const formFooter = 'mt-[13px] pt-[12px] flex items-center justify-between gap-[9px] border-t border-border max-[700px]:flex-col max-[700px]:items-stretch [&_button]:max-[700px]:w-full';
const formActions = 'flex gap-[7px] max-[700px]:grid max-[700px]:grid-cols-2 max-[460px]:grid-cols-1';

function read(value, path) {
  return path.split('.').reduce((current, key) => current?.[key], value);
}

function ThresholdForm({ settings }) {
  async function submit(event) {
    event.preventDefault();
    await settings.save();
  }
  return (
    <form className={formPanel} noValidate onSubmit={submit}>
      <header className={formHeader}><div><span className={formEyebrow}>Règles KPI</span><h2 className={formTitle}>Niveaux d’alerte</h2><p className={formCopy}>Les changements s’appliquent au Dashboard, à l’Équipe et à l’Analyse.</p></div><strong className={`${settingsStateBadge} ${settings.dirty ? 'bg-[#fff4df] text-[#9d630f]' : 'bg-brand-soft text-[#397708]'}`}>{settings.dirty ? 'Modifications en attente' : 'À jour'}</strong></header>
      <div className={fieldGrid}>{fields.map((field) => <ThresholdField key={field.path} field={field} value={read(settings.draft, field.path)} bounds={settings.bounds[field.path]} error={settings.validation.errors[field.path]} disabled={settings.busy} onChange={settings.update} />)}</div>
      {!settings.validation.valid && settings.dirty && <p className={formError} role="alert">Vérifiez les valeurs indiquées. Les objectifs doivent rester supérieurs aux seuils critiques.</p>}
      <footer className={formFooter}><button className={standardButton} type="button" disabled={settings.busy} onClick={settings.reset}><AppIcon name="reset" size={14} />Valeurs par défaut</button><div className={formActions}><button className={standardButton} type="button" disabled={settings.busy || !settings.dirty} onClick={settings.cancel}>Annuler</button><button className={primaryButton} type="submit" disabled={settings.busy || !settings.dirty}><AppIcon name="check" size={14} />{settings.busy ? 'Enregistrement…' : 'Enregistrer'}</button></div></footer>
    </form>
  );
}

export default ThresholdForm;
