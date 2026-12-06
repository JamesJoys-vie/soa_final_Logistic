import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Segmented, Select } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { inventoryApi } from '../api/inventoryApi';
import { requestApi } from '../api/requestApi';
import { useAuth } from '../auth/AuthContext';
import { useNarrowScreen } from '../app/useNarrowScreen';
import { t } from '../i18n/strings';
import CountdownBar from '../components/CountdownBar';
import NewRequestDrawer from '../components/NewRequestDrawer';
import PageHead from '../components/PageHead';
import ResponsiveTable, { Meta, MobileRow } from '../components/ResponsiveTable';
import RequestDetail from '../components/RequestDetail';
import Toast from '../components/Toast';
import { formatNumber } from '../utils/format';
import { IssueType, RequestStatus, isOpen } from './requestParts';

const ISSUE_TYPES = [ 'DAMAGED', 'SLOW_MOVING', 'NO_OUTBOUND', 'OTHER' ];

// Status filter: the manager sees each status, staff see their own as Open / Closed
const MANAGER_FILTERS = [
  { value: 'ALL', label: 'common.all', test: () => true },
  { value: 'PENDING', label: 'status.PENDING', test: ( r ) => r.status === 'PENDING' },
  { value: 'SUSPENDED', label: 'status.SUSPENDED', test: ( r ) => r.status === 'SUSPENDED' },
  { value: 'APPROVED', label: 'status.APPROVED', test: ( r ) => r.status === 'APPROVED' },
  { value: 'REJECTED', label: 'status.REJECTED', test: ( r ) => r.status === 'REJECTED' }
];
const STAFF_FILTERS = [
  { value: 'ALL', label: 'common.all', test: () => true },
  { value: 'OPEN', label: 'requests.open', test: isOpen },
  { value: 'CLOSED', label: 'requests.closed', test: ( r ) => !isOpen( r ) }
];

