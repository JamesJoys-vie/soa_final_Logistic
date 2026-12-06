import React from 'react';

// Status as a 7px dot next to plain text (replaces filled pills).
// tone: ok (done, in) | warn (waiting, out) | bad (rejected, damaged, short) | hold (suspended) | idle | open
export default function StatusDot( { tone = 'idle', title, children } ) {

  return (
    <span className = { `status-dot is-${ tone }` } title = { title }>
      { children }
    </span>
  );
}
