import React, { useSyncExternalStore } from 'react';
import { Tooltip } from 'antd';
import { getConnectivity, subscribe } from '../api/connectivity';
import { t } from '../i18n/strings';

const LABEL = { ok: 'live.ok', degraded: 'live.degraded', offline: 'live.offline', waiting: 'live.waiting' };

// Topbar status: whether what's on screen is current (fed by every API call, see api/connectivity.js)
export default function LiveIndicator() {

  const { status, failing, lastOkAt } = useSyncExternalStore( subscribe, getConnectivity );
  const time = lastOkAt ? new Date( lastOkAt ).toLocaleTimeString() : t( 'live.never' );

  let tip = t( 'live.okTip', { time } );
  if ( status === 'offline' ) {
    tip = t( 'live.offlineTip', { time } );
  } else if ( status === 'degraded' ) {
    const names = failing.map( ( { name, httpStatus } ) => `${ t( 'service.' + name ) } (${ httpStatus })` ).join( ', ' );
    tip = t( 'live.degradedTip', { services: names, time } );
  }

  return (
    <Tooltip title = { tip } placement = "bottomRight">
      <span className = { `live-indicator is-${ status }` } role = "status" aria-live = "polite" aria-label = { tip }>
        { t( LABEL[ status ] ) }
      </span>
    </Tooltip>
  );
}
