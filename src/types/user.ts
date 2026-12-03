export interface AuthenticatedUser {
  id: string;
  tenantId: string | null;
  username: string | null;
  name: string | null;
  avatar: string | null;
  phone: string | null;
  email: string | null;
  status: number | null;
}
