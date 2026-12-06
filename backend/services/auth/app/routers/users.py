"""User list for managers."""
from fastapi import APIRouter

from app.routers.deps import ContainerDep, Manager
from app.schemas.auth import ErrorOut, UserOut

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("", response_model=list[UserOut], summary="List users (manager only)",
            responses={401: {"model": ErrorOut}, 403: {"model": ErrorOut}})
def list_users(_: Manager, container: ContainerDep) -> list[UserOut]:
    return [UserOut.of(user) for user in container.auth.list_users()]
