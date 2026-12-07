export interface EntityReference {
    id: string;
    name: string;
}

export interface UserProfile {
    organizations?: EntityReference[] | null;
    defaultOrganization?: EntityReference | null;
}

export interface AuthenticatedUser {
    id: string;
    tenantId: string | null;
    username: string | null;
    name: string | null;
    avatar: string | null;
    phone: string | null;
    email: string | null;
    status: number | null;
    roleCodes: string[];
    permissionCodes: string[];
    organizationIds: string[];
    areaIds: string[];
}
