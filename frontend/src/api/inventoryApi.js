import apiClient from './client';

// Via the API Gateway: /api/inventory/* goes to the Inventory Service
const BASE_URL = '/inventory';

export const inventoryApi = {
  // All items
  getItems: async () => {
    const res = await apiClient.get(`${BASE_URL}/items`);
    return res.data;
  },

  // Stock with projected and available
  getStock: async () => {
    const res = await apiClient.get(`${BASE_URL}/stock`);
    return res.data;
  },

  // Stock for one item
  getStockItem: async (itemId) => {
    const res = await apiClient.get(`${BASE_URL}/stock/${itemId}`);
    return res.data;
  },

  // Recent stock movements
  getMovements: async () => {
    const res = await apiClient.get(`${BASE_URL}/stock/movements`);
    return res.data;
  },

  // Flagged items
  getFlags: async () => {
    const res = await apiClient.get(`${BASE_URL}/stock/flags`);
    return res.data;
  }
};
