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
    <div className={`react-app-shell${collapsed ? ' react-app-shell--collapsed' : ''}`}>
      <Sidebar
        activePage={activePage}
        appVersion={appVersion}
        collapsed={collapsed}
        onToggleCollapsed={() => setCollapsed((current) => !current)}
        onNavigate={onNavigate}
      />
      <div className="react-main-area">
        <Header activePage={activePage} user={user} onNavigate={onNavigate} onLogout={onLogout} />
        <main className={`react-page-content react-page-content--${activePage}`} aria-live="polite">{children}</main>
      </div>
    </div>
  );
}

export default ProtectedLayout;
