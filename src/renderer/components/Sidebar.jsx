import logoUrl from '../../assets/logo/logo.jpg';
import { navigationItems } from '../navigation';
import AppIcon from './AppIcon';

const sidebarBase = 'react-sidebar relative z-[calc(var(--z-header)+10)] w-[var(--sidebar-width)] min-w-0 flex flex-col pt-[var(--sidebar-top-padding)] pb-[14px] bg-sidebar text-sidebar-foreground transition-[width,padding] duration-[250ms] ease-[ease]';
const brandBase = 'react-brand shrink-0 basis-[calc(var(--app-header-height)-var(--sidebar-top-padding))] grid border-b border-border';
const brandCopyBase = 'react-brand-copy min-w-0 grid gap-[3px] overflow-hidden whitespace-nowrap [transition:max-width_250ms_ease,opacity_180ms_ease,transform_250ms_ease]';
const toggleBase = 'tw-button react-sidebar-toggle absolute top-[calc(var(--app-header-height)/2)] -right-[13px] z-[3] size-[26px] grid place-items-center p-0 -translate-y-1/2 border border-border rounded-full bg-surface text-muted font-sans cursor-pointer shadow-[0_2px_6px_rgba(17,17,17,0.08)] transition-[background-color,color,border-color,box-shadow] duration-[200ms] ease hover:bg-brand hover:border-brand hover:text-white hover:shadow-[0_3px_10px_rgba(100,195,9,0.3)] focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2';
const navItemBase = 'tw-button react-nav-item group relative isolate min-h-[42px] flex items-center border border-transparent text-[13px] font-sans font-[650] text-left cursor-pointer transition-[width,background-color,color,border-color,transform] duration-[220ms] ease-[ease] focus-visible:outline-2 focus-visible:outline-brand-hover focus-visible:outline-offset-2';

function Sidebar({ activePage, appVersion, collapsed, onToggleCollapsed, onNavigate }) {
  return (
    <aside className={`${sidebarBase} ${collapsed ? '[--sidebar-inline-padding:11px] px-[11px]' : '[--sidebar-inline-padding:8px] px-2'}`} aria-label="Navigation principale">
      <div className={`${brandBase} ${collapsed ? 'grid-cols-[30px_0px] justify-center gap-0 mx-0 mb-5 py-2 px-0' : 'grid-cols-[36px_minmax(0,1fr)] gap-[10px] mx-0.5 mb-5 pt-2 px-[3px] pb-3'}`}>
        <img className={`${collapsed ? 'size-[30px] rounded-[9px]' : 'size-9 rounded-[13px]'} shrink-0 object-cover`} src={logoUrl} alt="Logo Com&Dev" />
        <div className={`${brandCopyBase} ${collapsed ? 'max-w-0 opacity-0 -translate-x-1 invisible' : 'max-w-[160px]'}`}><strong className="text-sidebar-foreground text-[15px]">Com&amp;Dev KPI</strong><span className="text-sidebar-muted text-[11px] tracking-[0.035em] uppercase">Pilotage des équipes</span></div>
      </div>
      <button
        className={toggleBase}
        type="button"
        aria-label={collapsed ? 'Déployer la barre latérale' : 'Réduire la barre latérale'}
        aria-expanded={!collapsed}
        title={collapsed ? 'Déployer la barre latérale' : 'Réduire la barre latérale'}
        onClick={onToggleCollapsed}
      >
        <AppIcon className={`react-sidebar-toggle-icon block transition-transform duration-[250ms] ease-[ease] ${collapsed ? '-rotate-90' : 'rotate-90'}`} name="chevronDown" size={15} />
      </button>
      <nav className="react-navigation grid gap-[5px] overflow-visible">
        <p className={`${collapsed ? 'hidden' : 'block'} mt-[7px] mx-[11px] mb-2 text-subtle text-[10px] font-[750] tracking-[0.1em] uppercase`}>Navigation</p>
        {navigationItems.map((item) => (
          <button
            className={`${navItemBase} ${collapsed
              ? `react-nav-item--collapsed w-full justify-center gap-0 p-0 rounded-[13px] ${activePage === item.id
                ? 'active z-[2] bg-background text-[#397708] translate-x-0'
                : 'bg-transparent text-muted hover:transform-none hover:bg-[rgba(100,195,9,0.07)] hover:text-foreground'}`
              : `gap-[11px] px-3 py-0 ${activePage === item.id
                ? 'active z-[2] w-[calc(100%+var(--sidebar-inline-padding))] rounded-l-[14px] rounded-r-none bg-background text-[#397708] translate-x-0.5'
                : 'w-full rounded-[14px] bg-transparent text-muted hover:translate-x-0.5 hover:bg-[rgba(100,195,9,0.07)] hover:text-foreground'}`}`}
            type="button"
            key={item.id}
            aria-label={item.label}
            aria-current={activePage === item.id ? 'page' : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <span className={`absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-5 rounded-r-pill bg-brand origin-center transition-[transform,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${activePage === item.id ? "scale-y-100 opacity-100" : "scale-y-0 opacity-0"}`} aria-hidden="true" />
            <AppIcon className={`react-nav-icon shrink-0 transition-[color,transform] duration-[220ms] ease-[ease] group-hover:scale-105 ${activePage === item.id ? 'scale-105' : ''}`} name={item.icon} />
            <span className={`react-nav-label overflow-hidden whitespace-nowrap [transition:max-width_250ms_ease,opacity_180ms_ease,transform_250ms_ease] ${collapsed ? 'max-w-0 opacity-0 -translate-x-1 invisible' : 'max-w-[150px]'}`}>{item.label}</span>
            <span className={`react-nav-tooltip ${collapsed ? 'absolute top-1/2 left-[calc(100%+10px)] z-[var(--z-user-dropdown)] block py-[7px] px-[10px] border border-border rounded-compact bg-surface text-foreground text-secondary whitespace-nowrap pointer-events-none opacity-0 invisible -translate-y-1/2 -translate-x-[3px] shadow-app-panel transition-[opacity,transform,visibility] duration-[180ms] ease group-hover:opacity-100 group-hover:visible group-hover:-translate-y-1/2 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:visible group-focus-visible:-translate-y-1/2 group-focus-visible:translate-x-0' : 'hidden'}`} aria-hidden="true">{item.label}</span>
          </button>
        ))}
      </nav>
      <footer className={`${collapsed ? 'hidden' : 'flex'} justify-between gap-2 mt-auto pt-[15px] px-[10px] pb-[3px] border-t border-border text-subtle text-[10px]`}><span>Com&amp;Dev KPI</span><span>{appVersion ? `v${appVersion}` : '—'}</span></footer>
    </aside>
  );
}

export default Sidebar;
