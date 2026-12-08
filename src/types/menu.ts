export type MenuType = 'ADMIN' | 'NORMAL' | 'CUSTOM';

export type MenuTarget = '_blank' | '_self';

export interface ModuleOption {
    systemBasic?: number | null;
    code: string;
    name: string;
}

export interface MenuVO {
    id: string;
    tenantId: string | null;
    parentId: string | null;
    type: MenuType;
    code: string;
    name: string;
    path: string | null;
    target?: MenuTarget | null;
    component: string | null;
    icon: string | null;
    moduleCode: string | null;
    visible: number;
    status: number;
    showOrder: number;
}

export interface MenuNode extends MenuVO {
    children: MenuNode[];
}

export interface MenuScope {
    scope: MenuType;
    tenantId: string | null;
    modules: ModuleOption[];
    types?: MenuType[];
}

export interface MenuQuery {
    keywords?: string;
    moduleCode?: string;
    type?: MenuType;
}

export interface MenuPayload {
    id?: string;
    parentId?: string | null;
    type?: MenuType;
    code: string;
    name: string;
    path?: string;
    target?: MenuTarget | null;
    component?: string;
    icon?: string;
    moduleCode?: string | null;
    visible: number;
    status: number;
    showOrder: number;
}
