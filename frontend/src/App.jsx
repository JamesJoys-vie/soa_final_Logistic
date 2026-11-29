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

// Các route sau khi đăng nhập. Route Shipment lọc theo vai trò trong token:
// vai trò không được vào thì route không tồn tại và quay về trang Tồn kho (Gateway cũng chặn ở phía server)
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

// Component gốc: Ant Design theo ngôn ngữ đang chọn và màu chủ đạo của giao diện, router, đăng nhập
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
