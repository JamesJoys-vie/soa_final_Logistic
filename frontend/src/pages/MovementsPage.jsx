import React, { useEffect, useState } from 'react';
import { Button, Segmented, Select } from 'antd';
import { inventoryApi } from '../api/inventoryApi';
import { t } from '../i18n/strings';
import PageHead from '../components/PageHead';
import ResponsiveTable, { Meta, MobileRow } from '../components/ResponsiveTable';
import StatusDot from '../components/StatusDot';
import { downloadCsv, formatSigned, parseServerTime } from '../utils/format';
import { formatIdRange, groupRows } from '../utils/grouping';
import { GroupItems, GroupTitle, Reference, When, useItemFilter } from './inventoryParts';

// Direction and colour of each movement type
const TYPE_INFO = {
  RECEIPT: { sign: 1, tone: 'ok' },
  DEPARTURE: { sign: -1, tone: 'warn' },
  DAMAGE_WRITE_OFF: { sign: -1, tone: 'bad' },
  ADJUSTMENT: { sign: 1, tone: 'idle' }
};

const PERIODS = [ 'all', 'today', 'week' ];

const signedBoxes = ( type, boxes ) => ( TYPE_INFO[ type ]?.sign ?? 1 ) * ( boxes || 0 );

// Is a server time inside the chosen period?
const inPeriod = ( text, period ) => {
  if ( period === 'all' ) return true;
  const date = parseServerTime( text );
  if ( !date ) return false;
  const start = new Date();
  start.setHours( 0, 0, 0, 0 );
  if ( period === 'week' ) start.setDate( start.getDate() - 6 );
  return date >= start;
};

