import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
    BankOutlined,
    BellOutlined,
    CheckSquareOutlined,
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
    Badge,
    Breadcrumb,
    Dropdown,
    Layout,
    Menu,
    Select,
    Tag,
    type BreadcrumbProps,
    type MenuProps,
} from 'antd';
import { tasksApi, TASKS_CHANGED } from '@/services/tasks';
import { inboxApi, INBOX_CHANGED } from '@/services/inbox';
import MenuIcon from '@/components/menu-icon';
import OrbitWordmark from '@/components/orbit-wordmark';
import { logout } from '@/services/auth';
import { tenantApi } from '@/services/tenant';
import { userApi } from '@/services/user';
import { useMenuStore } from '@/stores/menu';
import type { MenuNode } from '@/types/menu';
import type { Tenant } from '@/types/tenant';
import type { AuthenticatedUser, EntityReference } from '@/types/user';

const SIDEBAR_COLLAPSED_KEY = 'orbit.layout.sidebarCollapsed';

const ORGANIZATION_VIEW_KEY = 'orbit.view.organizationId';

const PAGE_TITLES: Array<[string, string]> = [
    ['/system/modules', '功能模块管理'],
    ['/system/menus', '菜单管理'],
    ['/system/organizations', '组织管理'],
    ['/system/areas', '区域位置管理'],
    ['/system/positions', '岗位管理'],
    ['/system/users', '用户管理'],
    ['/system/user-groups', '用户组管理'],
    ['/system/roles', '角色权限'],
    ['/system/tenants', '租户管理'],
    ['/system/dictionaries/categories', '数据字典类型管理'],
    ['/system/dictionaries', '数据字典管理'],
    ['/tasks', '任务中心'],
    ['/inbox', '消息中心'],
    ['/account', '个人中心'],
    ['/', '工作台'],
];

function resolvePageTitle(pathname: string): string {
    if (pathname.startsWith('/system/modules/') && pathname.endsWith('/standard-menus')) {
        return '标准功能菜单';
    }
    const match = PAGE_TITLES.find(
        ([path]) => pathname === path || pathname.startsWith(`${path}/`),
    );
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
                <span className="inline-flex w-4 justify-center text-[15px] leading-none [&>img]:size-5 [&>img]:shrink-0">
                    <MenuIcon
                        value={node.icon}
                        fallback="•"
                        className="data-[menu-icon=svg]:brightness-0 data-[menu-icon=svg]:invert"
                    />
                </span>
            ),
            label: children ? node.name : menuLabel(node),
            children,
        };
    });
}

