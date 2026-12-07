export interface Module {
    id: string;
    code: string;
    name: string;
    description: string | null;
    status: number;
    showOrder: number;
    createdAt: string;
}

export interface ModulePayload {
    id?: string;
    code: string;
    name: string;
    description?: string;
    status: number;
    showOrder: number;
}

export interface ModuleQuery {
    keywords?: string;
    status?: number;
}
