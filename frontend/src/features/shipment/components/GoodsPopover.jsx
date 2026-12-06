import ItemListPopover from '../../../components/ItemListPopover';
import { plural } from '../utils/format';

/** "3 items" button that lists the goods of a trip or assignment. */
export default function GoodsPopover({ lines, nameOf, title = 'Goods' }) {
  return (
    <ItemListPopover
      lines={lines.map((line) => ({ key: line.item_id, item_id: line.item_id, label: nameOf(line.item_id), boxes: line.boxes }))}
      countLabel={plural(lines.length, 'item')}
      title={title}
      boxUnit="boxes"
    />
  );
}
