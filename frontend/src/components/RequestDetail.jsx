import React, { useState } from 'react';
import { Alert, Button, Input, Popconfirm } from 'antd';
import { CloseOutlined } from '@ant-design/icons';
import { requestApi } from '../api/requestApi';
import { t } from '../i18n/strings';
import { getErrorText } from '../utils/errorHelper';
import { formatExactTime, formatNumber, formatRelativeTime, parseServerTime } from '../utils/format';
import { IssueType, RequestStatus, isOpen } from '../pages/requestParts';
import CountdownBar from './CountdownBar';

// "manager · 12 min ago", exact time on hover
function ByWhen( { who, when } ) {

  const date = parseServerTime( when );
  return <span title = { formatExactTime( date ) }>{ who } · { formatRelativeTime( date ) }</span>;
}

// Request detail panel (docs/wireframes, frame 4): summary, effect on stock, history,
// and for the manager the decision inline (one note, three buttons). Replaces the History and Action modals.
// - request: the request (with history); item: its stock row; onDecided( message ) after a decision; onExpire when a suspension runs out
export default function RequestDetail( { request, item, isManager, onClose, onDecided, onExpire } ) {

  const [ note, setNote ] = useState( '' );
  const [ noteMissing, setNoteMissing ] = useState( false );
  const [ busyAction, setBusyAction ] = useState( null );
  const [ errorMessage, setErrorMessage ] = useState( null );
  const [ confirmOpen, setConfirmOpen ] = useState( false );

  const canDecide = isManager && isOpen( request );
  const isDamaged = request.type === 'DAMAGED';
  const onHand = item?.on_hand;
  const afterWriteOff = onHand !== undefined ? Math.max( 0, onHand - request.boxes ) : null;

  const run = async ( action ) => {
    setConfirmOpen( false );
    try {
      setBusyAction( action );
      setErrorMessage( null );
      if ( action === 'SUSPEND' ) await requestApi.suspendRequest( request.id, note.trim() || null );
      if ( action === 'APPROVE' ) await requestApi.approveRequest( request.id, note.trim() );
      if ( action === 'REJECT' ) await requestApi.rejectRequest( request.id, note.trim() );
      setNote( '' );
      onDecided( t( 'decision.done.' + action, { id: request.id } ) );
    } catch ( error ) {
      setErrorMessage( getErrorText( error ) );
    } finally {
      setBusyAction( null );
    }
  };

  // Approve and Reject need the note; it's checked in place
  const requireNote = () => {
    if ( note.trim() ) return true;
    setNoteMissing( true );
    return false;
  };

  const handleApprove = () => {
    if ( !requireNote() ) return;
    if ( isDamaged ) {
      setConfirmOpen( true );
    } else {
      run( 'APPROVE' );
    }
  };

  const itemCode = item?.sku || `#${ request.item_id }`;

  return (
    <aside className = "detail-panel" aria-label = { t( 'detail.label', { id: request.id } ) }>
      <div className = "detail-head">
        <h2 className = "detail-title">#{ request.id } · { t( 'type.' + request.type ) }</h2>
        <RequestStatus request = { request } />
        <Button type = "text" size = "small" icon = { <CloseOutlined /> } onClick = { onClose } aria-label = { t( 'common.close' ) } className = "detail-close" />
      </div>

      <div className = "detail-body">
        <dl className = "kv">
          <dt>{ t( 'col.item' ) }</dt>
          <dd><span className = "mono">{ itemCode }</span> { item?.name }</dd>
          <dt>{ t( 'detail.issue' ) }</dt>
          <dd><IssueType type = { request.type } /></dd>
          <dt>{ t( 'col.boxes' ) }</dt>
          <dd className = "num is-strong">{ formatNumber( request.boxes ) }</dd>
          <dt>{ t( 'detail.reported' ) }</dt>
          <dd><ByWhen who = { request.created_by } when = { request.created_at } /></dd>
          <dt>{ t( 'detail.description' ) }</dt>
          <dd className = "detail-text">{ request.content }</dd>
          { request.status === 'SUSPENDED' && (
            <>
              <dt>{ t( 'detail.due' ) }</dt>
              <dd><CountdownBar deadline = { request.suspend_deadline } onExpire = { onExpire } /></dd>
            </>
          ) }
          { request.response_note && (
            <>
              <dt>{ t( 'detail.reply' ) }</dt>
              <dd>
                <div className = "detail-text">{ request.response_note }</div>
                <div className = "is-muted detail-meta"><ByWhen who = { request.decided_by } when = { request.decided_at } /></div>
              </dd>
            </>
          ) }
        </dl>

        {/* What approving does (open), or what it did (approved) */}
        { isOpen( request ) && (
          isDamaged ? (
            <div className = "callout is-bad">
              { t( 'detail.effectDamaged', { boxes: request.boxes } ) }
              { afterWriteOff !== null && ` (${ formatNumber( onHand ) } → ${ formatNumber( afterWriteOff ) })` }
            </div>
          ) : (
            <div className = "callout">{ t( 'detail.effectFlag' ) }</div>
          )
        ) }
        { request.status === 'APPROVED' && request.effect_status === 'FAILED' && (
          <Alert type = "error" showIcon message = { t( 'detail.effectFailed' ) } />
        ) }

        <section>
          <h3 className = "detail-section-title">{ t( 'history.steps' ) }</h3>
          <ol className = "timeline">
            { ( request.history || [] ).map( ( step, index, steps ) => (
              <li key = { step.id || index } className = { index === steps.length - 1 ? 'is-now' : undefined }>
                <div>
                  <b>{ step.from_status ? t( 'status.' + step.from_status ) : t( 'history.created' ) }</b>
                  { ' → ' }{ t( 'status.' + step.to_status ) }
                </div>
                <div className = "is-muted timeline-meta"><ByWhen who = { step.changed_by } when = { step.changed_at } /></div>
                { step.note && <div className = "timeline-note">{ step.note }</div> }
              </li>
            ) ) }
          </ol>
        </section>

        { errorMessage && <Alert type = "error" showIcon message = { errorMessage } /> }

        { canDecide && (
          <div className = "decision-note">
            <label htmlFor = "decision-note">
              { t( 'decision.noteLabel' ) } <span className = "is-faint">· { t( 'decision.noteHint' ) }</span>
            </label>
            <Input.TextArea
              id = "decision-note"
              value = { note }
              status = { noteMissing && !note.trim() ? 'error' : undefined }
              onChange = { ( event ) => {
                setNote( event.target.value );
                setNoteMissing( false );
              } }
              placeholder = { t( 'decision.notePlaceholder' ) }
              autoSize = {{ minRows: 2, maxRows: 5 }}
            />
            { noteMissing && !note.trim() && <div className = "field-error">{ t( 'action.noteRequired' ) }</div> }
          </div>
        ) }
      </div>

      { canDecide && (
        <div className = "detail-foot">
          { request.status === 'PENDING' && (
            <Button onClick = { () => run( 'SUSPEND' ) } loading = { busyAction === 'SUSPEND' } disabled = { busyAction !== null } title = { t( 'action.suspendRule' ) }>
              { t( 'decision.suspend' ) }
            </Button>
          ) }
          <span className = "page-head-spacer" />
          <Button danger onClick = { () => requireNote() && run( 'REJECT' ) } loading = { busyAction === 'REJECT' } disabled = { busyAction !== null }>
            { t( 'btn.reject' ) }
          </Button>
          <Popconfirm
            open = { confirmOpen }
            onOpenChange = { ( next ) => !next && setConfirmOpen( false ) }
            title = { t( 'decision.writeOffTitle', { boxes: request.boxes } ) }
            description = { afterWriteOff !== null
              ? t( 'decision.writeOffChange', { sku: itemCode, from: formatNumber( onHand ), to: formatNumber( afterWriteOff ) } )
              : itemCode }
            okText = { t( 'decision.writeOff' ) }
            cancelText = { t( 'common.cancel' ) }
            onConfirm = { () => run( 'APPROVE' ) }
            placement = "topRight"
          >
            <Button type = "primary" onClick = { handleApprove } loading = { busyAction === 'APPROVE' } disabled = { busyAction !== null }>
              { t( 'btn.approve' ) }
            </Button>
          </Popconfirm>
        </div>
      ) }
    </aside>
  );
}
