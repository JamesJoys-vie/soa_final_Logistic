"""Public auth endpoints."""
from fastapi import APIRouter

from app.core.errors import Unauthorized
from app.routers.deps import ContainerDep, SignedIn
from app.schemas.auth import ErrorOut, LoginIn, TokenOut, UserOut

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.post("/login", response_model=TokenOut, summary="Đăng nhập, nhận JWT",
             responses={400: {"model": ErrorOut}, 401: {"model": ErrorOut}})
def login(body: LoginIn, container: ContainerDep) -> TokenOut:
    try:
        token, user = container.auth.login(body.username, body.password)
    except Unauthorized:
        container.metrics.login(success=False)
        raise
    container.metrics.login(success=True)
    return TokenOut(access_token=token, expires_in=container.tokens.ttl_sec, user=UserOut.of(user))


@router.get("/me", response_model=UserOut, summary="Người dùng đang đăng nhập",
            responses={401: {"model": ErrorOut}})
def me(user: SignedIn, container: ContainerDep) -> UserOut:
    return UserOut.of(container.auth.me(user))
