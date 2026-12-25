export interface EntityReference {
    id: string;
    name: string;
}

export interface UserProfile {
    organizations?: EntityReference[] | null;
    primaryOrganization?: EntityReference | null;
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
    tenantAdministrator?: boolean;
    roleCodes: string[];
    permissionCodes: string[];
    organizationIds: string[];
    areaIds: string[];
}

export interface ManagedUser extends UserProfile {
    managed?: boolean;
    passwordChangeRequired?: boolean;
    id: string;
    username: string;
    name: string;
    email: string | null;
    phone: string | null;
    status: number | null;
    employeeNumber?: string | null;
    avatar?: string | null;
    genderShowValue?: string | null;
    birthday?: string | null;
    remark?: string | null;
    hiredAt?: string | null;
    regularizedAt?: string | null;
    terminatedAt?: string | null;
    employmentStatusShowValue?: string | null;
    primaryPosition?: EntityReference | null;
    positions?: EntityReference[] | null;
    roles?: EntityReference[];
}

export interface SaveUser {
    id?: string;
    username: string;
    name: string;
    email?: string;
    phone?: string;
    status?: number;
    roleIds?: string[];
    encryptedPassword?: string;
}
