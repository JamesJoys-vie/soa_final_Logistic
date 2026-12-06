import React, { useState, useEffect } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

// Countdown to the 4-hour suspend deadline (ticks every second)
export default function CountdownTimer({ deadline, onExpire }) {

  const { t } = useLanguage();

  // Time left
  const [ timeLeft, setTimeLeft ] = useState( null );

  useEffect( () => {
    if ( !deadline ) return;

    // Time from now to the deadline
    const calculateTimeRemaining = () => {
      // SQLite timestamp like "2026-11-27 01:00:00" (UTC)
      const formattedDate = deadline.replace( ' ', 'T' ) + ( deadline.includes( 'Z' ) ? '' : 'Z' );
      const targetTime = new Date( formattedDate ).getTime();
      const currentTime = new Date().getTime();
      const differenceMs = targetTime - currentTime;

      // Expired
      if ( differenceMs <= 0 ) {
        setTimeLeft( 0 );
        if ( onExpire ) {
          onExpire();
        }
        return;
      }

      const totalSeconds = Math.floor( differenceMs / 1000 );
      const hours = Math.floor( totalSeconds / 3600 );
      const minutes = Math.floor( ( totalSeconds % 3600 ) / 60 );
      const seconds = totalSeconds % 60;

      setTimeLeft({ hours, minutes, seconds, totalSeconds });
    };

    calculateTimeRemaining();
    const timerInterval = setInterval( calculateTimeRemaining, 1000 );

    return () => clearInterval( timerInterval );
  }, [ deadline ] );

  if ( !deadline ) {
    return <span>-</span>;
  }

  if ( timeLeft === 0 ) {
    return <span style = {{ color: '#dc2626', fontWeight: 700, fontSize: '12px' }}>{ t( 'countdown.expired' ) }</span>;
  }

  if ( !timeLeft ) {
    return <span>{ t( 'countdown.calculating' ) }</span>;
  }

  // Red under 1 hour
  const isUrgent = timeLeft.totalSeconds < 3600;

  return (
    <div className = { `countdown-box ${ isUrgent ? 'urgent' : 'normal' }` }>
      <span>
        { String( timeLeft.hours ).padStart( 2, '0' ) }:
        { String( timeLeft.minutes ).padStart( 2, '0' ) }:
        { String( timeLeft.seconds ).padStart( 2, '0' ) }
      </span>
    </div>
  );
}
