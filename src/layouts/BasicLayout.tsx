import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import OrbitWordmark from '@/components/OrbitWordmark';
import { logout } from '@/services/auth';
import { userApi } from '@/services/user';
import { useMenuStore } from '@/stores/menu';
import type { MenuNode } from '@/types/menu';
import type { AuthenticatedUser } from '@/types/user';

const SIDEBAR_COLLAPSED_KEY = 'orbit.layout.sidebarCollapsed';

const PAGE_TITLES: Array<[string, string]> = [
  ['/system/modules', '功能模块管理'],
  ['/system/menus', '菜单管理'],
  ['/system/tenants', '租户管理'],
  ['/system/dictionaries/categories', '数据字典类型管理'],
  ['/system/dictionaries', '数据字典管理'],
  ['/account', '个人中心'],
  ['/', '工作台'],
];

function resolvePageTitle(pathname: string): string {
  if (pathname.startsWith('/system/modules/') && pathname.endsWith('/standard-menus')) {
    return '标准功能菜单';
  }
  const match = PAGE_TITLES.find(([path]) => pathname === path || pathname.startsWith(`${path}/`));
  return match?.[1] ?? '工作台';
}

function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function flattenAdminRoots(nodes: MenuNode[]): MenuNode[] {
  return nodes.flatMap((node) => {
    if (node.type === 'ADMIN' && node.code === 'ADMIN_ROOT') {
      return flattenAdminRoots(node.children);
    }
    return [node];
  });
}

const itemClass = (collapsed: boolean) =>
  `mb-0.5 flex items-center gap-2.5 rounded-sm border-l-2 px-3 py-2 text-[13px] transition-colors ${
    collapsed ? 'justify-center' : ''
  }`;

function SidebarNode({
  node,
  collapsed,
  depth,
}: {
  node: MenuNode;
  collapsed: boolean;
  depth: number;
}) {
  const [open, setOpen] = useState(depth === 0);
  const hasChildren = node.children.length > 0;
  const indent = !collapsed && depth > 0 ? { paddingLeft: `${12 + depth * 16}px` } : undefined;
  const icon = (
    <span className="w-4 shrink-0 text-center text-sm leading-none opacity-80">
      {node.icon || '•'}
    </span>
  );

  if (!hasChildren) {
    if (!node.path) {
      return null;
    }
    const openInNewWindow = node.target === '_blank';
    if (node.type === 'CUSTOM' || openInNewWindow) {
      return (
        <a
          href={node.path}
          target={openInNewWindow ? '_blank' : undefined}
          rel={openInNewWindow ? 'noopener noreferrer' : undefined}
          title={node.name}
          style={indent}
          className={`${itemClass(collapsed)} border-transparent text-slate-400 hover:bg-slate-800 hover:text-white`}
        >
          {icon}
          {!collapsed && <span className="truncate">{node.name}</span>}
        </a>
      );
    }
    return (
      <NavLink
        to={node.path}
        end={node.path === '/'}
        title={node.name}
        style={indent}
        className={({ isActive }) =>
          `${itemClass(collapsed)} ${
            isActive
              ? 'border-primary-400 bg-slate-800 text-white'
              : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-white'
          }`
        }
      >
        {icon}
        {!collapsed && <span className="truncate">{node.name}</span>}
      </NavLink>
    );
  }

  return (
    <div className="mb-0.5">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        title={node.name}
        style={indent}
        className={`${itemClass(collapsed)} w-full cursor-pointer border-transparent text-slate-400 hover:bg-slate-800 hover:text-white`}
      >
        {icon}
        {!collapsed && (
          <>
            <span className="flex-1 truncate text-left">{node.name}</span>
            <span className="text-[10px] text-slate-500">{open ? '▾' : '▸'}</span>
          </>
        )}
      </button>
      {open &&
        node.children.map((child) => (
          <SidebarNode key={child.id} node={child} collapsed={collapsed} depth={depth + 1} />
        ))}
    </div>
  );
}

function DropdownItem({
  children,
  onClick,
  danger = false,
}: {
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={`flex w-full cursor-pointer items-center px-4 py-2 text-left text-sm transition-colors ${
        danger
          ? 'text-red-600 hover:bg-red-50'
          : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
      }`}
    >
      {children}
    </button>
  );
}

