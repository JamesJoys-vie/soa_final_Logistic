import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import Navbar from '../components/Navbar';
import apiClient from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { ShipmentProvider } from '../features/shipment';
import { menuFor } from './menu';

// Khung chung sau khi đăng nhập: thanh điều hướng theo vai trò + trang đang mở.
// ShipmentProvider cấp cho các trang của Bính client dùng chung (baseURL '/api', tự gắn JWT) và { id, role }.
export default function AppLayout() {

  const { user, logout } = useAuth();
  const { t } = useLanguage();

  // Đổi tiêu đề tab trình duyệt theo ngôn ngữ
  useEffect( () => {
    document.title = `${ t( 'brand.name' ) } - ${ t( 'brand.sub' ) }`;
  } );

  return (
    <div className = "app-wrapper">
      <Navbar menu = { menuFor( user.role, t ) } user = { user } onLogout = { logout } />
      <main className = "main-container">
        <ShipmentProvider http = { apiClient } user = { user }>
          <Outlet />
        </ShipmentProvider>
      </main>
    </div>
  );
}
