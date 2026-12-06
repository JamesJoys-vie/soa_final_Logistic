import axios from 'axios';
import { clearSession, getToken } from '../auth/session';
import { recordNoResponse, recordResponse } from './connectivity';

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

// Attach the token to every request
apiClient.interceptors.request.use( ( config ) => {
  const token = getToken();
  if ( token ) {
    config.headers.Authorization = `Bearer ${ token }`;
  }
  return config;
} );

// Every outcome feeds the topbar's live indicator.
// 401 (except a failed login): clear the session and go to login
apiClient.interceptors.response.use( ( response ) => {
  recordResponse( response.config.url, response.status );
  return response;
}, ( error ) => {
  if ( error.response ) {
    recordResponse( error.config?.url, error.response.status );
  } else if ( !axios.isCancel( error ) ) {
    recordNoResponse();
  }

  const isLoginCall = error.config?.url === '/auth/login';
  if ( error.response?.status === 401 && !isLoginCall ) {
    clearSession();
    onUnauthorized?.();
  }
  return Promise.reject( error );
} );

export default apiClient;
