// Phiên đăng nhập lưu trong localStorage: token JWT, thời điểm hết hạn và người dùng.
// Vai trò chỉ lấy từ phản hồi đăng nhập của Auth Service, người dùng không tự chọn được.
// (Gateway kiểm tra chữ ký JWT và tự gắn X-User-* cho các service, nên sửa localStorage cũng không đổi được quyền.)
const SESSION_KEY = 'auth_session';

// Khóa cũ của bản demo chọn vai trò, xóa đi để không còn dùng nhầm
const LEGACY_KEYS = [ 'user_role', 'username' ];

export function getSession() {
  try {
    const session = JSON.parse( localStorage.getItem( SESSION_KEY ) );
    if ( session?.token && session.user && Date.now() < session.expiresAt ) {
      return session;
    }
  } catch {
    // Dữ liệu hỏng: coi như chưa đăng nhập
  }
  localStorage.removeItem( SESSION_KEY );
  return null;
}

export function getToken() {
  return getSession()?.token ?? null;
}

// Nhận phản hồi POST /api/auth/login: { access_token, expires_in, user }
export function saveSession( { access_token, expires_in, user } ) {
  const session = {
    token: access_token,
    expiresAt: Date.now() + expires_in * 1000,
    user: { id: String( user.id ), username: user.username, fullName: user.full_name, role: user.role }
  };
  localStorage.setItem( SESSION_KEY, JSON.stringify( session ) );
  LEGACY_KEYS.forEach( ( key ) => localStorage.removeItem( key ) );
  return session;
}

export function clearSession() {
  localStorage.removeItem( SESSION_KEY );
}
