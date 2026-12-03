import { useEffect, useState } from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { logout } from '@/services/auth';
import { useMenuStore } from '@/stores/menu';
import type { MenuNode } from '@/types/menu';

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

  const icon = <span className="text-lg leading-none">{node.icon || '•'}</span>;

  if (!hasChildren) {
    if (!node.path) {
      return null;
    }
    const openInNewWindow = node.target === '_blank';
    const linkClassName = `mb-1 flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-slate-300 transition-colors hover:bg-slate-700 hover:text-white ${
      collapsed ? 'justify-center' : ''
    }`;
    if (node.type === 'CUSTOM' || openInNewWindow) {
      return (
        <a
          href={node.path}
          target={openInNewWindow ? '_blank' : undefined}
          rel={openInNewWindow ? 'noopener noreferrer' : undefined}
          title={node.name}
          style={indent}
          className={linkClassName}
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
          `mb-1 flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
            isActive
              ? 'bg-primary-500 text-white'
              : 'text-slate-300 hover:bg-slate-700 hover:text-white'
          } ${collapsed ? 'justify-center' : ''}`
        }
      >
        {icon}
        {!collapsed && <span className="truncate">{node.name}</span>}
      </NavLink>
    );
  }

  return (
    <div className="mb-1">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        title={node.name}
        className={`flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm text-slate-300 transition-colors hover:bg-slate-700 hover:text-white ${
          collapsed ? 'justify-center' : ''
        }`}
      >
        {icon}
        {!collapsed && (
          <>
            <span className="flex-1 truncate text-left">{node.name}</span>
            <span className="text-xs text-slate-500">{open ? '▾' : '▸'}</span>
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

export default function BasicLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const menus = useMenuStore((state) => state.menus);
  const scope = useMenuStore((state) => state.scope);
  const load = useMenuStore((state) => state.load);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside
        className={`flex flex-col bg-slate-800 text-slate-300 transition-all duration-300 ${
          collapsed ? 'w-16' : 'w-56'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-700 px-4">
          {!collapsed && <span className="text-lg font-bold text-white">Orbit</span>}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="cursor-pointer text-slate-400 hover:text-white"
          >
            {collapsed ? '▶' : '◀'}
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-2">
          <NavLink
            to="/"
            end
            title="Dashboard"
            className={({ isActive }) =>
              `mb-1 flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                isActive
                  ? 'bg-primary-500 text-white'
                  : 'text-slate-300 hover:bg-slate-700 hover:text-white'
              } ${collapsed ? 'justify-center' : ''}`
            }
          >
            <span className="text-lg leading-none">📊</span>
            {!collapsed && <span>Dashboard</span>}
          </NavLink>

          {menus.map((menu) => (
            <SidebarNode key={menu.id} node={menu} collapsed={collapsed} depth={0} />
          ))}

          {scope?.scope === 'NORMAL' && (
            <div className="mt-2 border-t border-slate-700 pt-2">
              {!collapsed && (
                <p className="px-3 pb-1 text-xs uppercase tracking-wide text-slate-500">系统管理</p>
              )}
              <NavLink
                to="/system/menus"
                title="菜单管理"
                className={({ isActive }) =>
                  `mb-1 flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors ${
                    isActive
                      ? 'bg-primary-500 text-white'
                      : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                  } ${collapsed ? 'justify-center' : ''}`
                }
              >
                <span className="text-lg leading-none">🗂️</span>
                {!collapsed && <span>菜单管理</span>}
              </NavLink>
            </div>
          )}
        </nav>
      </aside>

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-14 items-center justify-between border-b border-gray-200 bg-white px-6 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-800">Orbit Admin</h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500">
              {scope?.scope === 'NORMAL' ? '租户管理员' : scope ? '超级管理员' : '用户'}
            </span>
            <button
              type="button"
              onClick={() => void logout()}
              className="cursor-pointer rounded-md px-3 py-1.5 text-sm text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700"
            >
              退出登录
            </button>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
