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

function read(value, path) {
  return path.split('.').reduce((current, key) => current?.[key], value);
}

function ThresholdForm({ settings }) {
  async function submit(event) {
    event.preventDefault();
    await settings.save();
  }
  return (
    <form className="react-settings-form" noValidate onSubmit={submit}>
      <header><div><span>Règles KPI</span><h2>Niveaux d’alerte</h2><p>Les changements s’appliquent au Dashboard, à l’Équipe et à l’Analyse.</p></div><strong className={settings.dirty ? 'dirty' : ''}>{settings.dirty ? 'Modifications en attente' : 'À jour'}</strong></header>
      <div className="react-settings-field-grid">{fields.map((field) => <ThresholdField key={field.path} field={field} value={read(settings.draft, field.path)} bounds={settings.bounds[field.path]} error={settings.validation.errors[field.path]} disabled={settings.busy} onChange={settings.update} />)}</div>
      {!settings.validation.valid && settings.dirty && <p className="react-settings-form-error" role="alert">Vérifiez les valeurs indiquées. Les objectifs doivent rester supérieurs aux seuils critiques.</p>}
      <footer><button type="button" disabled={settings.busy} onClick={settings.reset}><AppIcon name="reset" size={14} />Valeurs par défaut</button><div><button type="button" disabled={settings.busy || !settings.dirty} onClick={settings.cancel}>Annuler</button><button className="primary" type="submit" disabled={settings.busy || !settings.dirty}><AppIcon name="check" size={14} />{settings.busy ? 'Enregistrement…' : 'Enregistrer'}</button></div></footer>
    </form>
  );
}

export default ThresholdForm;
