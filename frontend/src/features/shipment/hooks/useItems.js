import { useCallback, useEffect, useState } from 'react';
import { useShipment } from '../context/ShipmentContext';

/** Item catalogue from Inventory. If Inventory does not answer, item ids are shown. */
export function useItems() {
  const { inventory } = useShipment();
  const [items, setItems] = useState([]);

  useEffect(() => {
    inventory.listItems().then(setItems).catch(() => setItems([]));
  }, [inventory]);

  const itemOf = useCallback((id) => items.find((item) => item.id === id), [items]);
  const nameOf = useCallback((id) => itemOf(id)?.name ?? `Item #${id}`, [itemOf]);
  const skuOf = useCallback((id) => itemOf(id)?.sku ?? `#${id}`, [itemOf]);
  return { items, itemOf, nameOf, skuOf };
}
