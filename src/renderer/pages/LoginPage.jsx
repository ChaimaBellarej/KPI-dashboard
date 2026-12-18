import { useEffect, useState } from 'react';
import loginBackgroundUrl from '../../assets/background/login-background.png';
import logoUrl from '../../assets/logo/logo.jpg';
import AppIcon from '../components/AppIcon';

const authInput = 'w-full h-[45px] py-0 px-[14px] border border-[#dce2d7] rounded-[12px] outline-none bg-[rgba(248,250,246,0.96)] text-foreground font-sans shadow-[inset_0_1px_2px_rgba(17,17,17,0.02)] transition-[border-color,box-shadow,background-color] duration-[190ms] placeholder:text-[#a0a89a] hover:border-[#c7d1bf] focus:border-brand focus:bg-white focus:shadow-[0_0_0_4px_rgba(100,195,9,0.12),0_7px_18px_rgba(63,112,25,0.06)] [@media(max-height:680px)]:h-[41px]';
const rememberCheckbox = 'size-[17px] m-0 p-0 accent-brand cursor-pointer focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2';
const authForm = 'grid gap-[16px] [@media(max-height:680px)]:gap-[11px]';
const authField = 'grid gap-[7px]';
const authFieldLabel = 'text-[#2c3229] text-[11px] font-bold';
const authInputWrap = 'group relative w-full flex items-center text-[#899283] text-[length:inherit] font-[inherit] tracking-normal';
const authInputIcon = 'absolute left-[13px] z-[1] pointer-events-none transition-colors duration-[180ms] group-focus-within:text-[#4a8f0d]';
const passwordToggle = 'tw-button react-auth-password-toggle absolute right-[7px] size-[34px] grid place-items-center p-0 border-0 rounded-[9px] bg-transparent text-[#7d8677] font-sans cursor-pointer transition-[background-color,color,transform] duration-[180ms] hover:bg-brand-soft hover:text-[#397708] focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-1';
const rememberLabel = 'flex items-center gap-[9px] min-h-[22px] w-fit cursor-pointer text-[#4f584a]';
const authError = '-mt-[3px] mb-0 py-[10px] px-3 border border-[#f2caca] rounded-control bg-[#fff4f4] text-[#b91c1c] text-[12px] leading-[1.45] shadow-[0_6px_16px_rgba(185,28,28,0.05)]';
const authSubmit = 'tw-button min-h-[48px] inline-flex items-center justify-center gap-[9px] mt-px border-0 rounded-[13px] bg-[linear-gradient(135deg,#64c309,#79d626)] text-[#153500] text-[13px] font-sans font-extrabold cursor-pointer shadow-[0_10px_22px_rgba(100,195,9,0.2)] transition-[background-color,box-shadow,transform] duration-[190ms] enabled:hover:-translate-y-0.5 enabled:hover:bg-[linear-gradient(135deg,#70d315,#86e234)] enabled:hover:shadow-[0_13px_28px_rgba(100,195,9,0.28)] enabled:active:translate-y-0 enabled:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-[#397708] focus-visible:outline-offset-[3px] disabled:cursor-wait disabled:opacity-70 [@media(max-height:680px)]:min-h-[42px]';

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
    <main className="react-login">
      <aside className="react-login__visual" aria-hidden="true">
        <img className="react-login__photo" src={loginBackgroundUrl} alt="" />
        <div className="react-login__shade" />
        <div className="react-login__brand">
          <img src={logoUrl} alt="" />
          <strong>Com&amp;Dev KPI</strong>
        </div>
        <div className="react-login__card react-login__card--sprint">
          <span className="react-login__dot" />
          <span>Sprint en cours · <strong>78 % livré</strong></span>
        </div>
        <div className="react-login__card react-login__card--completion">
          <span>Complétion <strong>70 %</strong></span>
          <span className="react-login__bar"><span /></span>
        </div>
        <div className="react-login__pitch">
          <h2>Pilotez vos sprints en un coup d’œil.</h2>
          <p>KPI, alertes et analyses de l’équipe, réunis au même endroit.</p>
        </div>
      </aside>
      <section className="react-login__panel" aria-labelledby="react-sign-in-title">
        <div className="react-login__form-wrap">
          <div className="react-login__intro">
            <h1 id="react-sign-in-title">Bon retour</h1>
            <p>Connectez-vous pour accéder à l’espace de pilotage.</p>
          </div>
        {checking ? (
          <div className="react-session-check grid gap-[15px] min-h-[165px] content-center" role="status" aria-label="Vérification de la session"><span className="react-sr-only">Vérification de la session…</span><span className="ui-skeleton h-[45px] rounded-[12px]" aria-hidden="true" /><span className="ui-skeleton h-[45px] rounded-[12px]" aria-hidden="true" /><span className="ui-skeleton h-[46px] rounded-[13px]" aria-hidden="true" /></div>
        ) : (
          <form className={`${authForm} react-auth-form`} onSubmit={handleSubmit} aria-busy={loading} noValidate>
            <div className={authField} style={{ '--i': 0 }}>
              <label className={authFieldLabel} htmlFor="react-auth-username">Nom d’utilisateur</label>
              <span className={authInputWrap}>
                <AppIcon className={authInputIcon} name="user" size={18} />
                <input className={`${authInput} pl-[42px]`} id="react-auth-username" name="username" type="text" autoComplete="username" placeholder="Votre identifiant" spellCheck="false" autoFocus required />
              </span>
            </div>
            <div className={authField} style={{ '--i': 1 }}>
              <label className={authFieldLabel} htmlFor="react-auth-password">Mot de passe</label>
              <span className={authInputWrap}>
                <AppIcon className={authInputIcon} name="lock" size={18} />
                <input className={`${authInput} pl-[42px] pr-[46px]`} id="react-auth-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Votre mot de passe" required />
                <button
                  className={passwordToggle}
                  type="button"
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  <AppIcon name={showPassword ? 'eyeOff' : 'eye'} size={18} />
                </button>
              </span>
            </div>
            <label className={rememberLabel} style={{ '--i': 2 }}><input className={rememberCheckbox} type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} /><span className="text-[11px] font-[650]">Se souvenir de moi</span></label>
            {error && <p className={`${authError} react-auth-error`} role="alert">{error}</p>}
            <button className={authSubmit} style={{ '--i': 3 }} type="submit" disabled={loading}>{loading && <span className="react-spinner" aria-hidden="true" />}<span>{loading ? 'Connexion…' : 'Se connecter →'}</span></button>
          </form>
        )}
        </div>
      </section>
    </main>
  );
}

export default LoginPage;
