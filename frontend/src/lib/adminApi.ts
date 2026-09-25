import { createApiClient, BASE_URL } from './api';

export const ADMIN_API_BASE = `${BASE_URL}/admin`;
export const BASE_API_URL = ADMIN_API_BASE;

export const adminApi = createApiClient(ADMIN_API_BASE, 'admin_access_token', '/admin/login');
export default adminApi;
