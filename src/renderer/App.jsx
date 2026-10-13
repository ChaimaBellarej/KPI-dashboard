import { useEffect, useState } from 'react';
import ProtectedLayout from './components/ProtectedLayout';
import AnalysisPage from './pages/AnalysisPage';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import SettingsPage from './pages/SettingsPage';
import TeamPage from './pages/TeamPage';
import { DashboardDataProvider } from './contexts/DashboardDataContext';
import { getAppInfo, getCurrentUser, login, logout } from './services/electronApi';

const pages = Object.freeze({
  dashboard: DashboardPage,
  team: TeamPage,
  analysis: AnalysisPage,
  settings: SettingsPage,
});

function App() {
  const [appInfo, setAppInfo] = useState({ bridgeAvailable: false, version: null });
  const [authState, setAuthState] = useState({ status: 'checking', user: null, message: '' });
  const [activePage, setActivePage] = useState('dashboard');

  useEffect(() => {
    let active = true;

    getAppInfo().then((info) => {
      if (active) setAppInfo(info);
    });

    getCurrentUser().then((user) => {
      if (!active) return;
      setAuthState({ status: user ? 'authenticated' : 'guest', user, message: '' });
    }).catch(() => {
      if (active) {
        setAuthState({ status: 'guest', user: null, message: 'Service d’authentification indisponible.' });
      }
    });

    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(credentials) {
    const result = await login(credentials);
    if (result?.success && result.user) {
      setActivePage('dashboard');
      setAuthState({ status: 'authenticated', user: result.user, message: '' });
    }
    return result;
  }

  async function handleLogout() {
    const result = await logout();
    if (!result?.success) throw new Error('Déconnexion impossible.');
    setActivePage('dashboard');
    setAuthState({ status: 'guest', user: null, message: '' });
  }

  if (authState.status !== 'authenticated' || !authState.user) {
    return <LoginPage checking={authState.status === 'checking'} initialMessage={authState.message} onLogin={handleLogin} />;
  }

  const ActivePage = pages[activePage] || DashboardPage;
  return (
    <DashboardDataProvider>
      <ProtectedLayout
        activePage={activePage}
        appVersion={appInfo.version}
        user={authState.user}
        onNavigate={setActivePage}
        onLogout={handleLogout}
      >
        <ActivePage />
      </ProtectedLayout>
    </DashboardDataProvider>
  );
}

export default App;
