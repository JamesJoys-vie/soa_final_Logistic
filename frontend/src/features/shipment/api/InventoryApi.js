import { BaseApi } from './BaseApi';

/** Reads Inventory's item catalogue to show names; Shipment only keeps item_id. */
export class InventoryApi extends BaseApi {
  constructor(http) {
    super(http, '/inventory');
  }

  listItems() {
    return this.request('get', '/items');
  }

  /** Stock per item with available_stock: the Assign drawer checks lines against it as you type. */
  listStock() {
    return this.request('get', '/stock');
  }
}
