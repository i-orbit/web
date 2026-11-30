export type MenuType = 'ADMIN' | 'NORMAL';

export interface ModuleOption {
  code: string;
  name: string;
}

export interface MenuNode {
  id: string;
  tenantId: string | null;
  parentId: string | null;
  type: MenuType;
  code: string;
  name: string;
  path: string | null;
  component: string | null;
  icon: string | null;
  moduleCode: string | null;
  visible: number;
  status: number;
  showOrder: number;
  children: MenuNode[];
}

export interface MenuScope {
  scope: MenuType;
  tenantId: string | null;
  modules: ModuleOption[];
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
  component?: string;
  icon?: string;
  moduleCode?: string | null;
  visible: number;
  status: number;
  showOrder: number;
}