export default function BasicLayout() {
    const [desktopCollapsed, setDesktopCollapsed] = useState(readSidebarCollapsed);
    const [compact, setCompact] = useState(false);
    const [mobileExpanded, setMobileExpanded] = useState(false);
    const collapsed = compact ? !mobileExpanded : desktopCollapsed;
    const [user, setUser] = useState<AuthenticatedUser | null>(null);
    const [openKeys, setOpenKeys] = useState<string[]>([]);
    const [organizations, setOrganizations] = useState<EntityReference[]>([]);
    const [organizationId, setOrganizationId] = useState(readOrganizationView);
    const [tenant, setTenant] = useState<Tenant | null>(null);
    const location = useLocation();
    const navigate = useNavigate();
    const workspaceRef = useRef<HTMLElement>(null);

    useEffect(() => {
        if (workspaceRef.current) {
            workspaceRef.current.scrollTop = 0;
            workspaceRef.current.scrollLeft = 0;
        }
    }, [location.pathname]);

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
                    const fallback = isAdmin
                        ? 'platform'
                        : profile.defaultOrganization?.id || 'all';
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

    useEffect(() => {
        if (!user?.id || isAdmin) {
            setTenant(null);
            return;
        }
        let cancelled = false;
        tenantApi
            .current()
            .then((result) => {
                if (!cancelled) {
                    setTenant(result);
                }
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [user?.id, isAdmin]);

    const menuItems = useMemo<MenuProps['items']>(() => toMenuItems(navMenus), [navMenus]);

    const selectedKeys = useMemo(() => {
        const match = flattenMenuTree(navMenus)
            .filter((node) => Boolean(node.path))
            .sort((left, right) => (right.path?.length ?? 0) - (left.path?.length ?? 0))
            .find(
                (node) =>
                    location.pathname === node.path ||
                    location.pathname.startsWith(`${node.path}/`),
            );
        return match ? [match.id] : [];
    }, [location.pathname, navMenus]);

    useEffect(() => {
        if (collapsed) {
            return;
        }
        const all = flattenMenuTree(navMenus);
        const byId = new Map(all.map((node) => [node.id, node]));
        const match = all
            .filter((node) => Boolean(node.path))
            .sort((left, right) => (right.path?.length ?? 0) - (left.path?.length ?? 0))
            .find(
                (node) =>
                    location.pathname === node.path ||
                    location.pathname.startsWith(`${node.path}/`),
            );
        if (!match) {
            return;
        }
        const ancestors: string[] = [];
        const seen = new Set<string>();
        let cursor: MenuNode | undefined = match.parentId ? byId.get(match.parentId) : undefined;
        while (cursor && !seen.has(cursor.id)) {
            seen.add(cursor.id);
            ancestors.unshift(cursor.id);
            cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
        }
        if (ancestors.length > 0) {
            setOpenKeys((current) => Array.from(new Set([...current, ...ancestors])));
        }
    }, [navMenus, collapsed, location.pathname]);

    const breadcrumbItems = useMemo<NonNullable<BreadcrumbProps['items']>>(() => {
        const pathname = location.pathname;
        const items: NonNullable<BreadcrumbProps['items']> = [
            { title: <Link to="/">工作台</Link> },
        ];
        if (pathname === '/' || pathname === '') {
            return [];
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
                    title: isLast || !node.path ? node.name : <Link to={node.path}>{node.name}</Link>,
                });
            });
            return items;
        }
        items.push({ title: resolvePageTitle(pathname) });
        return items;
    }, [location.pathname, navMenus]);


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

    /** Toggle navigation for the current viewport without affecting the other viewport's preference. */
    function toggleCollapsed() {
        if (compact) {
            setMobileExpanded((current) => !current);
            return;
        }
        setDesktopCollapsed((current) => {
            const next = !current;
            try {
                localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
            } catch {
                // Keep the preference for this session when storage is unavailable.
            }
            return next;
        });
    }

    function handleOrganizationChange(value: string) {
        setOrganizationId(value);
        try {
            localStorage.setItem(ORGANIZATION_VIEW_KEY, value);
        } catch {
            // Keep the preference for this session when storage is unavailable.
        }
    }

    function handleUserMenuClick({ key }: { key: string }) {
        if (key === 'logout') {
            void logout();
            return;
        }
        navigate(`/account?tab=${key}`);
    }

    const unread = useBadgeCount(user?.id, INBOX_CHANGED, inboxApi.count);
    const pending = useBadgeCount(user?.tenantId ? user.id : undefined, TASKS_CHANGED, tasksApi.count);

    const userInitial = (user?.name || user?.username || 'U').slice(0, 1).toUpperCase();

    return (
        <Layout
            className={`orbit-shell h-dvh overflow-hidden${compact && mobileExpanded ? ' orbit-shell-nav-open' : ''}`}
            onKeyDown={(event) => {
                if (event.key === 'Escape' && compact && mobileExpanded && !event.defaultPrevented) {
                    setMobileExpanded(false);
                }
            }}
        >
            <Layout.Sider
                theme="dark"
                id="orbit-sidebar"
                className="orbit-sidebar"
                breakpoint="lg"
                onBreakpoint={(broken) => {
                    setCompact(broken);
                    setMobileExpanded(false);
                }}
                width={240}
                collapsedWidth={64}
                collapsed={collapsed}
                trigger={null}
                style={{ background: '#0f172a' }}
            >
                <div className="flex h-full flex-col bg-slate-900">
                    <div className="orbit-sidebar-brand">
                        {!collapsed && (
                            <>
                                <OrbitWordmark theme="dark" className="orbit-sidebar-logo" />
                                {isAdmin ? (
                                    <Tag color="gold" style={{ marginInlineEnd: 0 }}>
                                        后台
                                    </Tag>
                                ) : (
                                    (tenant?.shortName || tenant?.name) && (
                                        <Tag
                                            color="blue"
                                            title={tenant.name}
                                            style={{
                                                marginInlineEnd: 0,
                                                maxWidth: 72,
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis',
                                            }}
                                        >
                                            {tenant.shortName || tenant.name}
                                        </Tag>
                                    )
                                )}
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
                            inlineIndent={14}
                            onOpenChange={(keys) => setOpenKeys(keys)}
                            onClick={() => setMobileExpanded(false)}
                            style={{
                                background: 'transparent',
                                borderInlineEnd: 'none',
                                fontSize: 13,
                            }}
                        />
                    </div>

                    {!collapsed && (
                        <div className="shrink-0 border-t border-slate-800 px-4 py-3 text-center text-[11px] text-slate-500">
                            Orbit 智慧运营管理平台
                        </div>
                    )}
                </div>
            </Layout.Sider>

            {compact && mobileExpanded && (
                <button
                    type="button"
                    className="orbit-sidebar-scrim"
                    aria-label="关闭导航"
                    onClick={() => setMobileExpanded(false)}
                />
            )}

            <Layout className="min-w-0">
                <Layout.Header className="orbit-header">
                    <div className="flex min-w-0 items-center gap-2">
                        <button
                            type="button"
                            className="orbit-header-control shrink-0 justify-center px-3"
                            onClick={toggleCollapsed}
                            aria-controls="orbit-sidebar"
                            aria-expanded={!collapsed}
                            aria-label={collapsed ? '展开侧边栏' : '收起侧边栏'}
                            title={collapsed ? '展开侧边栏' : '收起侧边栏'}
                        >
                            {collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                        </button>
                        <Select
                            aria-label="组织视角"
                            className="orbit-header-organization"
                            prefix={<BankOutlined />}
                            value={selectedOrganization}
                            options={organizationOptions}
                            onChange={handleOrganizationChange}
                            popupMatchSelectWidth={false}
                        />
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                        {user?.tenantId && <Link to="/tasks" title="任务中心" aria-label={pending ? `任务中心，${pending} 项待办` : '任务中心'}
                            className="orbit-header-control gap-2 px-3">
                            <Badge count={pending} size="small" offset={[3, -1]}>
                                <CheckSquareOutlined style={{ fontSize: 18 }} />
                            </Badge>
                            <span className="hidden md:inline">任务中心</span>
                        </Link>}
                        <Link to="/inbox" title="消息中心" aria-label={unread ? `消息中心，${unread} 条未读` : '消息中心'}
                            className="orbit-header-control gap-2 px-3">
                            <Badge count={unread} size="small" offset={[3, -1]}>
                                <BellOutlined style={{ fontSize: 18 }} />
                            </Badge>
                            <span className="hidden md:inline">消息中心</span>
                        </Link>
                        <Dropdown
                            trigger={['click']}
                            placement="bottomRight"
                            menu={{ items: userMenuItems, onClick: handleUserMenuClick }}
                        >
                            <button
                                type="button"
                                aria-label={`用户菜单 · ${user?.name || user?.username || '当前用户'}`}
                                aria-haspopup="menu"
                                className="orbit-header-control gap-2 px-2"
                            >
                                <Avatar
                                    size={24}
                                    src={user?.avatar || undefined}
                                    style={{
                                        background:
                                            'linear-gradient(135deg, #4dabf7 0%, #1864ab 100%)',
                                        color: '#ffffff',
                                        fontWeight: 600,
                                    }}
                                >
                                    {userInitial}
                                </Avatar>
                                <span className="hidden max-w-32 truncate text-[13px] text-[#333] sm:block">
                                    {user?.name || user?.username || '当前用户'}
                                </span>
                                <DownOutlined style={{ fontSize: 9, color: '#999' }} />
                            </button>
                        </Dropdown>
                    </div>
                </Layout.Header>

                {breadcrumbItems.length > 0 && (
                    <Breadcrumb className="orbit-breadcrumb" items={breadcrumbItems} />
                )}

                <Layout.Content ref={workspaceRef} className="orbit-workspace">
                    <div className="orbit-workspace-inner">
                        <Outlet />
                    </div>
                </Layout.Content>
            </Layout>
        </Layout>
    );
}

/** Returns the user's badge count, refreshed on focus and the supplied change event. */
function useBadgeCount(userId: string | undefined, event: string, load: () => Promise<number>) {
    const [count, setCount] = useState(0);
    useEffect(() => {
        if (!userId) return;
        let version = 0;
        /** Refreshes the header badge without allowing older responses to overwrite it. */
        function refreshCount() {
            const request = ++version;
            void load().then((count) => {
                if (request === version) setCount(count);
            }).catch(() => {
                if (request === version) setCount(0);
            });
        }
        refreshCount();
        window.addEventListener(event, refreshCount);
        window.addEventListener('focus', refreshCount);
        return () => {
            version++;
            window.removeEventListener(event, refreshCount);
            window.removeEventListener('focus', refreshCount);
        };
    }, [userId, event, load]);

    return count;
}
