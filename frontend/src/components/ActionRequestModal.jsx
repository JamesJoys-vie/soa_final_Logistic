import React, { useState } from 'react';
import { requestApi } from '../api/requestApi';
import { useLanguage } from '../i18n/LanguageContext';
import { getErrorText } from '../utils/errorHelper';

// Manager action popup: Suspend (4 hours) / Approve / Reject
export default function ActionRequestModal({ isOpen, onClose, request, actionType, onSuccess }) {

  const { t, tItem } = useLanguage();

  // 1. Manager's instruction / reason
  const [ noteText, setNoteText ] = useState( '' );
  const [ isProcessing, setIsProcessing ] = useState( false );
  const [ errorMessage, setErrorMessage ] = useState( null );

  if ( !isOpen || !request ) return null;

  // 2. UI config per action
  const actionConfigs = {
    SUSPEND: { buttonClass: 'wms-btn-warning', isRequiredNote: false },
    APPROVE: { buttonClass: 'wms-btn-success', isRequiredNote: true },
    REJECT: { buttonClass: 'wms-btn-danger', isRequiredNote: true }
  };

  const currentConfig = actionConfigs[ actionType ] || actionConfigs.APPROVE;

  // 3. Submit the decision
  const handleConfirmAction = async ( event ) => {
    event.preventDefault();

    // Approve and Reject require an instruction / reason
    if ( currentConfig.isRequiredNote && !noteText.trim() ) {
      setErrorMessage( t( 'action.noteRequired' ) );
      return;
    }

    try {
      setIsProcessing( true );
      setErrorMessage( null );

      if ( actionType === 'SUSPEND' ) {
        await requestApi.suspendRequest( request.id, noteText.trim() );
      } else if ( actionType === 'APPROVE' ) {
        await requestApi.approveRequest( request.id, noteText.trim() );
      } else if ( actionType === 'REJECT' ) {
        await requestApi.rejectRequest( request.id, noteText.trim() );
      }

      setNoteText( '' );
      onSuccess();
      onClose();
    } catch ( error ) {
      setErrorMessage( getErrorText( error, t ) );
    } finally {
      setIsProcessing( false );
    }
  };

  return (
    <div className = "modal-overlay" onClick = { onClose }>
      <div className = "modal-dialog" onClick = { ( event ) => event.stopPropagation() }>

        {/* Title */}
        <div className = "modal-header-bar">
          <div className = "modal-header-title">{ t( `action.${ actionType }.title` ) }</div>
          <button className = "modal-close-icon" onClick = { onClose }>&times;</button>
        </div>

        <form onSubmit = { handleConfirmAction }>
          <div className = "modal-content-body">

            {/* Request summary */}
            <div className = "info-box">
              <div><strong>{ t( 'action.infoId' ) }:</strong> #{ request.id } ({ t( `type.${ request.type }` ) })</div>
              <div>
                <strong>{ t( 'action.infoItem' ) }:</strong> #{ request.item_id }
                &nbsp;|&nbsp;
                <strong>{ t( 'action.infoBoxes' ) }:</strong> { request.boxes } { t( 'common.boxUnit' ) }
              </div>
              <div><strong>{ t( 'action.infoContent' ) }:</strong> { request.content }</div>
            </div>

            {/* Business rule */}
            { actionType === 'SUSPEND' && (
              <div className = "notice-box notice-warning">{ t( 'action.suspendRule' ) }</div>
            ) }

            { actionType === 'APPROVE' && request.type === 'DAMAGED' && (
              <div className = "notice-box notice-success">
                { t( 'action.approveEffect', { boxes: request.boxes } ) }
              </div>
            ) }

            { errorMessage && (
              <div className = "notice-box notice-error">{ errorMessage }</div>
            ) }

            {/* Instruction / reason input */}
            <div className = "form-field-group">
              <label className = "form-field-label">
                { t( `action.${ actionType }.label` ) }
                { currentConfig.isRequiredNote && (
                  <span style = {{ color: '#dc2626' }}> { t( 'action.required' ) }</span>
                ) }
              </label>

              <textarea
                className = "form-field-input"
                placeholder = { t( `action.${ actionType }.placeholder` ) }
                value = { noteText }
                onChange = { ( e ) => setNoteText( e.target.value ) }
                required = { currentConfig.isRequiredNote }
              />
            </div>

          </div>

          <div className = "modal-action-footer">
            <button
              type = "button"
              className = "wms-btn wms-btn-outline"
              onClick = { onClose }
              disabled = { isProcessing }
            >
              { t( 'common.cancel' ) }
            </button>

            <button
              type = "submit"
              className = { `wms-btn ${ currentConfig.buttonClass }` }
              disabled = { isProcessing }
            >
              { isProcessing ? t( 'action.processing' ) : t( `action.${ actionType }.button` ) }
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
