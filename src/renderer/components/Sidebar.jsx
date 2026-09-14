import logoUrl from '../../assets/logo/logo.jpg';
import { navigationItems } from '../navigation';
import AppIcon from './AppIcon';

function Sidebar({ activePage, appVersion, onNavigate }) {
  return (
    <aside className="react-sidebar" aria-label="Navigation principale">
      <div className="react-brand">
        <img src={logoUrl} alt="Logo Com&Dev" />
        <div><strong>Com&amp;Dev KPI</strong><span>Pilotage des équipes</span></div>
      </div>
      <nav className="react-navigation">
        <p>Navigation</p>
        {navigationItems.map((item) => (
          <button
            className={activePage === item.id ? 'active' : ''}
            type="button"
            key={item.id}
            title={item.label}
            aria-current={activePage === item.id ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <AppIcon name={item.icon} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <footer><span>Com&amp;Dev KPI</span><span>{appVersion ? `v${appVersion}` : '—'}</span></footer>
    </aside>
  );
}

export default Sidebar;
