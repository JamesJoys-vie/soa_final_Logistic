import React from 'react';
import { NavLink } from 'react-router-dom';
import Logo from './Logo';
import { useLanguage } from '../i18n/LanguageContext';

// Thanh điều hướng: logo, các trang theo vai trò, đổi ngôn ngữ, người đang đăng nhập và nút đăng xuất
// - menu: [ { path, label } ] đã lọc theo vai trò trong token (xem app/menu.js)
// - user: { username, fullName, role } lấy từ phản hồi đăng nhập, người dùng không tự chọn vai trò được
export default function Navbar({ menu, user, onLogout }) {

  const { language, setLanguage, t } = useLanguage();

  return (
    <header className = "warehouse-navbar">

      {/* Logo và tên hệ thống */}
      <div className = "navbar-brand-box">
        <Logo size = { 44 } />
        <div>
          <div className = "navbar-brand-name">{ t( 'brand.name' ) }</div>
          <div className = "navbar-brand-desc">{ t( 'brand.sub' ) }</div>
        </div>
      </div>

      {/* Các trang chức năng theo vai trò */}
      <nav className = "navbar-menu-tabs">
        { menu.map( ( item ) => (
          <NavLink
            key = { item.path }
            to = { item.path }
            className = { ( { isActive } ) => `nav-tab-button ${ isActive ? 'is-active' : '' }` }
          >
            { item.label }
          </NavLink>
        ) ) }
      </nav>

      {/* Đổi ngôn ngữ, người đang đăng nhập và đăng xuất */}
      <div className = "navbar-user-panel">
        <div className = "language-switch">
          <button
            className = { language === 'vi' ? 'is-active' : '' }
            onClick = { () => setLanguage( 'vi' ) }
          >
            VI
          </button>
          <button
            className = { language === 'en' ? 'is-active' : '' }
            onClick = { () => setLanguage( 'en' ) }
          >
            EN
          </button>
        </div>

        <div className = "navbar-user-info" title = { user.username }>
          <div className = "navbar-username">{ user.fullName || user.username }</div>
          <div className = "navbar-user-role">{ t( 'role.' + user.role ) }</div>
        </div>

        <button className = "navbar-logout-button" onClick = { onLogout }>
          { t( 'nav.logout' ) }
        </button>
      </div>
    </header>
  );
}
