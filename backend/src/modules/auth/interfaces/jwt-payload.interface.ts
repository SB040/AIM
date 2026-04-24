export interface JwtPayload {
  sub: string;           // internal user UUID
  tenant_id: string;
  okta_user_id: string;
  email: string;
  full_name: string;
  user_type: 'internal' | 'vendor' | 'customer';
  roles: string[];
  permissions: string[];
  platform: 'internal' | 'vendor' | 'customer';
  vendor_id: string | null;
  customer_id: string | null;
  iat?: number;
  exp?: number;
}

export interface RequestUser extends JwtPayload {
  userId: string;        // alias for sub
}
