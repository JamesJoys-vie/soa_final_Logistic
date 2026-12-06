import React from 'react';

// One-line page head: title, a muted meta text, controls next to the title, actions on the right
export default function PageHead( { title, meta, children, actions } ) {

  return (
    <div className = "page-head">
      <h1 className = "page-head-title">{ title }</h1>
      { meta && <span className = "page-head-meta">{ meta }</span> }
      { children }
      <span className = "page-head-spacer" />
      { actions }
    </div>
  );
}
