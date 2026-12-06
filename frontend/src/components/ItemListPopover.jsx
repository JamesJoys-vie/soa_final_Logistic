import React from 'react';
import { Popover } from 'antd';
import { DownOutlined } from '@ant-design/icons';

// Item-count button that opens the item list
// - lines: [ { key, item_id, label, boxes } ] (boxes optional)
// - countLabel: button text (e.g. "3 items"); title: list title; boxUnit: box unit label
export default function ItemListPopover( { lines, countLabel, title, boxUnit } ) {

  const content = (
    <ul className = "item-list">
      { lines.map( ( line ) => (
        <li key = { line.key } className = "item-list-row">
          <span className = "item-list-id">#{ line.item_id }</span>
          <span className = "item-list-name">{ line.label }</span>
          { line.boxes !== undefined && (
            <span className = "item-list-boxes">{ line.boxes } { boxUnit }</span>
          ) }
        </li>
      ) ) }
    </ul>
  );

  return (
    <Popover trigger = "click" placement = "bottomLeft" title = { title } content = { content } arrow = { false }>
      <button type = "button" className = "count-btn">
        { countLabel }
        <DownOutlined className = "count-btn-caret" />
      </button>
    </Popover>
  );
}
