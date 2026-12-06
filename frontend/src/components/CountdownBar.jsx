import React, { useEffect, useRef, useState } from 'react';
import { t } from '../i18n/strings';
import { formatExactTime, parseServerTime } from '../utils/format';

const SUSPEND_MS = 4 * 60 * 60 * 1000;
const URGENT_MS = 15 * 60 * 1000;

// "3:12:40"
const formatLeft = ( ms ) => {
  const total = Math.ceil( ms / 1000 );
  const hours = Math.floor( total / 3600 );
  const minutes = Math.floor( ( total % 3600 ) / 60 );
  const seconds = total % 60;
  return `${ hours }:${ String( minutes ).padStart( 2, '0' ) }:${ String( seconds ).padStart( 2, '0' ) }`;
};

// Time left to a suspend deadline with a thin bar of the 4-hour window; red in the last 15 minutes.
// onExpire runs once when it reaches zero (the service auto-rejects; the page reloads to show it)
export default function CountdownBar( { deadline, onExpire } ) {

  const target = parseServerTime( deadline )?.getTime();
  const [ now, setNow ] = useState( Date.now() );
  const expiredRef = useRef( false );

  useEffect( () => {
    expiredRef.current = false;
    const timer = setInterval( () => setNow( Date.now() ), 1000 );
    return () => clearInterval( timer );
  }, [ deadline ] );

  const left = target ? target - now : 0;

  useEffect( () => {
    if ( target && left <= 0 && !expiredRef.current ) {
      expiredRef.current = true;
      onExpire?.();
    }
  }, [ target, left <= 0 ] );

  if ( !target ) return <span className = "is-faint">—</span>;

  if ( left <= 0 ) {
    return <span className = "countdown is-urgent">{ t( 'countdown.expired' ) }</span>;
  }

  const share = Math.min( 100, ( left / SUSPEND_MS ) * 100 );
  return (
    <span className = { `countdown${ left <= URGENT_MS ? ' is-urgent' : '' }` } title = { t( 'countdown.until', { time: formatExactTime( new Date( target ) ) } ) }>
      <span className = "countdown-time num">{ formatLeft( left ) }</span>
      <span className = "countdown-bar"><i style = {{ width: `${ share }%` }} /></span>
    </span>
  );
}
