import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import apiClient, { setUnauthorizedHandler } from '../api/client';
import { clearSession, getSession, saveSession } from './session';

const AuthContext = createContext( null );

// Current user for the whole app: { id, username, fullName, role } or null
export function AuthProvider( { children } ) {

  const [ session, setSession ] = useState( () => getSession() );

  const logout = useCallback( () => {
    clearSession();
    setSession( null );
  }, [] );

  const login = useCallback( async ( username, password ) => {
    const { data } = await apiClient.post( '/auth/login', { username, password } );
    setSession( saveSession( data ) );
  }, [] );

  // Any 401: client.js already cleared the session, just update the UI
  useEffect( () => {
    setUnauthorizedHandler( () => setSession( null ) );
    return () => setUnauthorizedHandler( null );
  }, [] );

  // Sign out exactly when the token expires, even when idle
  useEffect( () => {
    if ( !session ) {
      return undefined;
    }
    const timer = setTimeout( logout, Math.max( session.expiresAt - Date.now(), 0 ) );
    return () => clearTimeout( timer );
  }, [ session, logout ] );

  const value = useMemo(
    () => ( { user: session?.user ?? null, login, logout } ),
    [ session, login, logout ]
  );

  return <AuthContext.Provider value = { value }>{ children }</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext( AuthContext );
  if ( !value ) {
    throw new Error( 'Missing AuthProvider' );
  }
  return value;
}
