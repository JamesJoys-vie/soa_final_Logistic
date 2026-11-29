import { shipmentRoutes } from '../features/shipment';

const ALL_ROLES = [ 'MANAGER', 'AUTHORIZED_STAFF', 'STAFF' ];

// Trang của Hiệu: mọi vai trò đã đăng nhập đều xem được (Gateway cũng chỉ yêu cầu đăng nhập)
export const corePages = [
  { path: '/inventory', labelKey: 'nav.inventory', roles: ALL_ROLES },
  { path: '/requests', labelKey: 'nav.requests', roles: ALL_ROLES }
];

// Trang Shipment của Bính mà vai trò này được vào (vai trò khai báo trong routes.jsx của Bính)
export function shipmentRoutesFor( role ) {
  return shipmentRoutes.filter( ( route ) => route.roles.includes( role ) );
}

// Menu theo vai trò lấy từ token. Nhãn Shipment dịch theo đường dẫn, chưa có bản dịch thì dùng nhãn của Bính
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
