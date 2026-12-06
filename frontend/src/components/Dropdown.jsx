import React, { useState, useEffect, useRef } from 'react';

// Custom dropdown replacing the native <select>
// - options: [ { value, label, description } ]
// - variant: 'dark' (navbar) | 'light' (filter bar) | 'form' (popup)
// - align: 'left' | 'right' (menu side)
export default function Dropdown({ value, options, onChange, label, variant = 'light', align = 'left', menuWidth }) {

  // 1. Open state and container ref
  const [ isOpen, setIsOpen ] = useState( false );
  const wrapperRef = useRef( null );

  // 2. Close on outside click or Esc
  useEffect( () => {
    const handleClickOutside = ( event ) => {
      if ( wrapperRef.current && !wrapperRef.current.contains( event.target ) ) {
        setIsOpen( false );
      }
    };

    const handleEscapeKey = ( event ) => {
      if ( event.key === 'Escape' ) {
        setIsOpen( false );
      }
    };

    document.addEventListener( 'mousedown', handleClickOutside );
    document.addEventListener( 'keydown', handleEscapeKey );

    return () => {
      document.removeEventListener( 'mousedown', handleClickOutside );
      document.removeEventListener( 'keydown', handleEscapeKey );
    };
  }, [] );

  // 3. Current option (compared as strings)
  const selectedOption = options.find( ( option ) => String( option.value ) === String( value ) ) || options[ 0 ];

  // 4. Notify the parent and close on select
  const handleSelectOption = ( optionValue ) => {
    onChange( optionValue );
    setIsOpen( false );
  };

  return (
    <div className = { `dropdown dropdown-${ variant }` } ref = { wrapperRef }>

      {/* Trigger showing the current option */}
      <button
        type = "button"
        className = { `dropdown-trigger ${ isOpen ? 'is-open' : '' }` }
        onClick = { () => setIsOpen( !isOpen ) }
        aria-haspopup = "listbox"
        aria-expanded = { isOpen }
      >
        { label && <span className = "dropdown-label">{ label }:</span> }
        <span className = "dropdown-value">{ selectedOption ? selectedOption.label : '' }</span>
        <span className = "dropdown-arrow" />
      </button>

      {/* Options */}
      { isOpen && (
        <ul
          className = { `dropdown-menu menu-align-${ align }` }
          role = "listbox"
          style = { menuWidth ? { minWidth: menuWidth } : undefined }
        >
          { options.map( ( option ) => {
            const isSelected = selectedOption && String( option.value ) === String( selectedOption.value );

            return (
              <li
                key = { option.value }
                role = "option"
                aria-selected = { isSelected }
                className = { `dropdown-option ${ isSelected ? 'is-selected' : '' }` }
                onClick = { () => handleSelectOption( option.value ) }
              >
                <span>{ option.label }</span>
                { option.description && (
                  <span className = "dropdown-option-desc">{ option.description }</span>
                ) }
              </li>
            );
          } ) }
        </ul>
      ) }
    </div>
  );
}
