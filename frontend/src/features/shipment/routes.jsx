import { ROLES } from './constants/roles';
import ApprovalInboxPage from './pages/ApprovalInboxPage';
import MyAssignmentsPage from './pages/MyAssignmentsPage';
import TripsPage from './pages/TripsPage';
import VehiclesPage from './pages/VehiclesPage';

const { MANAGER, AUTHORIZED_STAFF } = ROLES;

// The app shell uses roles to build the menu and guard routes by role.
// railItem: a page with no rail entry of its own, shown as that entry. /shipment/assign is the
// Vehicles page with the Assign drawer open, so a link to it still works.
export const shipmentRoutes = [
  { path: '/shipment/trips', label: 'Arrivals & departures', roles: [MANAGER], element: <TripsPage /> },
  { path: '/shipment/vehicles', label: 'Vehicles', roles: [MANAGER, AUTHORIZED_STAFF], element: <VehiclesPage /> },
  { path: '/shipment/assign', label: 'Assign goods', roles: [MANAGER, AUTHORIZED_STAFF], element: <VehiclesPage />, railItem: '/shipment/vehicles' },
  { path: '/shipment/approvals', label: 'Approval inbox', roles: [MANAGER], element: <ApprovalInboxPage /> },
  { path: '/shipment/my-assignments', label: 'My assignments', roles: [AUTHORIZED_STAFF], element: <MyAssignmentsPage /> },
];
