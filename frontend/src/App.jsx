import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import enUS from 'antd/locale/en_US';
import AppLayout from './app/AppLayout';
import { shipmentRoutesFor } from './app/menu';
import { appTheme } from './app/theme';
import { AuthProvider, useAuth } from './auth/AuthContext';
import RequireAuth from './auth/RequireAuth';
import FlagsPage from './pages/FlagsPage';
import LoginPage from './pages/LoginPage';
import MovementsPage from './pages/MovementsPage';
import RequestsPage from './pages/RequestsPage';
import StockPage from './pages/StockPage';

// Signed-in routes. Shipment routes are filtered by the token's role; disallowed ones
// don't exist and fall back to Inventory (the Gateway also blocks them server-side)
function AppRoutes() {

  const { user } = useAuth();
  const allowedShipmentRoutes = user ? shipmentRoutesFor( user.role ) : [];

  return (
    <Routes>
      <Route path = "/login" element = { <LoginPage /> } />

      <Route element = { <RequireAuth><AppLayout /></RequireAuth> }>
        <Route index element = { <Navigate to = "/inventory" replace /> } />
        <Route path = "/inventory" element = { <StockPage /> } />
        <Route path = "/inventory/movements" element = { <MovementsPage /> } />
        <Route path = "/inventory/flags" element = { <FlagsPage /> } />
        <Route path = "/requests" element = { <RequestsPage /> } />
        <Route path = "/requests/:id" element = { <RequestsPage /> } />
        { allowedShipmentRoutes.map( ( route ) => (
          <Route key = { route.path } path = { route.path } element = { route.element } />
        ) ) }
        <Route path = "*" element = { <Navigate to = "/inventory" replace /> } />
      </Route>
    </Routes>
  );
}

// Root: Ant Design (English locale, compact theme), router, auth
export default function App() {

  return (
    <ConfigProvider locale = { enUS } theme = { appTheme }>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </ConfigProvider>
  );
}
