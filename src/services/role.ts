import { iamClient } from '@/services/request';
import type { PageResult } from '@/types/common';
import type { Role } from '@/types/role';

export interface RoleQueryParams {
  keywords?: string;
  enableStatus?: number;
  tenantId?: string;
  pageNumber?: number;
  pageSize?: number;
}

export const roleApi = {
  pagination: (params: RoleQueryParams = {}) =>
    iamClient.get<PageResult<Role>>('/api/roles', {
      pageNumber: 1,
      pageSize: 100,
      ...params,
    }),
};
