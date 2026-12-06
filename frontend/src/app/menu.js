import {
  AppstoreOutlined,
  AuditOutlined,
  CarOutlined,
  FileTextOutlined,
  FlagOutlined,
  NodeIndexOutlined,
  ProfileOutlined,
  SwapOutlined
} from '@ant-design/icons';
import { shipmentRoutes } from '../features/shipment';
import { t } from '../i18n/strings';

const ALL_ROLES = [ 'MANAGER', 'AUTHORIZED_STAFF', 'STAFF' ];

// Rail groups. Core pages are open to every signed-in role; Shipment pages come from
// the Shipment module, which declares their roles (shipment/routes.jsx).
// badge: key into the counts from useNavBadges (shown when > 0)
const corePages = [
  { group: 'inventory', path: '/inventory', labelKey: 'nav.stock', icon: AppstoreOutlined, roles: ALL_ROLES },
  { group: 'inventory', path: '/inventory/movements', labelKey: 'nav.movements', icon: SwapOutlined, roles: ALL_ROLES },
  { group: 'inventory', path: '/inventory/flags', labelKey: 'nav.flags', icon: FlagOutlined, roles: ALL_ROLES, badge: 'flags' },
  { group: 'work', path: '/requests', labelKey: 'nav.requests', icon: FileTextOutlined, roles: ALL_ROLES, badge: 'requests' }
];

// The shell's own presentation for each Shipment route: icon and badge
const shipmentExtras = {
  '/shipment/vehicles': { icon: CarOutlined },
  '/shipment/trips': { icon: NodeIndexOutlined },
  '/shipment/approvals': { icon: AuditOutlined, badge: 'approvals' },
  '/shipment/my-assignments': { icon: ProfileOutlined, badge: 'myAssignments' }
};

// Rail order inside the Shipment group
const SHIPMENT_ORDER = [ '/shipment/vehicles', '/shipment/trips', '/shipment/approvals', '/shipment/my-assignments' ];

const GROUPS = [
  { key: 'inventory', labelKey: 'nav.group.inventory' },
  { key: 'work', labelKey: 'nav.group.work' },
  { key: 'shipment', labelKey: 'nav.group.shipment' }
];

// Shipment pages this role may open (roles declared in shipment/routes.jsx)
export function shipmentRoutesFor( role ) {
  return shipmentRoutes.filter( ( route ) => route.roles.includes( role ) );
}

// Label for a path: the string table first ('nav.shipment.trips'), else the module's own label
function labelFor( path, fallback ) {
  const key = 'nav' + path.replaceAll( '/', '.' );
  const label = t( key );
  return label === key ? fallback : label;
}

// Rail for the token's role: [ { key, label, items: [ { path, label, icon, badge } ] } ], empty groups dropped
export function menuFor( role ) {
  const core = corePages
    .filter( ( page ) => page.roles.includes( role ) )
    .map( ( page ) => ( { group: page.group, path: page.path, label: t( page.labelKey ), icon: page.icon, badge: page.badge } ) );

  const shipment = shipmentRoutesFor( role )
    .filter( ( route ) => !route.railItem )
    .sort( ( a, b ) => SHIPMENT_ORDER.indexOf( a.path ) - SHIPMENT_ORDER.indexOf( b.path ) )
    .map( ( route ) => ( {
      group: 'shipment',
      path: route.path,
      label: labelFor( route.path, route.label ),
      icon: shipmentExtras[ route.path ]?.icon ?? ProfileOutlined,
      badge: shipmentExtras[ route.path ]?.badge
    } ) );

  const pages = [ ...core, ...shipment ];
  return GROUPS
    .map( ( group ) => ( { key: group.key, label: t( group.labelKey ), items: pages.filter( ( page ) => page.group === group.key ) } ) )
    .filter( ( group ) => group.items.length > 0 );
}

// The rail entry for the current URL (longest matching path), with its group label for the breadcrumb.
// A route without a rail entry of its own counts as its railItem (/shipment/assign -> Vehicles).
export function findPage( menu, pathname ) {
  const alias = shipmentRoutes.find( ( route ) => route.railItem && route.path === pathname );
  if ( alias ) {
    pathname = alias.railItem;
  }
  let found = null;
  menu.forEach( ( group ) => group.items.forEach( ( item ) => {
    const matches = pathname === item.path || pathname.startsWith( item.path + '/' );
    if ( matches && ( !found || item.path.length > found.item.path.length ) ) {
      found = { group, item };
    }
  } ) );
  return found;
}
