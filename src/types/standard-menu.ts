import type { MenuTarget } from '@/types/menu';

export interface StandardMenuVO {
    id: string;
    moduleCode: string;
    parentId: string | null;
    code: string;
    name: string;
    path: string | null;
    target?: MenuTarget | null;
    component: string | null;
    icon: string | null;
    visible: number;
    status: number;
    showOrder: number;
}

export interface StandardMenuNode extends StandardMenuVO {
    children: StandardMenuNode[];
}

export interface StandardMenuPayload {
    id?: string;
    moduleCode: string;
    parentId?: string | null;
    code: string;
    name: string;
    path?: string;
    target?: MenuTarget | null;
    component?: string;
    icon?: string;
    visible: number;
    status: number;
    showOrder: number;
}
