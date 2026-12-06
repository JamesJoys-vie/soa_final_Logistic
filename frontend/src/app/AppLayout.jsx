import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Button, Layout, Menu, Tooltip } from 'antd';
import { LeftOutlined, LogoutOutlined, MenuFoldOutlined, MenuUnfoldOutlined } from '@ant-design/icons';
import Logo from '../components/Logo';
import apiClient from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n/strings';
import { ShipmentProvider } from '../features/shipment';
import LiveIndicator from './LiveIndicator';
import TabBar from './TabBar';
import { findPage, menuFor } from './menu';
import { useNavBadges } from './useNavBadges';
import { useNarrowScreen } from './useNarrowScreen';

const { Sider, Header, Content } = Layout;
const COLLAPSED_KEY = 'rail_collapsed';

// Badges that ask this role to act are red; the rest are neutral counts
const HOT_BADGES = { MANAGER: [ 'requests', 'approvals' ], AUTHORIZED_STAFF: [], STAFF: [] };

// "Warehouse Manager" -> "WM"
const initialsOf = ( name ) => name.split( /\s+/ ).filter( Boolean ).slice( 0, 2 ).map( ( word ) => word[ 0 ].toUpperCase() ).join( '' );

// Signed-in shell: left rail (role-based pages, badges, user), topbar (breadcrumb, live status) and the page.
// At 768px or less (docs/wireframes, frame 11) the rail becomes a bottom tab bar and the topbar shows the page title.
// ShipmentProvider gives the Shipment pages the shared client (baseURL '/api', JWT attached) and { id, role }.
export default function AppLayout() {

  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const badges = useNavBadges( user.role );

  // Phones and half-width windows: tab bar instead of the rail
  const isNarrow = useNarrowScreen();

  // Collapsed by the user (remembered) or forced below 992px
  const [ userCollapsed, setUserCollapsed ] = useState( () => localStorage.getItem( COLLAPSED_KEY ) === '1' );
  const [ isMidWidth, setIsMidWidth ] = useState( false );
  const collapsed = userCollapsed || isMidWidth;

  const toggleRail = () => {
    localStorage.setItem( COLLAPSED_KEY, userCollapsed ? '0' : '1' );
    setUserCollapsed( !userCollapsed );
  };

  const menu = menuFor( user.role );
  const current = findPage( menu, pathname );
  // A record under the page, e.g. /requests/6 -> "6"
  const detailId = current && pathname.startsWith( current.item.path + '/' ) ? pathname.slice( current.item.path.length + 1 ) : null;
  const displayName = user.fullName || user.username;
  const roleLabel = t( 'role.' + user.role );
  // Second line under the name: the role, or the username when the name already says the role
  const userSubline = roleLabel === displayName ? user.username : roleLabel;

  // Browser tab title follows the page
  useEffect( () => {
    document.title = current ? `${ current.item.label } · ${ t( 'brand.name' ) }` : t( 'brand.name' );
  }, [ current?.item.label ] );

  // Narrow topbar on a record's own screen: "Request #6"
  const detailTitle = current?.item.path === '/requests' ? t( 'detail.label', { id: detailId } ) : `${ current?.item.label } · #${ detailId }`;

  if ( isNarrow ) {
    return (
      <Layout className = "app-shell is-narrow">
        <Header className = "app-topbar">
          { detailId ? (
            <Button
              type = "text"
              size = "small"
              icon = { <LeftOutlined /> }
              onClick = { () => navigate( current.item.path ) }
              aria-label = { t( 'nav.back' ) }
            />
          ) : <Logo size = { 22 } /> }
          <h1 className = "topbar-title">
            { detailId ? detailTitle : current?.item.label ?? t( 'brand.name' ) }
          </h1>
          <span className = "topbar-spacer" />
          <LiveIndicator />
        </Header>

        <Content className = "main-container">
          <ShipmentProvider http = { apiClient } user = { user }>
            <Outlet />
          </ShipmentProvider>
        </Content>

        <TabBar
          role = { user.role }
          menu = { menu }
          currentPath = { current?.item.path }
          badges = { badges }
          hotBadges = { HOT_BADGES[ user.role ] || [] }
          user = {{ displayName, subline: userSubline, initials: initialsOf( displayName ) }}
          onLogout = { logout }
        />
      </Layout>
    );
  }

  const menuItems = menu.map( ( group ) => ( {
    type: 'group',
    key: group.key,
    label: collapsed ? null : group.label,
    children: group.items.map( ( item ) => {
      const count = item.badge ? badges[ item.badge ] : 0;
      const isHot = HOT_BADGES[ user.role ]?.includes( item.badge );
      const Icon = item.icon;
      return {
        key: item.path,
        icon: <Icon />,
        className: count > 0 ? `has-badge${ isHot ? ' is-hot' : '' }` : undefined,
        title: count > 0 ? `${ item.label } · ${ t( `badge.${ item.badge }`, { count } ) }` : item.label,
        label: (
          <span className = "rail-label">
            <span className = "rail-label-text">{ item.label }</span>
            { count > 0 && (
              <span className = { `rail-count${ isHot ? ' is-hot' : '' }` } aria-label = { t( `badge.${ item.badge }`, { count } ) }>
                { count }
              </span>
            ) }
          </span>
        )
      };
    } )
  } ) );

  return (
    <Layout className = "app-shell" hasSider>
      <Sider
        className = "app-rail"
        width = { 208 }
        collapsedWidth = { 56 }
        collapsed = { collapsed }
        trigger = { null }
        breakpoint = "lg"
        onBreakpoint = { setIsMidWidth }
      >
        <div className = "rail-inner">
          <div className = "rail-brand">
            <Logo size = { 26 } />
            { !collapsed && (
              <div className = "rail-brand-text">
                <div className = "rail-brand-name">{ t( 'brand.name' ) }</div>
                <div className = "rail-brand-sub">{ t( 'brand.sub' ) }</div>
              </div>
            ) }
          </div>

          <Menu
            className = "rail-menu"
            mode = "inline"
            inlineIndent = { 12 }
            selectedKeys = { current ? [ current.item.path ] : [] }
            items = { menuItems }
            onClick = { ( { key } ) => navigate( key ) }
          />

          <div className = "rail-foot">
            <Tooltip title = { collapsed ? `${ displayName } · ${ userSubline }` : null } placement = "right">
              <Avatar size = { 28 } className = "rail-avatar">{ initialsOf( displayName ) }</Avatar>
            </Tooltip>
            { !collapsed && (
              <div className = "rail-user" title = { user.username }>
                <div className = "rail-user-name">{ displayName }</div>
                <div className = "rail-user-role">{ userSubline }</div>
              </div>
            ) }
            <Tooltip title = { t( 'nav.logout' ) } placement = "right">
              <Button type = "text" size = "small" icon = { <LogoutOutlined /> } onClick = { logout } aria-label = { t( 'nav.logout' ) } />
            </Tooltip>
          </div>
        </div>
      </Sider>

      <Layout>
        <Header className = "app-topbar">
          { !isMidWidth && (
            <Tooltip title = { collapsed ? t( 'nav.expand' ) : t( 'nav.collapse' ) } placement = "bottomLeft">
              <Button
                type = "text"
                size = "small"
                icon = { collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined /> }
                onClick = { toggleRail }
                aria-label = { collapsed ? t( 'nav.expand' ) : t( 'nav.collapse' ) }
              />
            </Tooltip>
          ) }
          { current && (
            <nav className = "topbar-crumbs" aria-label = "Breadcrumb">
              <span>{ current.group.label }</span>
              <span className = "topbar-crumbs-sep">/</span>
              <b>{ current.item.label }</b>
              { detailId && (
                <>
                  <span className = "topbar-crumbs-sep">/</span>
                  <span>#{ detailId }</span>
                </>
              ) }
            </nav>
          ) }
          <span className = "topbar-spacer" />
          <LiveIndicator />
        </Header>

        <Content className = "main-container">
          <ShipmentProvider http = { apiClient } user = { user }>
            <Outlet />
          </ShipmentProvider>
        </Content>
      </Layout>
    </Layout>
  );
}
