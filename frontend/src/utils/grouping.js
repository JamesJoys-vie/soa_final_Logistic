// Merge consecutive rows of the same trip / request (one row per item) into one.
// - keyFields: fields that must match to count as the same group
// Each group keeps the first row's fields plus ids, lines and total boxes
export const groupRows = ( rows, keyFields ) => {
  const groups = [];
  rows.forEach( ( row ) => {
    const last = groups[ groups.length - 1 ];
    const sameEvent = last && keyFields.every( ( field ) => last[ field ] === row[ field ] );

    if ( sameEvent ) {
      last.ids.push( row.id );
      last.lines.push( row );
      last.boxes += row.boxes || 0;
    } else {
      groups.push( { ...row, key: row.id, ids: [ row.id ], lines: [ row ], boxes: row.boxes || 0 } );
    }
  } );
  return groups;
};

// ID label: "#5" for one row, "#1 – #5" for a group
export const formatIdRange = ( ids ) => {
  const minId = Math.min( ...ids );
  const maxId = Math.max( ...ids );
  return minId === maxId ? `#${ minId }` : `#${ minId } – #${ maxId }`;
};
