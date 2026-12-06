import React from 'react';
import { Spin, Table } from 'antd';
import { useNarrowScreen } from '../app/useNarrowScreen';

// One two-line row for narrow screens (docs/wireframes, frame 11):
// the name and key number on top, codes and secondary numbers below; action sits on the right of both lines
export function MobileRow( { title, value, sub, subValue, action } ) {

  return (
    <>
      <div className = "mrow-main">
        <div className = "mrow-line">
          <span className = "mrow-title">{ title }</span>
          { value !== undefined && <span className = "mrow-value">{ value }</span> }
        </div>
        { ( sub || subValue ) && (
          <div className = "mrow-line mrow-sub">
            <span className = "mrow-sub-text">{ sub }</span>
            { subValue !== undefined && <span className = "mrow-sub-value">{ subValue }</span> }
          </div>
        ) }
      </div>
      { action && <div className = "mrow-action">{ action }</div> }
    </>
  );
}

// Short facts on one line, separated by dots; empty parts are left out
export function Meta( { children } ) {

  const parts = React.Children.toArray( children ).filter( Boolean );
  return (
    <span className = "mrow-meta">
      { parts.map( ( part, index ) => (
        <React.Fragment key = { index }>
          { index > 0 && <span className = "mrow-sep" aria-hidden = "true">·</span> }
          { part }
        </React.Fragment>
      ) ) }
    </span>
  );
}

// The rows in the order the table shows them by default (a column with defaultSortOrder)
const defaultSorted = ( columns, rows ) => {
  const column = columns.find( ( item ) => item.defaultSortOrder && typeof item.sorter === 'function' );
  if ( !column ) return rows;
  const direction = column.defaultSortOrder === 'descend' ? -1 : 1;
  return rows.slice().sort( ( a, b ) => direction * column.sorter( a, b ) );
};

// The dense table on wide screens; a list of two-line rows at 768px or less, so nothing scrolls sideways.
// Takes Ant Design Table props plus mobileRow( record ) => <MobileRow />.
// Row clicks (onRow), row classes, the empty text, loading and the footer carry over to the list.
export default function ResponsiveTable( { mobileRow, ...tableProps } ) {

  const isNarrow = useNarrowScreen();
  if ( !isNarrow ) return <Table { ...tableProps } />;

  const { dataSource = [], columns = [], rowKey = 'key', onRow, rowClassName, loading, locale, footer } = tableProps;
  const keyOf = ( record ) => ( typeof rowKey === 'function' ? rowKey( record ) : record[ rowKey ] );
  const rows = defaultSorted( columns, dataSource );

  if ( loading && rows.length === 0 ) {
    return <div className = "mobile-list is-empty"><Spin size = "small" /></div>;
  }
  if ( rows.length === 0 ) {
    return <div className = "mobile-list is-empty">{ locale?.emptyText }</div>;
  }

  return (
    <div className = "mobile-list">
      <ul>
        { rows.map( ( record, index ) => {
          const rowProps = onRow ? onRow( record, index ) : {};
          const extraClass = typeof rowClassName === 'function' ? rowClassName( record, index ) : rowClassName;
          return (
            <li key = { keyOf( record ) } { ...rowProps } className = { [ 'mrow', extraClass ].filter( Boolean ).join( ' ' ) }>
              { mobileRow( record ) }
            </li>
          );
        } ) }
      </ul>
      { footer && <div className = "mobile-list-foot">{ footer( rows ) }</div> }
    </div>
  );
}
