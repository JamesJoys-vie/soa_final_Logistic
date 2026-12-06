import axios from 'axios';
import { clearSession, getToken } from '../auth/session';

// Shared Axios client for every page (Inventory, Requests, Shipment).
// All calls go through the API Gateway at '/api' (same origin), so it works with the built app and via ngrok.
const apiClient = axios.create({
  baseURL: '/api',
  // Longer than the Gateway's 10s timeout, so its 504 reaches the page instead of a browser timeout
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// AuthProvider registers this to send the user to login when the token is expired or invalid
let onUnauthorized = null;

export function setUnauthorizedHandler( handler ) {
  onUnauthorized = handler;
}

// Attach the token and current language to every request
apiClient.interceptors.request.use( ( config ) => {
  const token = getToken();
  if ( token ) {
    config.headers.Authorization = `Bearer ${ token }`;
  }
  config.headers[ 'Accept-Language' ] = localStorage.getItem( 'language' ) || 'vi';
  return config;
} );

// 401 (except a failed login): clear the session and go to login
apiClient.interceptors.response.use( ( response ) => response, ( error ) => {
  const isLoginCall = error.config?.url === '/auth/login';
  if ( error.response?.status === 401 && !isLoginCall ) {
    clearSession();
    onUnauthorized?.();
  }
  return Promise.reject( error );
} );

export default apiClient;
