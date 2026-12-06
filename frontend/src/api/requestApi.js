import apiClient from './client';

// Via the API Gateway: /api/requests/* goes to the Request Service
const BASE_URL = '/requests';

export const requestApi = {
  // List requests (staff: own, manager: all)
  getRequests: async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.status) params.append('status', filters.status);
    if (filters.type) params.append('type', filters.type);
    
    const url = `${BASE_URL}?${params.toString()}`;
    const res = await apiClient.get(url);
    return res.data;
  },

  // Request details + history
  getRequestById: async (id) => {
    const res = await apiClient.get(`${BASE_URL}/${id}`);
    return res.data;
  },

  // Staff creates a request
  createRequest: async (payload) => {
    const res = await apiClient.post(BASE_URL, payload);
    return res.data;
  },

  // Manager suspends (4-hour deadline)
  suspendRequest: async (id, note) => {
    const res = await apiClient.post(`${BASE_URL}/${id}/suspend`, { note });
    return res.data;
  },

  // Manager approves (instruction / reason required)
  approveRequest: async (id, responseNote) => {
    const res = await apiClient.post(`${BASE_URL}/${id}/approve`, {
      response_note: responseNote
    });
    return res.data;
  },

  // Manager rejects (reason required)
  rejectRequest: async (id, responseNote) => {
    const res = await apiClient.post(`${BASE_URL}/${id}/reject`, {
      response_note: responseNote
    });
    return res.data;
  }
};
