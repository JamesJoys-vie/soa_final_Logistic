// Session in localStorage: JWT, expiry and user. The role comes only from the Auth Service login response;
// editing localStorage grants nothing since the Gateway verifies the JWT and sets X-User-* itself.
const SESSION_KEY = 'auth_session';

// Legacy key from the role-picker demo, removed so it isn't reused
const LEGACY_KEYS = [ 'user_role', 'username' ];

export function getSession() {
  try {
    const session = JSON.parse( localStorage.getItem( SESSION_KEY ) );
    if ( session?.token && session.user && Date.now() < session.expiresAt ) {
      return session;
    }
  } catch {
    // Corrupt data: treat as signed out
  }
  localStorage.removeItem( SESSION_KEY );
  return null;
}

export function getToken() {
  return getSession()?.token ?? null;
}

// Takes the POST /api/auth/login response: { access_token, expires_in, user }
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
