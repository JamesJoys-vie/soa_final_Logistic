import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Dropdown, Input, Tag } from 'antd';
import { MoreOutlined, SearchOutlined } from '@ant-design/icons';
import { inventoryApi } from '../api/inventoryApi';
import { t } from '../i18n/strings';
import MetricStrip from '../components/MetricStrip';
import NewRequestDrawer from '../components/NewRequestDrawer';
import PageHead from '../components/PageHead';
import ResponsiveTable, { MobileRow } from '../components/ResponsiveTable';
import Toast from '../components/Toast';
import { downloadCsv, formatNumber, formatSigned } from '../utils/format';

// Available at or below this many boxes shows as low (red)
const LOW_STOCK_BOXES = 10;

const sum = ( rows, field ) => rows.reduce( ( total, row ) => total + ( row[ field ] || 0 ), 0 );

// A plain number column: right-aligned, tabular, sortable; zeros are faint
const numberColumn = ( key, titleKey, render ) => ( {
  key,
  dataIndex: key,
  title: t( titleKey ),
  align: 'right',
  sorter: ( a, b ) => ( a[ key ] || 0 ) - ( b[ key ] || 0 ),
  render: render || ( ( value ) => <span className = { value ? 'num' : 'num is-faint' }>{ formatNumber( value ) }</span> )
} );

