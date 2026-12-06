import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import apiClient from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n/strings';
import { ShipmentProvider } from '../features/shipment';
import { menuFor } from './menu';

// Signed-in shell: role-based navbar + current page.
// ShipmentProvider gives the Shipment pages the shared client (baseURL '/api', JWT attached) and { id, role }.
export default function AppLayout() {

  const { user, logout } = useAuth();

  // Browser tab title
  useEffect( () => {
    document.title = `${ t( 'brand.name' ) } - ${ t( 'brand.sub' ) }`;
  } );

  return (
    <div className = "app-wrapper">
      <Navbar menu = { menuFor( user.role ) } user = { user } onLogout = { logout } />
      <main className = "main-container">
        <ShipmentProvider http = { apiClient } user = { user }>
          <Outlet />
        </ShipmentProvider>
      </main>
    </div>
  );
}
