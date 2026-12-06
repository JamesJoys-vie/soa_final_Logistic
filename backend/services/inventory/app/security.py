from typing import Optional, Tuple

from fastapi import Header, HTTPException, status

# Valid roles, same as the Gateway and Auth Service
VALID_ROLES = {"MANAGER", "AUTHORIZED_STAFF", "STAFF"}


def require_user(
    x_user_name: Optional[str] = Header(None),
    x_user_role: Optional[str] = Header(None)
) -> Tuple[str, str]:
    """Require the X-User-* headers the Gateway sets from the JWT; missing/empty/unknown role -> 401.

    Blocks direct calls to port 8002 that bypass the Gateway. /internal/* uses the service key instead.
    """
    username = (x_user_name or "").strip()
    role = (x_user_role or "").strip()
    if not username or role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Missing or invalid user headers (X-User-Name, X-User-Role)"}
        )
    return username, role
