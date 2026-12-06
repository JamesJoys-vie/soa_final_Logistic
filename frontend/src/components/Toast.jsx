import React, { useEffect } from 'react';

// Corner toast, auto-hides after 3 seconds
export default function Toast({ message, onClose }) {

  useEffect( () => {
    if ( !message ) return;

    const timer = setTimeout( onClose, 3000 );
    return () => clearTimeout( timer );
  }, [ message ] );

  if ( !message ) return null;

  return <div className = "toast-message">{ message }</div>;
}
