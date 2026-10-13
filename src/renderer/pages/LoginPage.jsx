import { useEffect, useState } from 'react';
import loginBackgroundUrl from '../../assets/background/login.jpeg';
import logoUrl from '../../assets/logo/logo.jpg';
import AppIcon from '../components/AppIcon';

function LoginPage({ checking, initialMessage = '', onLogin }) {
  const [error, setError] = useState(initialMessage);
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => setError(initialMessage), [initialMessage]);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const username = String(formData.get('username') || '').trim();
    const password = String(formData.get('password') || '');
    if (!username || !password) {
      setError('Renseignez votre nom d’utilisateur et votre mot de passe.');
      return;
    }

    form.elements.password.value = '';
    setLoading(true);
    setError('');
    try {
      const result = await onLogin({ username, password, rememberMe });
      if (!result?.success) {
        setError(result?.error === 'service_unavailable'
          ? 'Service d’authentification indisponible.'
          : 'Identifiants incorrects ou compte inactif.');
      }
    } catch {
      setError('Service d’authentification indisponible.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="react-auth-screen" style={{ backgroundImage: `url("${loginBackgroundUrl}")` }}>
      <section className="react-auth-card" aria-labelledby="react-sign-in-title">
        <span className="react-auth-card__accent" aria-hidden="true" />
        <div className="react-auth-brand">
          <img src={logoUrl} alt="Logo Com&Dev" />
          <div><strong>Com&amp;Dev KPI</strong><span>Pilotage des équipes</span></div>
        </div>
        <div className="react-auth-heading">
          <span>Accès administrateur</span>
          <h1 id="react-sign-in-title">Bienvenue</h1>
          <p>Connectez-vous pour accéder à l’espace de pilotage.</p>
        </div>
        {checking ? (
          <div className="react-session-check" role="status"><span className="react-spinner" aria-hidden="true" />Vérification de la session…</div>
        ) : (
          <form className="react-auth-form" onSubmit={handleSubmit} aria-busy={loading} noValidate>
            <div className="react-auth-field">
              <label htmlFor="react-auth-username">Nom d’utilisateur</label>
              <span className="react-auth-input-wrap">
                <AppIcon name="user" size={18} />
                <input id="react-auth-username" name="username" type="text" autoComplete="username" placeholder="Votre identifiant" spellCheck="false" autoFocus required />
              </span>
            </div>
            <div className="react-auth-field">
              <label htmlFor="react-auth-password">Mot de passe</label>
              <span className="react-auth-input-wrap react-auth-input-wrap--password">
                <AppIcon name="lock" size={18} />
                <input id="react-auth-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Votre mot de passe" required />
                <button
                  className="react-auth-password-toggle"
                  type="button"
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  <AppIcon name={showPassword ? 'eyeOff' : 'eye'} size={18} />
                </button>
              </span>
            </div>
            <label className="react-auth-remember"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} /><span>Se souvenir de moi</span></label>
            {error && <p className="react-auth-error" role="alert">{error}</p>}
            <button className="react-auth-submit" type="submit" disabled={loading}>{loading && <span className="react-spinner" aria-hidden="true" />}<span>{loading ? 'Connexion…' : 'Se connecter'}</span></button>
          </form>
        )}
        <p className="react-auth-footnote">Session locale sécurisée · SQL Server</p>
      </section>
    </main>
  );
}

export default LoginPage;
