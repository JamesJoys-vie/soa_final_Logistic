import React from 'react';
import { NavLink } from 'react-router-dom';
import Logo from './Logo';
import { useLanguage } from '../i18n/LanguageContext';

// Navbar: logo, role-based pages, language switch, current user and sign out
// - menu: [ { path, label } ] filtered by the token's role (see app/menu.js)
// - user: { username, fullName, role } from the login response
export default function Navbar({ menu, user, onLogout }) {

  const { language, setLanguage, t } = useLanguage();

  return (
    <header className = "warehouse-navbar">

      {/* Logo and app name */}
      <div className = "navbar-brand-box">
        <Logo size = { 44 } />
        <div>
          <div className = "navbar-brand-name">{ t( 'brand.name' ) }</div>
          <div className = "navbar-brand-desc">{ t( 'brand.sub' ) }</div>
        </div>
      </div>

      {/* Role-based pages */}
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

      {/* Language, current user, sign out */}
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
