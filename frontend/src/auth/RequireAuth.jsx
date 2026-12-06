import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';

// Not signed in: go to /login and remember the page to return to
export default function RequireAuth( { children } ) {
  const { user } = useAuth();
  const location = useLocation();

  if ( !user ) {
    return <Navigate to = "/login" replace state = { { from: location.pathname + location.search } } />;
  }
  return children;
}
