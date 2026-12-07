import { useMemo } from 'react';
import { Card, Col, Row, Statistic, Tag, Typography } from 'antd';
import { useMenuStore } from '@/stores/menu';
import type { MenuNode } from '@/types/menu';

const { Text } = Typography;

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
        <div className="orbit-page space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Text type="secondary">欢迎使用 Orbit 智慧运营管理平台。</Text>
                <Text type="secondary" style={{ fontSize: 12 }}>
                    {new Date().toLocaleDateString('zh-CN', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        weekday: 'long',
                    })}
                </Text>
            </div>

            <Row gutter={[16, 16]}>
                {stats.map((stat) => (
                    <Col key={stat.label} xs={24} sm={12} xl={6}>
                        <Card styles={{ body: { padding: 20 } }}>
                            <Statistic
                                title={stat.label}
                                value={stat.value}
                                valueStyle={{ fontSize: 22, fontWeight: 600, color: '#0f172a' }}
                            />
                            <Text type="secondary" style={{ fontSize: 12 }}>
                                {stat.hint}
                            </Text>
                        </Card>
                    </Col>
                ))}
            </Row>

            <Row gutter={[16, 16]}>
                <Col xs={24} lg={16}>
                    <Card
                        title={
                            <span className="inline-flex items-center gap-2">
                                {isAdmin ? '后台管理系统' : '业务系统'}
                                {isAdmin && (
                                    <Tag color="gold" style={{ marginInlineEnd: 0 }}>
                                        后台
                                    </Tag>
                                )}
                            </span>
                        }
                    >
                        <p className="text-sm leading-relaxed text-slate-500">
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
                    </Card>
                </Col>
                <Col xs={24} lg={8}>
                    <Card title="使用提示">
                        <ul className="space-y-2 text-sm text-slate-500">
                            <li>通过左侧菜单进入各业务模块。</li>
                            <li>右上角可管理个人信息与登录密码。</li>
                            <li>如遇权限问题请联系系统管理员。</li>
                        </ul>
                    </Card>
                </Col>
            </Row>
        </div>
    );
}
