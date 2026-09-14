import { useEffect, useState } from 'react';
import logoUrl from '../../assets/logo/logo.jpg';

function LoginPage({ checking, initialMessage = '', onLogin }) {
  const [error, setError] = useState(initialMessage);
  const [loading, setLoading] = useState(false);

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
      const result = await onLogin({ username, password });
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
    <main className="react-auth-screen">
      <section className="react-auth-card" aria-labelledby="react-sign-in-title">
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
          <form className="react-auth-form" onSubmit={handleSubmit} noValidate>
            <label><span>Nom d’utilisateur</span><input name="username" type="text" autoComplete="username" spellCheck="false" autoFocus required /></label>
            <label><span>Mot de passe</span><input name="password" type="password" autoComplete="current-password" required /></label>
            {error && <p className="react-auth-error" role="alert">{error}</p>}
            <button type="submit" disabled={loading}>{loading && <span className="react-spinner" aria-hidden="true" />}<span>{loading ? 'Connexion…' : 'Se connecter'}</span></button>
          </form>
        )}
        <p className="react-auth-footnote">Session locale sécurisée · SQL Server</p>
      </section>
    </main>
  );
}

export default LoginPage;
