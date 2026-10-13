import logoUrl from '../../assets/logo/logo.jpg';
import { navigationItems } from '../navigation';
import AppIcon from './AppIcon';

function Sidebar({ activePage, appVersion, collapsed, onToggleCollapsed, onNavigate }) {
  return (
    <aside className="react-sidebar" aria-label="Navigation principale">
      <div className="react-brand">
        <img src={logoUrl} alt="Logo Com&Dev" />
        <div><strong>Com&amp;Dev KPI</strong><span>Pilotage des équipes</span></div>
        <button
          className="react-sidebar-toggle"
          type="button"
          aria-label={collapsed ? 'Développer la barre latérale' : 'Réduire la barre latérale'}
          aria-expanded={!collapsed}
          title={collapsed ? 'Développer la barre latérale' : 'Réduire la barre latérale'}
          onClick={onToggleCollapsed}
        >
          <AppIcon name="chevronDown" size={17} />
        </button>
      </div>
      <nav className="react-navigation">
        <p>Navigation</p>
        {navigationItems.map((item) => (
          <button
            className={activePage === item.id ? 'active' : ''}
            type="button"
            key={item.id}
            aria-label={item.label}
            aria-current={activePage === item.id ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <AppIcon name={item.icon} />
            <span className="react-nav-label">{item.label}</span>
            <span className="react-nav-tooltip" aria-hidden="true">{item.label}</span>
          </button>
        ))}
      </nav>
      <footer><span>Com&amp;Dev KPI</span><span>{appVersion ? `v${appVersion}` : '—'}</span></footer>
    </aside>
  );
}

export default Sidebar;
