import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import apiClient, { setUnauthorizedHandler } from '../api/client';
import { clearSession, getSession, saveSession } from './session';

const AuthContext = createContext( null );

// Giữ người dùng đang đăng nhập cho toàn bộ ứng dụng: { id, username, fullName, role } hoặc null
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

  // API trả 401 ở bất kỳ trang nào: client.js đã xóa phiên, ở đây chỉ cần cập nhật giao diện
  useEffect( () => {
    setUnauthorizedHandler( () => setSession( null ) );
    return () => setUnauthorizedHandler( null );
  }, [] );

  // Tự đăng xuất đúng lúc token hết hạn, kể cả khi người dùng không bấm gì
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
    throw new Error( 'Thiếu AuthProvider' );
  }
  return value;
}