export default function BasicLayout() {
  const [collapsed, setCollapsed] = useState(readSidebarCollapsed);
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const menus = useMenuStore((state) => state.menus);
  const scope = useMenuStore((state) => state.scope);
  const load = useMenuStore((state) => state.load);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    userApi
      .current()
      .then((result) => {
        if (!cancelled) {
          setUser(result);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const handleMouseDown = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, []);

  useEffect(() => {
    setDropdownOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!dropdownOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dropdownOpen]);

  const isAdmin = scope?.scope === 'ADMIN';
  const navMenus = useMemo(() => flattenAdminRoots(menus), [menus]);
  const pageTitle = resolvePageTitle(location.pathname);
  const userInitial = (user?.name || user?.username || 'U').slice(0, 1).toUpperCase();
  const roleLabel = isAdmin ? '超级管理员' : scope?.scope === 'NORMAL' ? '租户管理员' : '用户';

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        // localStorage 不可用时仅保留当前会话状态
      }
      return next;
    });
  }

  function go(path: string) {
    setDropdownOpen(false);
    navigate(path);
  }

  return (
    <div className="flex h-screen bg-slate-100">
      <aside
        className={`flex shrink-0 flex-col bg-slate-900 text-slate-300 transition-all duration-200 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-slate-800 px-3">
          {collapsed ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="展开侧边栏"
              className="mx-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-sm text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200"
            >
              »
            </button>
          ) : (
            <>
              <OrbitWordmark theme="dark" className="h-8 w-auto" />
              {isAdmin && (
                <span className="rounded-sm border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-400">
                  后台
                </span>
              )}
              <button
                type="button"
                onClick={toggleCollapsed}
                title="收起侧边栏"
                className="ml-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm text-slate-500 transition-colors hover:bg-slate-800 hover:text-slate-200"
              >
                «
              </button>
            </>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          <NavLink
            to="/"
            end
            title="工作台"
            className={({ isActive }) =>
              `mb-0.5 flex items-center gap-2.5 rounded-sm border-l-2 px-3 py-2 text-[13px] transition-colors ${
                collapsed ? 'justify-center' : ''
              } ${
                isActive
                  ? 'border-primary-400 bg-slate-800 text-white'
                  : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            <svg
              className="h-4 w-4 shrink-0 opacity-80"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />
            </svg>
            {!collapsed && <span>工作台</span>}
          </NavLink>

          {navMenus.length > 0 && (
            <div className="mt-4">
              {!collapsed && (
                <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  业务菜单
                </p>
              )}
              {navMenus.map((menu) => (
                <SidebarNode key={menu.id} node={menu} collapsed={collapsed} depth={0} />
              ))}
            </div>
          )}

          {scope?.scope === 'NORMAL' && (
            <div className="mt-4 border-t border-slate-800 pt-3">
              {!collapsed && (
                <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  系统管理
                </p>
              )}
              <NavLink
                to="/system/menus"
                title="菜单管理"
                className={({ isActive }) =>
                  `mb-0.5 flex items-center gap-2.5 rounded-sm border-l-2 px-3 py-2 text-[13px] transition-colors ${
                    collapsed ? 'justify-center' : ''
                  } ${
                    isActive
                      ? 'border-primary-400 bg-slate-800 text-white'
                      : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <span className="w-4 shrink-0 text-center text-sm leading-none opacity-80">☰</span>
                {!collapsed && <span>菜单管理</span>}
              </NavLink>
            </div>
          )}
        </nav>

        {!collapsed && (
          <div className="border-t border-slate-800 px-4 py-3 text-[11px] text-slate-500">
            Orbit 智慧运营管理平台
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6">
          <div className="flex min-w-0 items-center gap-3">
            <h1 className="truncate text-base font-semibold text-slate-900">{pageTitle}</h1>
            {isAdmin && (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-sm border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                后台系统
              </span>
            )}
          </div>

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((value) => !value)}
              aria-haspopup="menu"
              aria-expanded={dropdownOpen}
              className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-slate-50"
            >
              {user?.avatar ? (
                <img
                  src={user.avatar}
                  alt=""
                  className="h-8 w-8 rounded-full border border-slate-200 object-cover"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-600">
                  {userInitial}
                </span>
              )}
              <span className="hidden text-right sm:block">
                <span className="block max-w-32 truncate text-sm font-medium text-slate-800">
                  {user?.name || '当前用户'}
                </span>
                <span className="block text-xs text-slate-500">{roleLabel}</span>
              </span>
              <svg
                className={`h-4 w-4 text-slate-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`}
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 111.08 1.04l-4.25 4.39a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z"
                  clipRule="evenodd"
                />
              </svg>
            </button>

            {dropdownOpen && (
              <div
                role="menu"
                className="absolute right-0 z-40 mt-2 w-56 overflow-hidden rounded-md border border-slate-200 bg-white py-1 shadow-lg"
              >
                <div className="border-b border-slate-100 px-4 py-3">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {user?.name || '当前用户'}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {user?.username || user?.email || '—'}
                  </p>
                </div>
                <DropdownItem onClick={() => go('/account?tab=profile')}>个人信息</DropdownItem>
                <DropdownItem onClick={() => go('/account?tab=preferences')}>个人配置</DropdownItem>
                <DropdownItem onClick={() => go('/account?tab=password')}>修改密码</DropdownItem>
                <div className="my-1 border-t border-slate-100" />
                <DropdownItem danger onClick={() => void logout()}>
                  退出登录
                </DropdownItem>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-auto bg-slate-100 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
