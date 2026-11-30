export interface Role {
  id: string;
  tenantId: string | null;
  code: string;
  name: string;
  description: string | null;
  status: string | null;
  showOrder: number | null;
  menuIds: string[];
}
