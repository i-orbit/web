import { useMemo } from 'react';
import { useMenuStore } from '@/stores/menu';
import type { MenuNode } from '@/types/menu';

function countMenus(nodes: MenuNode[]): number {
  return nodes.reduce((total, node) => total + 1 + countMenus(node.children), 0);
}

function flattenAdminRoots(nodes: MenuNode[]): MenuNode[] {
  return nodes.flatMap((node) => {
    if (node.type === 'ADMIN' && node.code === 'ADMIN_ROOT') {
      return flattenAdminRoots(node.children);
    }
    return [node];
  });
}

export default function Dashboard() {
  const menus = useMenuStore((state) => state.menus);
  const scope = useMenuStore((state) => state.scope);
  const isAdmin = scope?.scope === 'ADMIN';
  const navMenus = useMemo(() => flattenAdminRoots(menus), [menus]);
  const menuCount = useMemo(() => countMenus(navMenus), [navMenus]);
  const identity = isAdmin ? '超级管理员' : scope?.scope === 'NORMAL' ? '租户管理员' : '用户';
  const tenantLabel = isAdmin ? '平台级' : scope?.tenantId || '—';
  const moduleLabel = isAdmin ? '平台管理' : String(scope?.modules?.length ?? 0);

  const stats = [
    { label: '当前身份', value: identity, hint: isAdmin ? '平台后台系统' : '租户业务系统' },
    { label: '当前租户', value: tenantLabel, hint: '数据隔离范围' },
    { label: '功能模块', value: moduleLabel, hint: isAdmin ? '系统级配置' : '已开通模块' },
    { label: '可访问菜单', value: String(menuCount), hint: '当前账号可见范围' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">工作台</h1>
          <p className="mt-1 text-sm text-slate-500">欢迎使用 Orbit 智慧运营管理平台。</p>
        </div>
        <p className="text-xs text-slate-400">
          {new Date().toLocaleDateString('zh-CN', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            weekday: 'long',
          })}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-md border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
              {stat.label}
            </p>
            <p className="mt-2 truncate text-2xl font-semibold text-slate-900">{stat.value}</p>
            <p className="mt-1 text-xs text-slate-500">{stat.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-md border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              {isAdmin ? '后台管理系统' : '业务系统'}
            </h2>
            {isAdmin && (
              <span className="rounded-sm border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">
                后台
              </span>
            )}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            {isAdmin
              ? '当前账号处于平台后台管理系统，可维护功能模块、标准菜单、租户与数据字典等系统级配置。'
              : '当前账号处于租户业务系统，菜单与功能权限由租户管理员统一维护。'}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-sm bg-slate-50 px-3 py-2 text-sm">
              <span className="text-slate-500">账号角色：</span>
              <span className="font-medium text-slate-800">{identity}</span>
            </div>
            <div className="rounded-sm bg-slate-50 px-3 py-2 text-sm">
              <span className="text-slate-500">租户范围：</span>
              <span className="font-medium text-slate-800">{tenantLabel}</span>
            </div>
          </div>
        </div>

        <div className="rounded-md border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">使用提示</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-500">
            <li>通过左侧菜单进入各业务模块。</li>
            <li>右上角可管理个人信息与登录密码。</li>
            <li>如遇权限问题请联系系统管理员。</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
