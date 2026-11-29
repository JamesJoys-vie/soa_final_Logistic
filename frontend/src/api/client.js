import axios from 'axios';
import { clearSession, getToken } from '../auth/session';

// Axios client dùng chung cho mọi trang (Tồn kho, Yêu cầu và module Shipment của Bính).
// Mọi lời gọi đi qua API Gateway tại '/api': cùng địa chỉ với trang web, nên chạy được cả khi
// Gateway phục vụ bản build và khi mở qua ngrok. Gateway kiểm tra JWT rồi chuyển tiếp tới từng service.
const apiClient = axios.create({
  baseURL: '/api',
  // Dài hơn thời gian chờ của Gateway (10 giây), để lỗi 504 của Gateway về tới trang thay vì lỗi timeout của trình duyệt
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json'
  }
});

// AuthProvider đăng ký hàm này để đưa người dùng về trang đăng nhập khi token hết hạn hoặc không hợp lệ
let onUnauthorized = null;

export function setUnauthorizedHandler( handler ) {
  onUnauthorized = handler;
}

// Mỗi request gửi kèm token đăng nhập và ngôn ngữ hiện tại
apiClient.interceptors.request.use( ( config ) => {
  const token = getToken();
  if ( token ) {
    config.headers.Authorization = `Bearer ${ token }`;
  }
  config.headers[ 'Accept-Language' ] = localStorage.getItem( 'language' ) || 'vi';
  return config;
} );

// 401 (trừ khi đang đăng nhập sai mật khẩu): xóa phiên và quay về trang đăng nhập
apiClient.interceptors.response.use( ( response ) => response, ( error ) => {
  const isLoginCall = error.config?.url === '/auth/login';
  if ( error.response?.status === 401 && !isLoginCall ) {
    clearSession();
    onUnauthorized?.();
  }
  return Promise.reject( error );
} );

export default apiClient;