// Inventory › Movements (docs/wireframes, frame 2): one row per truck trip or request
export default function MovementsPage() {

  const [ logs, setLogs ] = useState( [] );
  const [ isLoading, setIsLoading ] = useState( true );
  const [ type, setType ] = useState( 'ALL' );
  const [ period, setPeriod ] = useState( 'all' );

  useEffect( () => {
    const load = async () => {
      try {
        setLogs( await inventoryApi.getMovements() );
      } catch ( error ) {
        console.error( 'Failed to load stock movements:', error );
      } finally {
        setIsLoading( false );
      }
    };
    load();
    const timer = setInterval( load, 5000 );
    return () => clearInterval( timer );
  }, [] );

  const { itemId, chip } = useItemFilter( logs );

  // Period and item filters apply first, so the type counts describe what's in view
  const scopedGroups = groupRows( logs, [ 'type', 'ref_type', 'ref_id' ] )
    .filter( ( group ) => inPeriod( group.created_at, period ) )
    .filter( ( group ) => !itemId || group.lines.some( ( row ) => row.item_id === itemId ) );
  const shownGroups = scopedGroups.filter( ( group ) => type === 'ALL' || group.type === type );

  const countOf = ( name ) => scopedGroups.filter( ( group ) => group.type === name ).length;
  const typeOptions = [ 'ALL', 'RECEIPT', 'DEPARTURE', 'DAMAGE_WRITE_OFF', 'ADJUSTMENT' ]
    .filter( ( name ) => name !== 'ADJUSTMENT' || countOf( name ) > 0 )
    .map( ( name ) => ( {
      value: name,
      label: (
        <span>
          { name === 'ALL' ? t( 'common.all' ) : t( 'movement.filter.' + name ) }
          <span className = "seg-count">{ name === 'ALL' ? scopedGroups.length : countOf( name ) }</span>
        </span>
      )
    } ) );

  const shownRows = shownGroups.reduce( ( total, group ) => total + group.lines.length, 0 );
  const netBoxes = shownGroups.reduce( ( total, group ) => total + signedBoxes( group.type, group.boxes ), 0 );

  const columns = [
    { key: 'id', title: t( 'col.id' ), render: ( _, group ) => <span className = "is-muted num nowrap">{ formatIdRange( group.ids ) }</span> },
    { key: 'items', title: t( 'col.items' ), render: ( _, group ) => <GroupItems group = { group } title = { t( 'movement.itemListTitle' ) } /> },
    {
      key: 'type',
      title: t( 'col.movementType' ),
      render: ( _, group ) => (
        <StatusDot tone = { TYPE_INFO[ group.type ]?.tone } title = { t( 'movement.tip.' + group.type ) }>
          { t( 'movement.' + group.type ) }
        </StatusDot>
      )
    },
    {
      key: 'boxes',
      title: t( 'col.boxes' ),
      align: 'right',
      render: ( _, group ) => <span className = "num is-strong">{ formatSigned( signedBoxes( group.type, group.boxes ) ) }</span>
    },
    { key: 'ref', title: t( 'col.reference' ), render: ( _, group ) => <Reference type = { group.ref_type } id = { group.ref_id } /> },
    { key: 'when', title: t( 'col.when' ), render: ( _, group ) => <When value = { group.created_at } /> }
  ];

  // Narrow screens: item and signed boxes on top, type, reference and time below
  const mobileRow = ( group ) => (
    <MobileRow
      title = { <GroupTitle group = { group } title = { t( 'movement.itemListTitle' ) } /> }
      value = { <span className = "num is-strong">{ formatSigned( signedBoxes( group.type, group.boxes ) ) }</span> }
      sub = { (
        <Meta>
          <StatusDot tone = { TYPE_INFO[ group.type ]?.tone }>{ t( 'movement.' + group.type ) }</StatusDot>
          <Reference type = { group.ref_type } id = { group.ref_id } />
          <When value = { group.created_at } />
        </Meta>
      ) }
    />
  );

  const exportCsv = () => downloadCsv( 'movements.csv', [
    { title: t( 'col.id' ), value: ( row ) => row.id },
    { title: t( 'col.sku' ), value: ( row ) => row.sku },
    { title: t( 'col.item' ), value: ( row ) => row.item_name },
    { title: t( 'col.movementType' ), value: ( row ) => t( 'movement.' + row.type ) },
    { title: t( 'col.boxes' ), value: ( row ) => signedBoxes( row.type, row.boxes ) },
    { title: t( 'col.reference' ), value: ( row ) => [ row.ref_type, row.ref_id ].filter( Boolean ).join( ' #' ) },
    { title: t( 'col.when' ), value: ( row ) => parseServerTime( row.created_at )?.toISOString() ?? row.created_at }
  ], shownGroups.flatMap( ( group ) => group.lines ) );

  return (
    <div className = "page">
      <PageHead
        title = { t( 'nav.movements' ) }
        actions = { (
          <>
            <Select
              className = "period-select"
              value = { period }
              onChange = { setPeriod }
              options = { PERIODS.map( ( key ) => ( { value: key, label: t( 'period.' + key ) } ) ) }
              aria-label = { t( 'period.label' ) }
            />
            <Button onClick = { exportCsv } disabled = { shownGroups.length === 0 }>{ t( 'common.exportCsv' ) }</Button>
          </>
        ) }
      >
        <Segmented className = "type-filter" size = "small" value = { type } onChange = { setType } options = { typeOptions } />
        { chip }
      </PageHead>

      <ResponsiveTable
        mobileRow = { mobileRow }
        className = "dense-table"
        size = "small"
        rowKey = "key"
        columns = { columns }
        dataSource = { shownGroups }
        loading = { isLoading && logs.length === 0 }
        pagination = { false }
        scroll = {{ x: 'max-content' }}
        locale = {{ emptyText: t( 'movement.empty' ) }}
        footer = { shownGroups.length > 0 ? () => (
          <div className = "table-foot">
            <span>{ t( 'movement.footCount', { groups: shownGroups.length, rows: shownRows } ) }</span>
            <span>{ t( 'movement.footNet' ) } <b className = "num">{ formatSigned( netBoxes ) } { t( 'common.boxUnit' ) }</b></span>
          </div>
        ) : undefined }
      />
    </div>
  );
}
