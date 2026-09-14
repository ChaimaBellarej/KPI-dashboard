import Header from './Header';
import Sidebar from './Sidebar';

function ProtectedLayout({ activePage, appVersion, user, onNavigate, onLogout, children }) {
  return (
    <div className="react-app-shell">
      <Sidebar activePage={activePage} appVersion={appVersion} onNavigate={onNavigate} />
      <div className="react-main-area">
        <Header activePage={activePage} user={user} onNavigate={onNavigate} onLogout={onLogout} />
        <main className={`react-page-content react-page-content--${activePage}`} aria-live="polite">{children}</main>
      </div>
    </div>
  );
}

export default ProtectedLayout;
