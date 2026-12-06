from typing import Annotated

from fastapi import APIRouter, Query

from app.domain.enums import VehicleStatus
from app.routers.deps import ContainerDep, ManagerOrAuthorizedStaff
from app.routers.responses import errors
from app.schemas.common import PositiveInt
from app.schemas.vehicle import VehicleOut, VehicleStatusIn

router = APIRouter(prefix="/vehicles", tags=["Vehicles"])


@router.get("", response_model=list[VehicleOut], responses=errors(),
            summary="Vehicle statuses (group is one of the three display groups)")
def list_vehicles(container: ContainerDep, _: ManagerOrAuthorizedStaff,
                  status: Annotated[list[VehicleStatus] | None, Query(description="Repeatable")] = None):
    return [VehicleOut.of(vehicle, pending_id) for vehicle, pending_id in container.vehicles.find(status)]


@router.patch("/{vehicle_id}/status", response_model=VehicleOut, responses=errors(404, 409, 502, 504),
              summary="Valid status transition (unloaded: stock in; departed: stock out)")
def change_status(vehicle_id: PositiveInt, body: VehicleStatusIn, container: ContainerDep,
                  user: ManagerOrAuthorizedStaff):
    return VehicleOut.of(container.vehicles.change_status(user, vehicle_id, body.status))