// Work › Requests (docs/wireframes, frames 4 and 5): list plus detail panel at /requests/:id
export default function RequestsPage() {

  const { user } = useAuth();
  const isManager = user.role === 'MANAGER';
  const navigate = useNavigate();
  const isNarrow = useNarrowScreen();
  const { id: routeId } = useParams();
  const selectedId = Number( routeId ) || null;

  // 1. Data, refreshed every 4 seconds (statuses and auto-rejects change on the server)
  const [ requests, setRequests ] = useState( [] );
  const [ stock, setStock ] = useState( [] );
  const [ isLoading, setIsLoading ] = useState( true );
  const [ hasError, setHasError ] = useState( false );

  // 2. Filters, drawer, notices
  const [ statusFilter, setStatusFilter ] = useState( 'ALL' );
  const [ typeFilter, setTypeFilter ] = useState( 'ALL' );
  const [ isDrawerOpen, setIsDrawerOpen ] = useState( false );
  const [ toastMessage, setToastMessage ] = useState( '' );

  const loadRequests = async () => {
    try {
      setRequests( await requestApi.getRequests() );
      setHasError( false );
    } catch ( error ) {
      console.error( 'Failed to load requests:', error );
      setHasError( true );
    } finally {
      setIsLoading( false );
    }
  };

  // Item names and on-hand counts (for the list and the write-off prompt); a failed load keeps the last list
  const loadStock = async () => {
    try {
      setStock( await inventoryApi.getStock() );
    } catch ( error ) {
      console.error( 'Failed to load stock:', error );
    }
  };

  useEffect( () => {
    const load = () => {
      loadRequests();
      loadStock();
    };
    load();
    const timer = setInterval( load, 4000 );
    return () => clearInterval( timer );
  }, [] );

  const itemOf = ( itemId ) => stock.find( ( row ) => row.item_id === itemId );

  // 3. Filter on the client so the counts describe the whole list
  const filters = isManager ? MANAGER_FILTERS : STAFF_FILTERS;
  const byType = requests.filter( ( r ) => typeFilter === 'ALL' || r.type === typeFilter );
  const activeFilter = filters.find( ( filter ) => filter.value === statusFilter ) || filters[ 0 ];
  const shown = byType.filter( activeFilter.test );
  const selected = selectedId ? requests.find( ( r ) => r.id === selectedId ) : null;

  const openRequest = ( id ) => navigate( id ? `/requests/${ id }` : '/requests' );

  const itemCell = ( _, request ) => {
    const item = itemOf( request.item_id );
    return (
      <div className = "cell-two-line">
        <div className = "cell-ellipsis">{ item?.name || `#${ request.item_id }` }</div>
        { item && <div className = "mono is-muted cell-sub">{ item.sku }</div> }
      </div>
    );
  };

  // Due (manager) or reply (staff), shared by the table and the narrow-screen rows
  const dueCell = ( r ) => ( r.status === 'SUSPENDED'
    ? <CountdownBar deadline = { r.suspend_deadline } onExpire = { loadRequests } />
    : <span className = "is-faint">—</span> );
  const replyCell = ( r ) => ( r.response_note
    ? <span className = "is-muted cell-ellipsis cell-reply" title = { r.response_note }>{ r.response_note }</span>
    : <span className = "is-faint">—</span> );

  // Narrow screens: item and status on top; #, issue and boxes below, with the due time or reply
  const mobileRow = ( r ) => {
    const item = itemOf( r.item_id );
    return (
      <MobileRow
        title = { <span className = "cell-ellipsis">{ item?.name || `#${ r.item_id }` }</span> }
        value = { <RequestStatus request = { r } /> }
        sub = { (
          <Meta>
            <span className = "mono">#{ r.id }</span>
            <IssueType type = { r.type } />
            <span className = "num">{ formatNumber( r.boxes ) } { r.boxes === 1 ? t( 'common.boxOne' ) : t( 'common.boxUnit' ) }</span>
          </Meta>
        ) }
        subValue = { isManager ? ( r.status === 'SUSPENDED' ? dueCell( r ) : undefined ) : ( r.response_note ? replyCell( r ) : undefined ) }
      />
    );
  };

  const columns = [
    { key: 'id', title: '#', render: ( _, r ) => <span className = "mono">{ r.id }</span>, width: 56 },
    { key: 'item', title: t( 'col.item' ), render: itemCell },
    { key: 'type', title: t( 'detail.issue' ), render: ( _, r ) => <IssueType type = { r.type } /> },
    { key: 'boxes', title: t( 'col.boxes' ), align: 'right', render: ( _, r ) => <span className = "num is-strong">{ formatNumber( r.boxes ) }</span> },
    { key: 'status', title: t( 'col.status' ), render: ( _, r ) => <RequestStatus request = { r } /> },
    isManager
      ? {
        key: 'due',
        title: t( 'detail.due' ),
        render: ( _, r ) => dueCell( r )
      }
      : {
        key: 'reply',
        title: t( 'detail.reply' ),
        render: ( _, r ) => replyCell( r )
      }
  ];

  // Narrow screens: the open request is its own screen; the topbar's back button returns to the list
  const isDetailScreen = isNarrow && selectedId;

  return (
    <div className = { `page${ isDetailScreen ? ' is-detail-screen' : '' }` }>
      { !isDetailScreen && (
        <PageHead
          title = { isManager ? t( 'nav.requests' ) : t( 'requests.mine' ) }
          actions = { (
            <>
              <Select
                className = "period-select"
                value = { typeFilter }
                onChange = { setTypeFilter }
                options = { [ { value: 'ALL', label: t( 'filter.allType' ) }, ...ISSUE_TYPES.map( ( type ) => ( { value: type, label: t( 'type.' + type ) } ) ) ] }
                aria-label = { t( 'detail.issue' ) }
              />
              <Button type = "primary" icon = { <PlusOutlined /> } onClick = { () => setIsDrawerOpen( true ) }>{ t( 'requests.create' ) }</Button>
            </>
          ) }
        >
          <Segmented
            size = "small"
            value = { activeFilter.value }
            onChange = { setStatusFilter }
            options = { filters.map( ( filter ) => ( {
              value: filter.value,
              label: (
                <span>
                  { t( filter.label ) }
                  <span className = "seg-count">{ byType.filter( filter.test ).length }</span>
                </span>
              )
            } ) ) }
          />
        </PageHead>
      ) }

      { hasError && requests.length === 0 && <Alert type = "error" showIcon message = { t( 'error.loadRequests' ) } /> }

      <div className = { `split${ selectedId ? ' has-detail' : '' }` }>
        { !isDetailScreen && (
          <ResponsiveTable
            mobileRow = { mobileRow }
            className = "dense-table split-list"
            size = "small"
            rowKey = "id"
            columns = { columns }
            dataSource = { shown }
            loading = { isLoading && requests.length === 0 }
            pagination = { false }
            scroll = {{ x: 'max-content' }}
            locale = {{ emptyText: isLoading ? t( 'requests.loading' ) : t( 'requests.empty' ) }}
            rowClassName = { ( r ) => `is-clickable${ r.id === selectedId ? ' is-selected' : '' }` }
            onRow = { ( r ) => ( {
              onClick: () => openRequest( r.id === selectedId ? null : r.id ),
              onKeyDown: ( event ) => event.key === 'Enter' && openRequest( r.id ),
              tabIndex: 0,
              'aria-selected': r.id === selectedId
            } ) }
          />
        ) }

        { selectedId && ( selected ? (
          <RequestDetail
            key = { selected.id }
            request = { selected }
            item = { itemOf( selected.item_id ) }
            isManager = { isManager }
            onClose = { () => openRequest( null ) }
            onDecided = { ( message ) => {
              setToastMessage( message );
              loadRequests();
              loadStock();
            } }
            onExpire = { loadRequests }
          />
        ) : !isLoading && (
          <aside className = "detail-panel detail-missing">
            <p>{ t( 'error.REQUEST_NOT_FOUND' ) }</p>
            <Button onClick = { () => openRequest( null ) }>{ t( 'common.close' ) }</Button>
          </aside>
        ) ) }
      </div>

      <NewRequestDrawer
        open = { isDrawerOpen }
        onClose = { () => setIsDrawerOpen( false ) }
        items = { stock }
        onCreated = { ( created ) => {
          setToastMessage( t( 'toast.created', { id: created.id } ) );
          loadRequests();
          openRequest( created.id );
        } }
      />

      <Toast message = { toastMessage } onClose = { () => setToastMessage( '' ) } />
    </div>
  );
}
