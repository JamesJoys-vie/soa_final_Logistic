import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Tag } from 'antd';
import { shipmentRoutesFor } from '../app/menu';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n/strings';
import ItemListPopover from '../components/ItemListPopover';
import { formatExactTime, formatRelativeTime, parseServerTime } from '../utils/format';

// Parts shared by Movements and Flags (docs/wireframes, frames 2 and 3)

// "1 item" / "3 items"
export const itemCountLabel = ( count ) => (
  count === 1 ? t( 'movement.itemCountOne' ) : t( 'movement.itemCount', { count } )
);

// Count button with the group's item list
export function GroupItems( { group, title } ) {

  return (
    <ItemListPopover
      countLabel = { itemCountLabel( group.lines.length ) }
      title = { title }
      boxUnit = { t( 'common.boxUnit' ) }
      lines = { group.lines.map( ( row ) => ( {
        key: row.id,
        item_id: row.item_id,
        label: row.sku ? `[${ row.sku }] ${ row.item_name }` : '',
        boxes: row.boxes || 0
      } ) ) }
    />
  );
}

// One item: its name. Several: the count button with the list (narrow-screen rows)
export function GroupTitle( { group, title } ) {

  if ( group.lines.length === 1 ) {
    const row = group.lines[ 0 ];
    return <span className = "cell-ellipsis">{ row.item_name || `#${ row.item_id }` }</span>;
  }
  return <GroupItems group = { group } title = { title } />;
}

// Relative time, exact time on hover
export function When( { value } ) {

  const date = parseServerTime( value );
  return <span className = "is-muted nowrap" title = { formatExactTime( date ) }>{ formatRelativeTime( date ) }</span>;
}

// "Trip #1" / "Request #2" as a link when this role can open that page
export function Reference( { type, id } ) {

  const { user } = useAuth();
  const canOpenTrips = shipmentRoutesFor( user.role ).some( ( route ) => route.path === '/shipment/trips' );

  if ( type === 'TRIP' ) {
    const label = t( 'ref.trip', { id } );
    return canOpenTrips ? <Link to = "/shipment/trips">{ label }</Link> : <span>{ label }</span>;
  }
  if ( type === 'REQUEST' ) {
    return <Link to = { `/requests/${ id }` }>{ t( 'ref.request', { id } ) }</Link>;
  }
  return <span className = "is-muted">{ [ type, id ].filter( Boolean ).join( ' #' ) }</span>;
}

// ?item=ID filter from the Stock row menu: the id, its label, and a chip that clears it
export function useItemFilter( rows ) {

  const [ searchParams, setSearchParams ] = useSearchParams();
  const itemId = Number( searchParams.get( 'item' ) ) || null;
  const match = itemId ? rows.find( ( row ) => row.item_id === itemId ) : null;

  const clear = () => {
    const next = new URLSearchParams( searchParams );
    next.delete( 'item' );
    setSearchParams( next, { replace: true } );
  };

  const chip = itemId ? (
    <Tag className = "filter-chip" closable onClose = { clear }>
      { t( 'filter.item', { item: match?.sku || `#${ itemId }` } ) }
    </Tag>
  ) : null;

  return { itemId, chip };
}
