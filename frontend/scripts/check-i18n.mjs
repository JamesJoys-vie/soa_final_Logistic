// Checks that every literal t( '...' ) key exists in src/i18n/strings.js, and that no emoji remain
import fs from 'fs';
import path from 'path';
import { STRING_KEYS } from '../src/i18n/strings.js';

const srcDir = path.resolve( 'src' );
const files = [];
function walk( dir ) {
  for ( const name of fs.readdirSync( dir ) ) {
    const full = path.join( dir, name );
    if ( fs.statSync( full ).isDirectory() ) walk( full );
    else if ( /\.(jsx?|css)$/.test( name ) ) files.push( full );
  }
}
walk( srcDir );

const keys = new Set( STRING_KEYS );
let problems = 0;

// 1. Literal keys used via t( '...' )
const used = new Set();
const dynamicPrefixes = [ 'status.', 'type.', 'movement.', 'action.', 'error.', 'role.' ];
for ( const f of files.filter( ( x ) => x.endsWith( '.jsx' ) ) ) {
  const text = fs.readFileSync( f, 'utf8' );
  for ( const m of text.matchAll( /\bt\(\s*['"`]([^'"`$]+)['"`]/g ) ) used.add( m[ 1 ] );
}
for ( const k of used ) {
  if ( dynamicPrefixes.some( ( p ) => k === p ) ) continue;
  if ( !keys.has( k ) ) { console.log( 'UNKNOWN KEY:', k ); problems++; }
}

// 2. Leftover emoji
const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{23F0}-\u{23F3}\u{FE0F}]/u;
for ( const f of files ) {
  fs.readFileSync( f, 'utf8' ).split( '\n' ).forEach( ( line, i ) => {
    if ( emojiRegex.test( line ) ) { console.log( 'EMOJI:', path.relative( srcDir, f ), i + 1, line.trim().slice( 0, 60 ) ); problems++; }
  } );
}

console.log( problems === 0 ? 'OK: no problems' : `${ problems } problem(s)` );
