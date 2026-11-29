from typing import Optional, Tuple

from fastapi import Header, HTTPException, status

# Ba vai trò hợp lệ, trùng với Role của Gateway và Auth Service
VALID_ROLES = {"MANAGER", "AUTHORIZED_STAFF", "STAFF"}


def require_user(
    x_user_name: Optional[str] = Header(None),
    x_user_role: Optional[str] = Header(None)
) -> Tuple[str, str]:
    """Bắt buộc có người dùng hợp lệ trong Header do Gateway gắn sau khi kiểm tra JWT.

    Thiếu Header, Header rỗng hoặc vai trò lạ đều trả 401, để ai gọi thẳng vào cổng 8002
    mà không qua Gateway cũng không đọc được dữ liệu tồn kho. /internal/* dùng khóa dịch vụ riêng.
    """
    username = (x_user_name or "").strip()
    role = (x_user_role or "").strip()
    if not username or role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"code": "UNAUTHORIZED", "message": "Thiếu hoặc sai thông tin người dùng (X-User-Name, X-User-Role)"}
        )
    return username, role
