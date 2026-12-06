import { shipmentRoutes } from '../features/shipment';

const ALL_ROLES = [ 'MANAGER', 'AUTHORIZED_STAFF', 'STAFF' ];

// Core pages: open to every signed-in role
export const corePages = [
  { path: '/inventory', labelKey: 'nav.inventory', roles: ALL_ROLES },
  { path: '/requests', labelKey: 'nav.requests', roles: ALL_ROLES }
];

// Shipment pages this role may open (roles declared in shipment/routes.jsx)
export function shipmentRoutesFor( role ) {
  return shipmentRoutes.filter( ( route ) => route.roles.includes( role ) );
}

// Menu for the token's role. Shipment labels are translated by path, falling back to the route label
export function menuFor( role, t ) {
  const core = corePages
    .filter( ( page ) => page.roles.includes( role ) )
    .map( ( page ) => ( { path: page.path, label: t( page.labelKey ) } ) );

  const shipment = shipmentRoutesFor( role ).map( ( route ) => {
    const key = 'nav' + route.path.replaceAll( '/', '.' );
    const label = t( key );
    return { path: route.path, label: label === key ? route.label : label };
  } );

  return [ ...core, ...shipment ];
}
