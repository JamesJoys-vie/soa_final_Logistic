import React from 'react';
import { t } from '../i18n/strings';
import StatusDot from '../components/StatusDot';

// Shared by the Requests list and its detail panel

export const OPEN_STATUSES = [ 'PENDING', 'SUSPENDED' ];
export const isOpen = ( request ) => OPEN_STATUSES.includes( request.status );

const STATUS_TONE = { PENDING: 'warn', SUSPENDED: 'hold', APPROVED: 'ok', REJECTED: 'bad' };
const TYPE_TONE = { DAMAGED: 'bad', SLOW_MOVING: 'warn', NO_OUTBOUND: 'warn', OTHER: 'idle' };

// "Pending", "Rejected · auto"
export function RequestStatus( { request } ) {

  return (
    <StatusDot tone = { STATUS_TONE[ request.status ] }>
      { t( 'status.' + request.status ) }
      { request.status === 'REJECTED' && request.auto_decided ? ` · ${ t( 'status.auto' ) }` : '' }
    </StatusDot>
  );
}

export function IssueType( { type } ) {

  return <StatusDot tone = { TYPE_TONE[ type ] }>{ t( 'type.' + type ) }</StatusDot>;
}
