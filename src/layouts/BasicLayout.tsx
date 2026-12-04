import { useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AppstoreOutlined,
  BankOutlined,
  DownOutlined,
  IdcardOutlined,
  LockOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import {
  Avatar,
  Breadcrumb,
  Button,
  Divider,
  Dropdown,
  Layout,
  Menu,
  Select,
  Tag,
  type BreadcrumbProps,
  type MenuProps,
} from 'antd';
import OrbitWordmark from '@/components/OrbitWordmark';
import { logout } from '@/services/auth';
import { userApi } from '@/services/user';
import { useMenuStore } from '@/stores/menu';
import type { MenuNode } from '@/types/menu';
import type { AuthenticatedUser, EntityReference } from '@/types/user';

const SIDEBAR_COLLAPSED_KEY = 'orbit.layout.sidebarCollapsed';

const ORGANIZATION_VIEW_KEY = 'orbit.view.organizationId';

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

function readOrganizationView(): string {
  try {
    return localStorage.getItem(ORGANIZATION_VIEW_KEY) || '';
  } catch {
    return '';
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

function flattenMenuTree(nodes: MenuNode[]): MenuNode[] {
  return nodes.flatMap((node) => [node, ...flattenMenuTree(node.children)]);
}

function menuLabel(node: MenuNode) {
  if (!node.path) {
    return node.name;
  }
  if (node.type === 'CUSTOM' || node.target === '_blank') {
    return (
      <a
        href={node.path}
        target={node.target === '_blank' ? '_blank' : undefined}
        rel={node.target === '_blank' ? 'noopener noreferrer' : undefined}
      >
        {node.name}
      </a>
    );
  }
  return <Link to={node.path}>{node.name}</Link>;
}

function toMenuItems(nodes: MenuNode[]): NonNullable<MenuProps['items']> {
  return nodes.map((node) => {
    const children = node.children.length > 0 ? toMenuItems(node.children) : undefined;
    return {
      key: node.id,
      icon: (
        <span className="inline-flex w-4 justify-center text-[15px] leading-none">
          {node.icon || '•'}
        </span>
      ),
      label: children ? node.name : menuLabel(node),
      children,
    };
  });
}

export default function BasicLayout() {
  const [collapsed, setCollapsed] = useState(readSidebarCollapsed);
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  const [organizations, setOrganizations] = useState<EntityReference[]>([]);
  const [organizationId, setOrganizationId] = useState(readOrganizationView);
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

  const isAdmin = scope?.scope === 'ADMIN';
  const navMenus = useMemo(() => flattenAdminRoots(menus), [menus]);
  const pageTitle = resolvePageTitle(location.pathname);

  useEffect(() => {
    if (!user?.id) {
      return;
    }
    let cancelled = false;
    userApi
      .get(user.id)
      .then((profile) => {
        if (cancelled) {
          return;
        }
        const orgs = (profile.organizations ?? []).filter((org) => org.id && org.name);
        setOrganizations(orgs);
        setOrganizationId((current) => {
          const fallback = isAdmin ? 'platform' : profile.defaultOrganization?.id || 'all';
          const allowed = new Set<string>([
            isAdmin ? 'platform' : 'all',
            ...orgs.map((org) => org.id),
          ]);
          return allowed.has(current) ? current : fallback;
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user?.id, isAdmin]);

  const menuItems = useMemo<MenuProps['items']>(() => {
    const items: NonNullable<MenuProps['items']> = [];
    const businessItems = toMenuItems(navMenus);
    if (businessItems.length > 0) {
      if (collapsed) {
        items.push(...businessItems);
      } else {
        items.push({ type: 'group', label: '业务菜单', children: businessItems });
      }
    }
    if (scope?.scope === 'NORMAL') {
      const systemItems: NonNullable<MenuProps['items']> = [
        {
          key: 'system-menus',
          icon: <SettingOutlined />,
          label: <Link to="/system/menus">菜单管理</Link>,
        },
      ];
      if (collapsed) {
        items.push(...systemItems);
      } else {
        items.push({ type: 'group', label: '系统管理', children: systemItems });
      }
    }
    return items;
  }, [navMenus, scope, collapsed]);

  const selectedKeys = useMemo(() => {
    if (location.pathname === '/system/menus') {
      return ['system-menus'];
    }
    const match = flattenMenuTree(navMenus)
      .filter((node) => Boolean(node.path))
      .sort((left, right) => (right.path?.length ?? 0) - (left.path?.length ?? 0))
      .find(
        (node) =>
          location.pathname === node.path || location.pathname.startsWith(`${node.path}/`),
      );
    return match ? [match.id] : [];
  }, [location.pathname, navMenus]);

  useEffect(() => {
    if (collapsed) {
      return;
    }
    const keys = navMenus.filter((node) => node.children.length > 0).map((node) => node.id);
    setOpenKeys((current) => Array.from(new Set([...current, ...keys])));
  }, [navMenus, collapsed]);

  const breadcrumbItems = useMemo<NonNullable<BreadcrumbProps['items']>>(() => {
    const pathname = location.pathname;
    const items: NonNullable<BreadcrumbProps['items']> = [
      { title: <Link to="/">工作台</Link> },
    ];
    if (pathname === '/' || pathname === '') {
      return items;
    }
    if (pathname.startsWith('/system/modules/') && pathname.endsWith('/standard-menus')) {
      items.push({ title: <Link to="/system/modules">功能模块管理</Link> });
      items.push({ title: '标准功能菜单' });
      return items;
    }
    if (pathname === '/account') {
      items.push({ title: '个人中心' });
      return items;
    }
    if (pathname === '/system/menus') {
      items.push({ title: '菜单管理' });
      return items;
    }
    const all = flattenMenuTree(navMenus);
    const match = all
      .filter((node) => Boolean(node.path))
      .sort((left, right) => (right.path?.length ?? 0) - (left.path?.length ?? 0))
      .find((node) => pathname === node.path || pathname.startsWith(`${node.path}/`));
    if (match) {
      const byId = new Map(all.map((node) => [node.id, node]));
      const chain: MenuNode[] = [];
      const seen = new Set<string>();
      let cursor: MenuNode | undefined = match;
      while (cursor && !seen.has(cursor.id)) {
        seen.add(cursor.id);
        chain.unshift(cursor);
        cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
      }
      chain.forEach((node, index) => {
        const isLast = index === chain.length - 1;
        items.push({
          title: isLast ? node.name : <Link to={node.path || '#'}>{node.name}</Link>,
        });
      });
      return items;
    }
    items.push({ title: pageTitle });
    return items;
  }, [location.pathname, navMenus, pageTitle]);

  const userMenuItems = useMemo<MenuProps['items']>(
    () => [
      { key: 'profile', icon: <IdcardOutlined />, label: '个人信息' },
      { key: 'preferences', icon: <SettingOutlined />, label: '个人配置' },
      { key: 'password', icon: <LockOutlined />, label: '修改密码' },
      { type: 'divider' },
      { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true },
    ],
    [],
  );

  const organizationOptions = useMemo(() => {
    const options: Array<{ value: string; label: string }> = [
      { value: isAdmin ? 'platform' : 'all', label: isAdmin ? '平台视角' : '全部组织' },
    ];
    organizations.forEach((organization) => {
      if (organization.id && organization.name) {
        options.push({ value: organization.id, label: organization.name });
      }
    });
    return options;
  }, [isAdmin, organizations]);

  const selectedOrganization = organizationOptions.some(
    (option) => option.value === organizationId,
  )
    ? organizationId
    : organizationOptions[0]?.value;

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

  function handleOrganizationChange(value: string) {
    setOrganizationId(value);
    try {
      localStorage.setItem(ORGANIZATION_VIEW_KEY, value);
    } catch {
      // localStorage 不可用时仅保留当前会话状态
    }
  }

  function handleUserMenuClick({ key }: { key: string }) {
    if (key === 'logout') {
      void logout();
      return;
    }
    navigate(`/account?tab=${key}`);
  }

  const userInitial = (user?.name || user?.username || 'U').slice(0, 1).toUpperCase();

  return (
    <Layout className="h-screen">
      <Layout.Sider
        theme="dark"
        width={240}
        collapsedWidth={64}
        collapsed={collapsed}
        trigger={null}
        style={{ background: '#0f172a' }}
      >
        <div className="flex h-full flex-col bg-slate-900">
          <div className="flex h-16 shrink-0 items-center gap-2 border-b border-slate-800 px-3">
            {collapsed ? (
              <Button
                type="text"
                size="small"
                icon={<MenuUnfoldOutlined />}
                onClick={toggleCollapsed}
                title="展开侧边栏"
                style={{ margin: '0 auto', color: '#94a3b8' }}
              />
            ) : (
              <>
                <OrbitWordmark theme="dark" className="h-8 w-auto" />
                {isAdmin && (
                  <Tag color="gold" style={{ marginInlineEnd: 0 }}>
                    后台
                  </Tag>
                )}
                <Button
                  type="text"
                  size="small"
                  icon={<MenuFoldOutlined />}
                  onClick={toggleCollapsed}
                  title="收起侧边栏"
                  style={{ marginLeft: 'auto', color: '#94a3b8' }}
                />
              </>
            )}
          </div>

          <div className="flex-1 overflow-y-auto py-2">
            <Menu
              theme="dark"
              mode="inline"
              inlineCollapsed={collapsed}
              items={menuItems}
              selectedKeys={selectedKeys}
              openKeys={collapsed ? undefined : openKeys}
              onOpenChange={(keys) => setOpenKeys(keys)}
              style={{ background: 'transparent', borderInlineEnd: 'none', fontSize: 13 }}
            />
          </div>

          {!collapsed && (
            <div className="border-t border-slate-800 px-4 py-3 text-[11px] text-slate-500">
              Orbit 智慧运营管理平台
            </div>
          )}
        </div>
      </Layout.Sider>

      <Layout>
        <Layout.Header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            height: 64,
            padding: '0 20px',
            background: '#ffffff',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <div className="flex shrink-0 items-center gap-2">
            <Link
              to="/"
              className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm transition-colors ${
                location.pathname === '/'
                  ? 'bg-slate-100 font-medium text-slate-900'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <AppstoreOutlined />
              工作台
            </Link>
            <Divider type="vertical" style={{ margin: 0 }} />
            <div className="flex items-center gap-1" title="组织视角">
              <BankOutlined style={{ color: '#94a3b8', fontSize: 14 }} />
              <Select
                size="small"
                variant="borderless"
                value={selectedOrganization}
                options={organizationOptions}
                onChange={handleOrganizationChange}
                popupMatchSelectWidth={false}
                style={{ minWidth: 110, fontSize: 13 }}
              />
            </div>
            {isAdmin && (
              <Tag color="gold" style={{ marginInlineEnd: 0 }}>
                后台系统
              </Tag>
            )}
          </div>

          <Dropdown
            trigger={['click']}
            placement="bottomRight"
            menu={{ items: userMenuItems, onClick: handleUserMenuClick }}
          >
            <button
              type="button"
              className="flex shrink-0 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-slate-50"
            >
              <Avatar
                size={32}
                src={user?.avatar || undefined}
                style={{
                  background: 'linear-gradient(135deg, #4dabf7 0%, #1864ab 100%)',
                  color: '#ffffff',
                  fontWeight: 600,
                  boxShadow: '0 1px 2px rgba(15, 23, 42, 0.15)',
                }}
              >
                {userInitial}
              </Avatar>
              <span className="hidden max-w-36 truncate text-sm font-medium text-slate-800 sm:block">
                {user?.name || user?.username || '当前用户'}
              </span>
              <DownOutlined style={{ fontSize: 10, color: '#94a3b8' }} />
            </button>
          </Dropdown>
        </Layout.Header>

        <div className="flex h-10 shrink-0 items-center border-b border-slate-200 bg-white px-6">
          <Breadcrumb items={breadcrumbItems} />
        </div>

        <Layout.Content className="overflow-auto bg-slate-100 p-6">
          <Outlet />
        </Layout.Content>
      </Layout>
    </Layout>
  );
}
