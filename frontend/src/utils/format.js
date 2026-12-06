// Formatting helpers shared by the compact pages

// 2054 -> "2,054"
export const formatNumber = ( value ) => ( value || 0 ).toLocaleString( 'en-US' );

// 300 -> "+300", -4 -> "−4" (true minus sign), 0 -> "0"
export const formatSigned = ( value ) => {
  if ( value > 0 ) return `+${ formatNumber( value ) }`;
  if ( value < 0 ) return `−${ formatNumber( -value ) }`;
  return '0';
};

// The services store SQLite datetime('now'): "2026-12-06 05:28:29" in UTC, without a zone
export const parseServerTime = ( text ) => {
  if ( !text ) return null;
  const iso = text.includes( 'T' ) ? text : text.replace( ' ', 'T' );
  const date = new Date( /[zZ]|[+-]\d\d:?\d\d$/.test( iso ) ? iso : `${ iso }Z` );
  return Number.isNaN( date.getTime() ) ? null : date;
};

// Exact local time for tooltips: "Dec 6, 2026, 12:28:29 PM"
export const formatExactTime = ( date ) => ( date ? date.toLocaleString( 'en-US', {
  month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', second: '2-digit'
} ) : '' );

// "just now", "12 min ago", "3 h ago", then the date
export const formatRelativeTime = ( date, now = Date.now() ) => {
  if ( !date ) return '';
  const seconds = Math.max( 0, Math.round( ( now - date.getTime() ) / 1000 ) );
  if ( seconds < 45 ) return 'just now';
  const minutes = Math.round( seconds / 60 );
  if ( minutes < 60 ) return `${ minutes } min ago`;
  const hours = Math.round( minutes / 60 );
  if ( hours < 24 ) return `${ hours } h ago`;
  return date.toLocaleString( 'en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } );
};

// Download rows as a CSV file. columns: [ { title, value: ( row ) => any } ]
export const downloadCsv = ( filename, columns, rows ) => {
  const escape = ( cell ) => {
    const text = cell === null || cell === undefined ? '' : String( cell );
    return /[",\n]/.test( text ) ? `"${ text.replace( /"/g, '""' ) }"` : text;
  };
  const lines = [
    columns.map( ( column ) => escape( column.title ) ).join( ',' ),
    ...rows.map( ( row ) => columns.map( ( column ) => escape( column.value( row ) ) ).join( ',' ) )
  ];
  // BOM so Excel opens it as UTF-8
  const blob = new Blob( [ '﻿' + lines.join( '\r\n' ) ], { type: 'text/csv;charset=utf-8' } );
  const url = URL.createObjectURL( blob );
  const link = document.createElement( 'a' );
  link.href = url;
  link.download = filename;
  document.body.appendChild( link );
  link.click();
  link.remove();
  URL.revokeObjectURL( url );
};
