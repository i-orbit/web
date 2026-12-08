export interface Module {
    id: string;
    code: string;
    name: string;
    description: string | null;
    systemBasic: number;
    status: number;
    showOrder: number;
    createdAt: string;
}

export interface ModulePayload {
    id?: string;
    code: string;
    name: string;
    description?: string;
    systemBasic: number;
    status: number;
    showOrder: number;
}

export interface ModuleQuery {
    keywords?: string;
    status?: number;
}
