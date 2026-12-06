import React, { useEffect, useState } from 'react';
import { Select } from 'antd';
import { inventoryApi } from '../api/inventoryApi';
import { t } from '../i18n/strings';
import PageHead from '../components/PageHead';
import ResponsiveTable, { Meta, MobileRow } from '../components/ResponsiveTable';
import StatusDot from '../components/StatusDot';
import { formatNumber } from '../utils/format';
import { formatIdRange, groupRows } from '../utils/grouping';
import { GroupItems, GroupTitle, Reference, When, useItemFilter } from './inventoryParts';

// Inventory › Flags (docs/wireframes, frame 3): same table and item list as Movements
export default function FlagsPage() {

  const [ flagRows, setFlagRows ] = useState( [] );
  const [ isLoading, setIsLoading ] = useState( true );
  const [ flagType, setFlagType ] = useState( 'ALL' );

  useEffect( () => {
    const load = async () => {
      try {
        setFlagRows( await inventoryApi.getFlags() );
      } catch ( error ) {
        console.error( 'Failed to load flags:', error );
      } finally {
        setIsLoading( false );
      }
    };
    load();
    const timer = setInterval( load, 5000 );
    return () => clearInterval( timer );
  }, [] );

  const { itemId, chip } = useItemFilter( flagRows );

  const groups = groupRows( flagRows, [ 'flag', 'request_id' ] )
    .filter( ( group ) => !itemId || group.lines.some( ( row ) => row.item_id === itemId ) );
  const flagTypes = [ ...new Set( groups.map( ( group ) => group.flag ) ) ];
  const shownGroups = groups.filter( ( group ) => flagType === 'ALL' || group.flag === flagType );

  const columns = [
    { key: 'id', title: t( 'col.id' ), render: ( _, group ) => <span className = "is-muted num nowrap">{ formatIdRange( group.ids ) }</span> },
    { key: 'items', title: t( 'col.item' ), render: ( _, group ) => <GroupItems group = { group } title = { t( 'flags.itemListTitle' ) } /> },
    { key: 'flag', title: t( 'col.flag' ), render: ( _, group ) => <StatusDot tone = "warn">{ t( 'type.' + group.flag ) }</StatusDot> },
    { key: 'boxes', title: t( 'col.boxes' ), align: 'right', render: ( _, group ) => <span className = "num is-strong">{ formatNumber( group.boxes ) }</span> },
    { key: 'from', title: t( 'col.from' ), render: ( _, group ) => <Reference type = "REQUEST" id = { group.request_id } /> },
    { key: 'when', title: t( 'col.when' ), render: ( _, group ) => <When value = { group.created_at } /> }
  ];

  // Narrow screens: item and boxes on top, flag, source and time below
  const mobileRow = ( group ) => (
    <MobileRow
      title = { <GroupTitle group = { group } title = { t( 'flags.itemListTitle' ) } /> }
      value = { <span className = "num is-strong">{ formatNumber( group.boxes ) }</span> }
      sub = { (
        <Meta>
          <StatusDot tone = "warn">{ t( 'type.' + group.flag ) }</StatusDot>
          <Reference type = "REQUEST" id = { group.request_id } />
          <When value = { group.created_at } />
        </Meta>
      ) }
    />
  );

  return (
    <div className = "page">
      <PageHead
        title = { t( 'nav.flags' ) }
        meta = { !isLoading && t( 'flags.meta', { count: groups.length } ) }
        actions = { ( flagTypes.length > 1 || flagType !== 'ALL' ) && (
          <Select
            className = "period-select"
            value = { flagType }
            onChange = { setFlagType }
            options = { [
              { value: 'ALL', label: t( 'flags.allTypes' ) },
              ...flagTypes.map( ( name ) => ( { value: name, label: t( 'type.' + name ) } ) )
            ] }
            aria-label = { t( 'col.flag' ) }
          />
        ) }
      >
        { chip }
      </PageHead>

      <ResponsiveTable
        mobileRow = { mobileRow }
        className = "dense-table"
        size = "small"
        rowKey = "key"
        columns = { columns }
        dataSource = { shownGroups }
        loading = { isLoading && flagRows.length === 0 }
        pagination = { false }
        scroll = {{ x: 'max-content' }}
        locale = {{ emptyText: t( 'flags.empty' ) }}
      />
    </div>
  );
}
