import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

// Chưa đăng nhập thì chuyển sang /login, nhớ trang đang mở để quay lại sau khi đăng nhập
export default function RequireAuth( { children } ) {
  const { user } = useAuth();
  const location = useLocation();

  if ( !user ) {
    return <Navigate to = "/login" replace state = { { from: location.pathname + location.search } } />;
  }
  return children;
}
