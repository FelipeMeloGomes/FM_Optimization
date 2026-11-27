import { type LucideIcon, PanelLeftClose, PanelLeftOpen, Search } from 'lucide-react';
import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import logoUrl from '../assets/logo.svg';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../components/ui/tooltip';
import { useSettingsContext } from '../contexts/SettingsContext';
import { isPageLocked } from '../lib/page-lock';
import { getThemeById } from '../lib/theme-config';
import { cn } from '../lib/utils';
import { CATEGORIES, routesByCategory } from '../routes/config';

interface SidebarProps {
  openCommandPalette: () => void;
  /** Estado inicial da sidebar; permite abrir já recolhida. */
  defaultCollapsed?: boolean;
}

interface SidebarLinkProps {
  to: string;
  icon: LucideIcon;
  label: string;
  collapsed: boolean;
}

export function SidebarLink({ to, icon: Icon, label, collapsed }: SidebarLinkProps) {
  const link = (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        cn(
          'group relative flex gap-3 rounded-lg px-3 py-2.5 text-sm transition-[color,background-color,border-color,box-shadow,opacity] duration-200',
          isActive
            ? 'bg-primary/20 text-primary'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          collapsed ? 'size-9 items-center justify-center px-0 gap-0' : 'items-start'
        )
      }
    >
      {({ isActive }) => (
        <>
          {isActive && !collapsed && (
            <div className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-0.5 rounded-full bg-primary" />
          )}
          <Icon
            className="size-5 shrink-0 transition-transform duration-200 group-hover:scale-110"
            aria-hidden="true"
          />
          <span
            className={cn(
              'min-w-0 overflow-hidden transition-[width,opacity] duration-300',
              collapsed
                ? 'w-0 whitespace-nowrap opacity-0'
                : 'w-auto break-words leading-tight opacity-100'
            )}
          >
            {label}
          </span>
        </>
      )}
    </NavLink>
  );

  if (!collapsed) return link;

  return (
    <Tooltip>
      {/*
        O Radix Slot concatena o className do filho em uma string. Como o NavLink
        recebe uma função de className, ela seria convertida no próprio
        código-fonte e as classes reais se perderiam (gap-3 venceria gap-0,
        px-3 venceria px-0), desalinhando o ícone. O span preserva a função
        dentro do trigger.
      */}
      <TooltipTrigger asChild>
        <span className="flex w-full justify-center">{link}</span>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

export function Sidebar({ openCommandPalette, defaultCollapsed = false }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const { settings, resolvedTheme } = useSettingsContext();
  const theme = getThemeById(resolvedTheme);
  const glowColor = theme.signature?.glowColor;

  const groups = CATEGORIES.filter((category) => category.id !== 'configuracoes')
    .map((category) => ({
      category,
      items: routesByCategory(category.id).filter((route) => !isPageLocked(route.path, settings)),
    }))
    .filter((group) => group.items.length > 0);

  const bottomCategory = CATEGORIES.find((category) => category.id === 'configuracoes');
  const bottomItems = routesByCategory('configuracoes').filter(
    (route) => !isPageLocked(route.path, settings)
  );

  return (
    <TooltipProvider delayDuration={200}>
      <aside
        className={cn(
          'flex min-h-0 flex-col gap-2 overflow-hidden border-r border-border bg-sidebar-background px-3 py-4 transition-[width] duration-300 ease-in-out',
          collapsed ? 'w-16' : 'w-56'
        )}
      >
        <div
          className={cn(
            'mb-4 flex shrink-0 items-center',
            collapsed ? 'justify-center' : 'justify-start'
          )}
        >
          <img
            src={logoUrl}
            alt="FM Optimize"
            className={cn(
              'object-contain transition-[width,height,filter] duration-300',
              glowColor
                ? `drop-shadow-[0_0_8px_${glowColor}]`
                : 'drop-shadow-[0_0_6px_var(--color-primary)]',
              collapsed ? 'size-8' : 'size-10'
            )}
          />
        </div>
        <button
          type="button"
          onClick={openCommandPalette}
          className={cn(
            'flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-[color,background-color,border-color,box-shadow,opacity] duration-200 hover:bg-muted hover:text-foreground',
            collapsed && 'mx-auto size-9 justify-center px-0 gap-0'
          )}
        >
          <Search className="size-4 shrink-0" />
          <span
            className={cn(
              'overflow-hidden whitespace-nowrap transition-[width,opacity] duration-300',
              collapsed ? 'w-0 opacity-0' : 'w-auto opacity-100'
            )}
          >
            Buscar
          </span>
          {!collapsed && (
            <kbd className="ml-auto rounded border border-border bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
              Ctrl+K
            </kbd>
          )}
        </button>
        <nav
          className={cn(
            'flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain',
            collapsed
              ? 'items-center pr-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
              : 'pr-1'
          )}
        >
          {groups.map(({ category, items }, index) => (
            <div key={category.id} className="flex flex-col gap-1">
              {index > 0 &&
                (collapsed ? (
                  <div className="my-2 w-full border-t border-border" />
                ) : (
                  !category.hideLabel && (
                    <h3 className="px-3 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
                      {category.label}
                    </h3>
                  )
                ))}
              {items.map((route) => (
                <SidebarLink
                  key={route.path}
                  to={route.path}
                  icon={route.icon}
                  label={route.label}
                  collapsed={collapsed}
                />
              ))}
            </div>
          ))}
        </nav>
        <nav
          className={cn(
            'flex shrink-0 flex-col gap-1 border-t border-border pt-2',
            collapsed && 'items-center'
          )}
        >
          {bottomCategory && !collapsed && (
            <h3 className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
              {bottomCategory.label}
            </h3>
          )}
          {bottomItems.map((route) => (
            <SidebarLink
              key={route.path}
              to={route.path}
              icon={route.icon}
              label={route.label}
              collapsed={collapsed}
            />
          ))}
        </nav>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className={cn(
            'flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-[color,background-color,border-color,box-shadow,opacity] duration-200 hover:bg-muted hover:text-foreground',
            collapsed && 'mx-auto size-9 justify-center px-0 gap-0'
          )}
          aria-label={collapsed ? 'Expandir sidebar' : 'Recolher sidebar'}
        >
          {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
          <span
            className={cn(
              'overflow-hidden whitespace-nowrap transition-[width,opacity] duration-300',
              collapsed ? 'w-0 opacity-0' : 'w-auto opacity-100'
            )}
          >
            Recolher
          </span>
        </button>
      </aside>
    </TooltipProvider>
  );
}
