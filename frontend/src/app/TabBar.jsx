import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Avatar, Button, Drawer } from 'antd';
import { EllipsisOutlined, LogoutOutlined } from '@ant-design/icons';
import { t } from '../i18n/strings';

// The role's three main sections; everything else goes under More
const TAB_PATHS = {
  MANAGER: [ '/inventory', '/requests', '/shipment/vehicles' ],
  AUTHORIZED_STAFF: [ '/inventory', '/requests', '/shipment/vehicles' ],
  STAFF: [ '/inventory', '/inventory/flags', '/requests' ]
};

// One rail entry as a tab or a More row: icon, label, waiting-work count
function Entry( { item, count, isHot, isActive, className, onOpen } ) {

  const Icon = item.icon;
  return (
    <button
      type = "button"
      className = { `${ className }${ isActive ? ' is-active' : '' }` }
      aria-current = { isActive ? 'page' : undefined }
      onClick = { () => onOpen( item.path ) }
    >
      <span className = "tab-icon">
        <Icon />
        { count > 0 && <span className = { `tab-count${ isHot ? ' is-hot' : '' }` }>{ count }</span> }
      </span>
      <span className = "tab-label">{ item.label }</span>
    </button>
  );
}

// Below 768px the rail becomes a bottom tab bar (docs/wireframes, frame 11).
// - menu: menuFor( role ); currentPath: the rail entry in view; badges / hotBadges: counts and which ones ask this role to act
// - user: { displayName, subline, initials }; onLogout
export default function TabBar( { role, menu, currentPath, badges, hotBadges, user, onLogout } ) {

  const navigate = useNavigate();
  const [ moreOpen, setMoreOpen ] = useState( false );

  const items = menu.flatMap( ( group ) => group.items );
  const tabPaths = TAB_PATHS[ role ] || items.slice( 0, 3 ).map( ( item ) => item.path );
  const tabs = tabPaths.map( ( path ) => items.find( ( item ) => item.path === path ) ).filter( Boolean );
  const more = items.filter( ( item ) => !tabPaths.includes( item.path ) );

  const countOf = ( item ) => ( item.badge ? badges[ item.badge ] || 0 : 0 );
  const isHot = ( item ) => hotBadges.includes( item.badge );

  // More carries a dot when something under it is waiting, red when it asks this role to act
  const moreWaiting = more.filter( ( item ) => countOf( item ) > 0 );
  const moreDot = moreWaiting.some( isHot ) ? 'is-hot' : moreWaiting.length > 0 ? 'is-on' : '';
  const moreActive = more.some( ( item ) => item.path === currentPath );

  const open = ( path ) => {
    setMoreOpen( false );
    navigate( path );
  };

  return (
    <>
      <nav className = "tab-bar" aria-label = { t( 'nav.main' ) }>
        { tabs.map( ( item ) => (
          <Entry
            key = { item.path }
            item = { item }
            count = { countOf( item ) }
            isHot = { isHot( item ) }
            isActive = { item.path === currentPath }
            className = "tab"
            onOpen = { open }
          />
        ) ) }
        <button
          type = "button"
          className = { `tab${ moreActive ? ' is-active' : '' }` }
          aria-haspopup = "dialog"
          aria-expanded = { moreOpen }
          onClick = { () => setMoreOpen( true ) }
        >
          <span className = "tab-icon">
            <EllipsisOutlined />
            { moreDot && <span className = { `tab-dot ${ moreDot }` } /> }
          </span>
          <span className = "tab-label">{ t( 'nav.more' ) }</span>
        </button>
      </nav>

      <Drawer
        open = { moreOpen }
        onClose = { () => setMoreOpen( false ) }
        placement = "bottom"
        height = "auto"
        title = { t( 'nav.more' ) }
        className = "more-sheet"
      >
        <div className = "more-list">
          { more.map( ( item ) => (
            <Entry
              key = { item.path }
              item = { item }
              count = { countOf( item ) }
              isHot = { isHot( item ) }
              isActive = { item.path === currentPath }
              className = "more-row"
              onOpen = { open }
            />
          ) ) }
        </div>
        <div className = "more-user">
          <Avatar size = { 28 } className = "rail-avatar">{ user.initials }</Avatar>
          <div className = "rail-user">
            <div className = "rail-user-name">{ user.displayName }</div>
            <div className = "rail-user-role">{ user.subline }</div>
          </div>
          <Button icon = { <LogoutOutlined /> } onClick = { onLogout }>{ t( 'nav.logout' ) }</Button>
        </div>
      </Drawer>
    </>
  );
}
