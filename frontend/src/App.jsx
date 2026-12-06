import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import enUS from 'antd/locale/en_US';
import viVN from 'antd/locale/vi_VN';
import AppLayout from './app/AppLayout';
import { shipmentRoutesFor } from './app/menu';
import { AuthProvider, useAuth } from './auth/AuthContext';
import RequireAuth from './auth/RequireAuth';
import { useLanguage } from './i18n/LanguageContext';
import InventoryPage from './pages/InventoryPage';
import LoginPage from './pages/LoginPage';
import RequestsPage from './pages/RequestsPage';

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
        <Route path = "/inventory" element = { <InventoryPage /> } />
        <Route path = "/requests" element = { <RequestsPage userRole = { user?.role } username = { user?.username } /> } />
        { allowedShipmentRoutes.map( ( route ) => (
          <Route key = { route.path } path = { route.path } element = { route.element } />
        ) ) }
        <Route path = "*" element = { <Navigate to = "/inventory" replace /> } />
      </Route>
    </Routes>
  );
}

// Root: Ant Design locale and theme, router, auth
export default function App() {

  const { language } = useLanguage();

  return (
    <ConfigProvider
      locale = { language === 'en' ? enUS : viVN }
      theme = { { token: { colorPrimary: '#2563eb', fontFamily: "'Plus Jakarta Sans', system-ui, -apple-system, sans-serif" } } }
    >
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </ConfigProvider>
  );
}
