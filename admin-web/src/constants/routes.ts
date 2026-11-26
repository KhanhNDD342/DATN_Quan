export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  DASHBOARD: '/',
  STAFF: '/staff',
  MEMBERS: '/members',
  CATALOG: '/catalog',
  POS: '/pos',
  INVENTORY: '/inventory',
  LOCKER: '/locker',
  CHECKIN: '/check-in',
};

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api';
