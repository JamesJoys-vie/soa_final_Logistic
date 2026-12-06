import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';

// Nút hiển thị số mặt hàng, bấm vào thì xổ ra danh sách mã mặt hàng
// - lines: danh sách dạng [ { key, item_id, label, boxes } ] (boxes không bắt buộc)
// - countLabel: chữ trên nút (vd: "3 mặt hàng")
// - title: tiêu đề của danh sách
// - boxUnit: đơn vị thùng
// Danh sách dùng position: fixed để không bị bảng (overflow) che mất
export default function ItemListPopover({ lines, countLabel, title, boxUnit }) {

  // 1. State đóng / mở và vị trí của danh sách
  const [ position, setPosition ] = useState( null );
  const buttonRef = useRef( null );
  const panelRef = useRef( null );
  const isOpen = position !== null;

  // 2. Bấm ra ngoài, nhấn Esc, cuộn trang hoặc đổi kích thước cửa sổ thì đóng
  useEffect( () => {
    if ( !isOpen ) return undefined;

    const close = () => setPosition( null );

    const handleClickOutside = ( event ) => {
      const insideButton = buttonRef.current && buttonRef.current.contains( event.target );
      const insidePanel = panelRef.current && panelRef.current.contains( event.target );
      if ( !insideButton && !insidePanel ) close();
    };

    const handleEscapeKey = ( event ) => {
      if ( event.key === 'Escape' ) close();
    };

    const handleScroll = ( event ) => {
      if ( panelRef.current && panelRef.current.contains( event.target ) ) return;
      close();
    };

    document.addEventListener( 'mousedown', handleClickOutside );
    document.addEventListener( 'keydown', handleEscapeKey );
    window.addEventListener( 'scroll', handleScroll, true );
    window.addEventListener( 'resize', close );

    return () => {
      document.removeEventListener( 'mousedown', handleClickOutside );
      document.removeEventListener( 'keydown', handleEscapeKey );
      window.removeEventListener( 'scroll', handleScroll, true );
      window.removeEventListener( 'resize', close );
    };
  }, [ isOpen ] );

  // 3. Bấm nút: tính vị trí ngay dưới nút rồi mở, bấm lần nữa thì đóng
  const handleToggle = () => {
    if ( isOpen ) {
      setPosition( null );
      return;
    }
    const rect = buttonRef.current.getBoundingClientRect();
    setPosition( { top: rect.bottom + 6, left: rect.left, anchorTop: rect.top, checked: false } );
  };

  // 4. Sau khi hiện: nếu tràn mép dưới thì lật lên trên nút, tràn mép phải thì dịch sang trái
  useLayoutEffect( () => {
    if ( !position || position.checked || !panelRef.current ) return;
    const panel = panelRef.current.getBoundingClientRect();
    let { top, left } = position;

    if ( panel.bottom > window.innerHeight - 8 && position.anchorTop - panel.height - 6 > 8 ) {
      top = position.anchorTop - panel.height - 6;
    }
    if ( panel.right > window.innerWidth - 8 ) {
      left = Math.max( 8, window.innerWidth - panel.width - 8 );
    }
    setPosition( { ...position, top, left, checked: true } );
  }, [ position ] );

  return (
    <>
      <button
        type = "button"
        ref = { buttonRef }
        className = { `item-count-trigger ${ isOpen ? 'is-open' : '' }` }
        onClick = { handleToggle }
        aria-haspopup = "true"
        aria-expanded = { isOpen }
      >
        <span>{ countLabel }</span>
        <span className = "dropdown-arrow" />
      </button>

      { isOpen && (
        <div
          ref = { panelRef }
          className = "item-list-popover"
          style = {{ top: position.top, left: position.left }}
        >
          <div className = "item-list-title">{ title }</div>
          <ul className = "item-list">
            { lines.map( ( line ) => (
              <li key = { line.key } className = "item-list-row">
                <span className = "item-list-id">#{ line.item_id }</span>
                <span className = "item-list-name">{ line.label }</span>
                { line.boxes !== undefined && (
                  <span className = "item-list-boxes">{ line.boxes } { boxUnit }</span>
                ) }
              </li>
            ) ) }
          </ul>
        </div>
      ) }
    </>
  );
}
