import React, { useEffect, useState } from 'react';
import { Alert, Button, Drawer, Input, InputNumber, Select } from 'antd';
import { inventoryApi } from '../api/inventoryApi';
import { useNarrowScreen } from '../app/useNarrowScreen';
import { requestApi } from '../api/requestApi';
import { t } from '../i18n/strings';
import { getErrorText } from '../utils/errorHelper';
import { formatNumber } from '../utils/format';

const ISSUE_TYPES = [ 'DAMAGED', 'SLOW_MOVING', 'NO_OUTBOUND', 'OTHER' ];
const FORM_ID = 'new-request-form';

// New request drawer (docs/wireframes, frame 5). Same for every role; replaces CreateRequestModal.
// - items: stock rows ({ item_id, sku, name, on_hand, available_stock }); defaultItemId: item to start with
// - onCreated( request ) after the service accepts it
export default function NewRequestDrawer( { open, onClose, items, defaultItemId, onCreated } ) {

  const [ itemId, setItemId ] = useState( null );
  const [ issueType, setIssueType ] = useState( 'DAMAGED' );
  const [ boxes, setBoxes ] = useState( 1 );
  const [ content, setContent ] = useState( '' );
  const [ showErrors, setShowErrors ] = useState( false );
  const [ isSubmitting, setIsSubmitting ] = useState( false );
  const [ errorMessage, setErrorMessage ] = useState( null );
  const [ flagRows, setFlagRows ] = useState( [] );
  const isNarrow = useNarrowScreen();

  // Start fresh each time it opens; load open flags for the item hint
  useEffect( () => {
    if ( !open ) return;
    setItemId( defaultItemId ?? null );
    setIssueType( 'DAMAGED' );
    setBoxes( 1 );
    setContent( '' );
    setShowErrors( false );
    setErrorMessage( null );
    inventoryApi.getFlags().then( setFlagRows ).catch( () => setFlagRows( [] ) );
  }, [ open, defaultItemId ] );

  const selectedId = itemId ?? items[ 0 ]?.item_id ?? null;
  const item = items.find( ( row ) => row.item_id === selectedId );
  const openFlags = flagRows.filter( ( row ) => row.item_id === selectedId ).length;
  const isDamaged = issueType === 'DAMAGED';

  // Checked in place; the service checks again
  const errors = {
    item: !item ? t( 'create.errorItem' ) : null,
    boxes: isDamaged && !( boxes >= 1 ) ? t( 'create.errorBoxesMin' )
      : isDamaged && item && boxes > item.on_hand ? t( 'create.errorBoxesMax', { onHand: formatNumber( item.on_hand ) } )
        : null,
    content: content.trim().length < 3 ? t( 'create.errorContent' ) : null
  };

  const handleSubmit = async ( event ) => {
    event.preventDefault();
    setShowErrors( true );
    if ( Object.values( errors ).some( Boolean ) ) return;

    try {
      setIsSubmitting( true );
      setErrorMessage( null );
      const created = await requestApi.createRequest( {
        item_id: selectedId,
        type: issueType,
        boxes: boxes || 0,
        content: content.trim()
      } );
      onCreated( created );
      onClose();
    } catch ( error ) {
      setErrorMessage( getErrorText( error ) );
    } finally {
      setIsSubmitting( false );
    }
  };

  const fieldError = ( key ) => showErrors && errors[ key ] && <div className = "field-error">{ errors[ key ] }</div>;

  return (
    <Drawer
      open = { open }
      onClose = { onClose }
      title = { t( 'create.title' ) }
      width = { isNarrow ? '100%' : 420 }
      className = "sheet"
      footer = { (
        <div className = "sheet-foot">
          <Button onClick = { onClose } disabled = { isSubmitting }>{ t( 'common.cancel' ) }</Button>
          <Button type = "primary" htmlType = "submit" form = { FORM_ID } loading = { isSubmitting }>{ t( 'create.submit' ) }</Button>
        </div>
      ) }
    >
      <form id = { FORM_ID } className = "sheet-form" onSubmit = { handleSubmit } noValidate>
        { errorMessage && <Alert type = "error" showIcon message = { errorMessage } /> }

        <div className = "field">
          <label htmlFor = "new-request-item">{ t( 'create.item' ) }</label>
          <Select
            id = "new-request-item"
            size = "large"
            showSearch
            optionFilterProp = "label"
            value = { selectedId }
            onChange = { setItemId }
            status = { showErrors && errors.item ? 'error' : undefined }
            options = { items.map( ( row ) => ( { value: row.item_id, label: `[${ row.sku }] ${ row.name }` } ) ) }
          />
          { item && (
            <div className = "field-hint">
              { t( 'create.itemHint', {
                onHand: formatNumber( item.on_hand ),
                available: formatNumber( item.available_stock ),
                flags: openFlags === 0 ? t( 'create.flagsNone' ) : openFlags === 1 ? t( 'create.flagsOne' ) : t( 'create.flagsMany', { count: openFlags } )
              } ) }
            </div>
          ) }
          { fieldError( 'item' ) }
        </div>

        <div className = "field">
          <span className = "field-label" id = "new-request-type">{ t( 'create.type' ) }</span>
          <div className = "issue-options" role = "radiogroup" aria-labelledby = "new-request-type">
            { ISSUE_TYPES.map( ( type ) => (
              <button
                key = { type }
                type = "button"
                role = "radio"
                aria-checked = { issueType === type }
                className = { `issue-option${ issueType === type ? ' is-checked' : '' }` }
                onClick = { () => setIssueType( type ) }
              >
                <b>{ t( 'type.' + type ) }</b>
                <span>{ t( 'create.typeNote.' + type ) }</span>
              </button>
            ) ) }
          </div>
        </div>

        <div className = "field">
          <label htmlFor = "new-request-boxes">{ t( 'create.boxes' ) }</label>
          <div className = "boxes-row">
            <InputNumber
              id = "new-request-boxes"
              min = { 0 }
              max = { isDamaged && item ? item.on_hand : undefined }
              precision = { 0 }
              value = { boxes }
              onChange = { ( value ) => setBoxes( value ?? 0 ) }
              status = { showErrors && errors.boxes ? 'error' : undefined }
              className = "boxes-input"
            />
            <span className = "field-hint">
              { isDamaged
                ? t( 'create.boxesDamaged', { boxes: formatNumber( boxes || 0 ), onHand: formatNumber( item?.on_hand ?? 0 ) } )
                : t( 'create.boxesFlag' ) }
            </span>
          </div>
          { fieldError( 'boxes' ) }
        </div>

        <div className = "field">
          <label htmlFor = "new-request-content">{ t( 'create.content' ) }</label>
          <Input.TextArea
            id = "new-request-content"
            value = { content }
            onChange = { ( event ) => setContent( event.target.value ) }
            placeholder = { t( 'create.contentPlaceholder' ) }
            autoSize = {{ minRows: 3, maxRows: 8 }}
            status = { showErrors && errors.content ? 'error' : undefined }
          />
          { fieldError( 'content' ) }
        </div>
      </form>
    </Drawer>
  );
}
