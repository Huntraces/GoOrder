const envApiBase = (import.meta.env.VITE_API_BASE || '').trim().replace(/\/+$/, '');
const envSocketUrl = (import.meta.env.VITE_SOCKET_URL || '').trim().replace(/\/+$/, '');

export const API_BASE = envApiBase;
export const SOCKET_URL =
  envSocketUrl || (typeof window !== 'undefined' ? window.location.origin : '');