// Inventory › Stock (docs/wireframes, frame 1)
export default function StockPage() {

  const navigate = useNavigate();

  // 1. Data, refreshed every 5 seconds
  const [ stockList, setStockList ] = useState( [] );
  const [ flagRows, setFlagRows ] = useState( [] );
  const [ isLoading, setIsLoading ] = useState( true );
  const [ hasError, setHasError ] = useState( false );

  // 2. Filters
  const [ keyword, setKeyword ] = useState( '' );
  const [ category, setCategory ] = useState( 'ALL' );

  // 3. Report-issue popup and notices
  const [ reportItemId, setReportItemId ] = useState( null );
  const [ toastMessage, setToastMessage ] = useState( '' );

  const loadStock = async () => {
    try {
      setStockList( await inventoryApi.getStock() );
      setHasError( false );
    } catch ( error ) {
      console.error( 'Failed to load stock:', error );
      setHasError( true );
    } finally {
      setIsLoading( false );
    }
  };

  // Open flags per item, for the badge on the item name (a failed load keeps the last list)
  const loadFlags = async () => {
    try {
      setFlagRows( await inventoryApi.getFlags() );
    } catch ( error ) {
      console.error( 'Failed to load flags:', error );
    }
  };

  useEffect( () => {
    const load = () => {
      loadStock();
      loadFlags();
    };
    load();
    const timer = setInterval( load, 5000 );
    return () => clearInterval( timer );
  }, [] );

  const flagsByItem = flagRows.reduce( ( counts, row ) => ( { ...counts, [ row.item_id ]: ( counts[ row.item_id ] || 0 ) + 1 } ), {} );
  const categories = [ ...new Set( stockList.map( ( item ) => item.category ) ) ];
  const maxAvailable = Math.max( 1, ...stockList.map( ( item ) => item.available_stock || 0 ) );

  // 4. Filter as you type, by SKU or name, and by category chip
  const lowerKeyword = keyword.trim().toLowerCase();
  const shownItems = stockList.filter( ( item ) => (
    ( category === 'ALL' || item.category === category )
    && ( !lowerKeyword || item.name.toLowerCase().includes( lowerKeyword ) || item.sku.toLowerCase().includes( lowerKeyword ) )
  ) );

  const metrics = [
    { key: 'onHand', label: t( 'kpi.onHand' ), value: formatNumber( sum( stockList, 'on_hand' ) ), unit: t( 'common.boxUnit' ), info: t( 'kpi.onHandNote' ) },
    { key: 'incoming', label: t( 'kpi.incoming' ), value: formatSigned( sum( stockList, 'incoming' ) ), info: t( 'kpi.incomingNote' ) },
    { key: 'allocated', label: t( 'kpi.allocated' ), value: formatSigned( -sum( stockList, 'allocated' ) ), info: t( 'kpi.allocatedNote' ) },
    { key: 'reserved', label: t( 'kpi.reserved' ), value: formatSigned( -sum( stockList, 'reserved' ) ), info: t( 'kpi.reservedNote' ) },
    { key: 'projected', label: t( 'kpi.projected' ), value: formatNumber( sum( stockList, 'projected_stock' ) ), info: t( 'kpi.projectedNote' ) },
    { key: 'available', label: t( 'kpi.available' ), value: formatNumber( sum( stockList, 'available_stock' ) ), info: t( 'kpi.availableNote' ), isKey: true }
  ];

  const copySku = async ( sku ) => {
    try {
      await navigator.clipboard.writeText( sku );
      setToastMessage( t( 'stock.skuCopied', { sku } ) );
    } catch ( error ) {
      console.error( 'Copy failed:', error );
    }
  };

  // ⋯ row menu
  const rowMenu = ( item ) => {
    const flagCount = flagsByItem[ item.item_id ] || 0;
    return {
      items: [
        { key: 'report', label: t( 'stock.menu.report' ) },
        { key: 'movements', label: t( 'stock.menu.movements' ) },
        { key: 'flags', label: t( 'stock.menu.flags' ), extra: flagCount || undefined, disabled: flagCount === 0 },
        { type: 'divider' },
        { key: 'copy', label: t( 'stock.menu.copySku' ) }
      ],
      onClick: ( { key } ) => {
        if ( key === 'report' ) setReportItemId( item.item_id );
        if ( key === 'movements' ) navigate( `/inventory/movements?item=${ item.item_id }` );
        if ( key === 'flags' ) navigate( `/inventory/flags?item=${ item.item_id }` );
        if ( key === 'copy' ) copySku( item.sku );
      }
    };
  };

  // Item name with its open-flag tag (links to Flags)
  const itemName = ( item ) => {
    const flagCount = flagsByItem[ item.item_id ] || 0;
    return (
      <span className = "cell-item">
        <span className = "cell-ellipsis">{ item.name }</span>
        { flagCount > 0 && (
          <Tag
            className = "flag-tag"
            bordered = { false }
            color = "warning"
            onClick = { () => navigate( `/inventory/flags?item=${ item.item_id }` ) }
          >
            { flagCount === 1 ? t( 'stock.flagOne' ) : t( 'stock.flagMany', { count: flagCount } ) }
          </Tag>
        ) }
      </span>
    );
  };

  const rowActions = ( item ) => (
    <Dropdown menu = { rowMenu( item ) } trigger = { [ 'click' ] } placement = "bottomRight">
      <Button type = "text" size = "small" icon = { <MoreOutlined /> } aria-label = { t( 'stock.menu.label', { sku: item.sku } ) } />
    </Dropdown>
  );

  // Narrow screens: name and Available on top, SKU and the other numbers below
  const mobileRow = ( item ) => (
    <MobileRow
      title = { itemName( item ) }
      value = { (
        <span className = { `num is-strong${ item.available_stock <= LOW_STOCK_BOXES ? ' is-low-text' : '' }` }>
          { formatNumber( item.available_stock ) }
        </span>
      ) }
      sub = { <span className = "mono">{ item.sku }</span> }
      subValue = { t( 'stock.mobileSub', { onHand: formatNumber( item.on_hand ), allocated: formatNumber( item.allocated ) } ) }
      action = { rowActions( item ) }
    />
  );

  const columns = [
    { key: 'sku', dataIndex: 'sku', title: t( 'col.sku' ), render: ( sku ) => <span className = "mono">{ sku }</span> },
    { key: 'name', dataIndex: 'name', title: t( 'col.item' ), render: ( _, item ) => itemName( item ) },
    { key: 'category', dataIndex: 'category', title: t( 'col.category' ), render: ( value ) => <span className = "is-muted">{ value }</span> },
    numberColumn( 'on_hand', 'col.onHand' ),
    numberColumn( 'incoming', 'col.incoming' ),
    numberColumn( 'allocated', 'col.allocated' ),
    numberColumn( 'reserved', 'col.reserved' ),
    numberColumn( 'projected_stock', 'col.projected' ),
    {
      ...numberColumn( 'available_stock', 'col.available', ( value ) => {
        const isLow = value <= LOW_STOCK_BOXES;
        return (
          <span className = { `available-cell${ isLow ? ' is-low' : '' }` }>
            { formatNumber( value ) }{ isLow && ` · ${ t( 'stock.low' ) }` }
            <span className = "available-bar"><i style = {{ width: `${ Math.max( 2, ( value / maxAvailable ) * 100 ) }%` }} /></span>
          </span>
        );
      } ),
      defaultSortOrder: 'descend'
    },
    {
      key: 'actions',
      width: 44,
      align: 'center',
      render: ( _, item ) => rowActions( item )
    }
  ];

  const exportCsv = () => downloadCsv( 'stock.csv', [
    { title: t( 'col.sku' ), value: ( item ) => item.sku },
    { title: t( 'col.item' ), value: ( item ) => item.name },
    { title: t( 'col.category' ), value: ( item ) => item.category },
    { title: t( 'col.onHand' ), value: ( item ) => item.on_hand },
    { title: t( 'col.incoming' ), value: ( item ) => item.incoming },
    { title: t( 'col.allocated' ), value: ( item ) => item.allocated },
    { title: t( 'col.reserved' ), value: ( item ) => item.reserved },
    { title: t( 'col.projected' ), value: ( item ) => item.projected_stock },
    { title: t( 'col.available' ), value: ( item ) => item.available_stock }
  ], shownItems );

  return (
    <div className = "page">
      <PageHead
        title = { t( 'nav.stock' ) }
        meta = { stockList.length > 0 && t( 'stock.meta', { items: stockList.length, categories: categories.length } ) }
        actions = { (
          <>
            <Button onClick = { exportCsv } disabled = { shownItems.length === 0 }>{ t( 'common.exportCsv' ) }</Button>
            <Button type = "primary" onClick = { () => setReportItemId( shownItems[ 0 ]?.item_id ?? stockList[ 0 ]?.item_id ) } disabled = { stockList.length === 0 }>
              { t( 'stock.reportIssue' ) }
            </Button>
          </>
        ) }
      />

      { hasError && stockList.length === 0 && <Alert type = "error" showIcon message = { t( 'error.loadInventory' ) } /> }

      <MetricStrip metrics = { metrics } />

      <div className = "toolbar">
        <Input
          className = "toolbar-search"
          prefix = { <SearchOutlined /> }
          placeholder = { t( 'stock.filter' ) }
          value = { keyword }
          onChange = { ( event ) => setKeyword( event.target.value ) }
          allowClear
        />
        <div className = "chips" role = "group" aria-label = { t( 'col.category' ) }>
          { [ 'ALL', ...categories ].map( ( name ) => (
            <Tag.CheckableTag key = { name } className = "chip" checked = { category === name } onChange = { () => setCategory( name ) }>
              { name === 'ALL' ? t( 'common.all' ) : name }
            </Tag.CheckableTag>
          ) ) }
        </div>
      </div>

      <ResponsiveTable
        mobileRow = { mobileRow }
        className = "dense-table"
        size = "small"
        rowKey = "item_id"
        columns = { columns }
        dataSource = { shownItems }
        loading = { isLoading && stockList.length === 0 }
        pagination = { false }
        scroll = {{ x: 'max-content' }}
        showSorterTooltip = { false }
        locale = {{ emptyText: isLoading ? t( 'inventory.loading' ) : t( 'inventory.empty' ) }}
      />

      <NewRequestDrawer
        open = { reportItemId !== null }
        onClose = { () => setReportItemId( null ) }
        items = { stockList }
        defaultItemId = { reportItemId }
        onCreated = { ( created ) => setToastMessage( t( 'toast.reported', { id: created.id } ) ) }
      />

      <Toast message = { toastMessage } onClose = { () => setToastMessage( '' ) } />
    </div>
  );
}
