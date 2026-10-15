import { useEffect, useState } from 'react';
import Header from './Header';
import Sidebar from './Sidebar';

const SIDEBAR_STORAGE_KEY = 'comdev-sidebar-collapsed';

function getInitialCollapsedState() {
  try {
    const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (stored !== null) return stored === 'true';
  } catch {
    // The sidebar still works when local storage is unavailable.
  }
  return window.matchMedia('(max-width: 900px)').matches;
}

function ProtectedLayout({ activePage, appVersion, user, onNavigate, onLogout, children }) {
  const [collapsed, setCollapsed] = useState(getInitialCollapsedState);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // The preference is optional; navigation must remain available.
    }
  }, [collapsed]);

  return (
    <div className={`react-app-shell h-screen grid grid-cols-[var(--sidebar-width)_minmax(0,1fr)] overflow-hidden bg-background transition-[grid-template-columns] duration-[250ms] ease-[ease] ${collapsed ? 'react-app-shell--collapsed [--sidebar-width:var(--sidebar-collapsed-width)]' : '[--sidebar-width:var(--sidebar-expanded-width)]'}`}>
      <Sidebar
        activePage={activePage}
        appVersion={appVersion}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((current) => !current)}
        onNavigate={onNavigate}
      />
      <div className="min-w-0 flex flex-col overflow-hidden">
        <Header activePage={activePage} user={user} onNavigate={onNavigate} onLogout={onLogout} />
        <main className={`react-page-content react-page-content--${activePage}`} aria-live="polite"><div className="ui-page-transition" key={activePage}>{children}</div></main>
      </div>
    </div>
  );
}

export default ProtectedLayout;
