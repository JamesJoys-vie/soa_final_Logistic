// UI text (English). Usage: t( 'nav.inventory' ) or t( 'inventory.showing', { shown: 3, total: 10 } )
const strings = {
  // Brand and navigation
  'brand.name': 'Logistics Warehouse',
  'brand.sub': 'District & Ward Warehouse Management',
  'nav.inventory': 'Inventory',
  'nav.requests': 'Requests',
  'nav.shipment.trips': 'Arrivals & departures',
  'nav.shipment.vehicles': 'Vehicles',
  'nav.shipment.assign': 'Assign goods',
  'nav.shipment.approvals': 'Approval inbox',
  'nav.shipment.my-assignments': 'My assignments',
  'nav.logout': 'Sign out',
  'login.title': 'Sign in',
  'login.subtitle': 'Use the account your warehouse manager gave you',
  'login.username': 'Username',
  'login.password': 'Password',
  'login.usernameRequired': 'Enter your username',
  'login.passwordRequired': 'Enter your password',
  'login.submit': 'Sign in',
  'role.label': 'Role',
  'role.MANAGER': 'Warehouse Manager',
  'role.STAFF': 'Warehouse Staff',
  'role.AUTHORIZED_STAFF': 'Authorized Staff',
  'role.MANAGER.desc': 'View and decide all requests',
  'role.STAFF.desc': 'Create and track your own requests',
  'role.AUTHORIZED_STAFF.desc': 'Same permissions as warehouse staff',

  // Common
  'common.refresh': 'Refresh',
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.boxUnit': 'boxes',

  // Inventory KPI cards
  'kpi.onHand': 'On hand',
  'kpi.onHandNote': 'Boxes currently in the warehouse',
  'kpi.incoming': 'Incoming',
  'kpi.incomingNote': 'On arriving trucks, not unloaded yet',
  'kpi.allocated': 'Allocated',
  'kpi.allocatedNote': 'Outbound trucks not yet departed',
  'kpi.reserved': 'Reserved',
  'kpi.reservedNote': 'Temporarily held, awaiting approval',
  'kpi.projected': 'Projected stock',
  'kpi.projectedNote': '= On hand + Incoming - Allocated',
  'kpi.available': 'Available to assign',
  'kpi.availableNote': '= On hand - Allocated - Reserved',

  // Inventory page
  'inventory.title': 'Inventory Management',
  'inventory.subtitle': 'Track on-hand, incoming, allocated and projected stock (unit: boxes)',
  'inventory.reportIssue': 'Report item issue',
  'inventory.tabStock': 'Stock table',
  'inventory.tabMovements': 'Inbound / outbound log',
  'inventory.tabFlags': 'Warning flags',
  'inventory.search': 'Search by SKU or item name...',
  'inventory.allCategories': 'All categories',
  'inventory.showing': 'Showing {shown} / {total} items',
  'inventory.loading': 'Loading inventory data...',
  'inventory.empty': 'No matching items found',
  'inventory.reportRow': 'Report issue',

  // Table columns
  'col.id': 'ID',
  'col.sku': 'SKU',
  'col.name': 'Warranty item',
  'col.category': 'Category',
  'col.onHand': 'On hand',
  'col.incoming': 'Incoming (+)',
  'col.allocated': 'Allocated (-)',
  'col.reserved': 'Reserved (-)',
  'col.projected': 'Projected',
  'col.available': 'Available',
  'col.action': 'Action',
  'col.item': 'Item',
  'col.movementType': 'Movement type',
  'col.boxes': 'Boxes',
  'col.refSource': 'Reference source',
  'col.refCode': 'Reference code',
  'col.time': 'Time',
  'col.flagItem': 'Flagged item',
  'col.flagType': 'Flag type',
  'col.fromRequest': 'From request',
  'col.requestId': 'Request ID',
  'col.product': 'Related item',
  'col.type': 'Issue type',
  'col.content': 'Description',
  'col.status': 'Status',
  'col.deadline': 'Suspend deadline',
  'col.response': 'Manager response',
  'col.createdBy': 'Created by',

  // Stock movements
  'movement.RECEIPT': 'Inbound (truck unloaded)',
  'movement.DEPARTURE': 'Outbound (truck departed)',
  'movement.DAMAGE_WRITE_OFF': 'Damage write-off',
  'movement.ADJUSTMENT': 'Adjustment',
  'movement.empty': 'No inbound / outbound movements yet',
  'movement.itemCount': '{count} items',
  'movement.itemCountOne': '1 item',
  'movement.itemListTitle': 'Items in this movement',
  'flags.empty': 'No items are currently flagged',
  'flags.requestRef': 'Request #{id}',
  'flags.itemListTitle': 'Flagged items',

  // Requests page
  'requests.title': 'Handling Requests',
  'requests.subtitle': 'Pending, Suspended (4-hour limit, auto-reject), Approved or Rejected',
  'requests.create': 'New request',
  'requests.loading': 'Loading requests...',
  'requests.empty': 'No handling requests yet',
  'requests.noResponse': 'None yet',
  'requests.viewingAs': 'Viewing as',
  'requests.viewManager': 'Warehouse Manager (view and decide all)',
  'requests.viewStaff': 'Staff ({name})',
  'reqkpi.pending': 'Pending',
  'reqkpi.pendingNote': 'Newly submitted requests',
  'reqkpi.suspended': 'Suspended',
  'reqkpi.suspendedNote': '4-hour countdown running',
  'reqkpi.approved': 'Approved',
  'reqkpi.approvedNote': 'Stock adjusted / item flagged',
  'reqkpi.rejected': 'Rejected',
  'reqkpi.rejectedNote': 'Including auto-rejected',
  'filter.allStatus': 'All statuses',
  'filter.allType': 'All issue types',

  // Status and request types
  'status.PENDING': 'Pending',
  'status.SUSPENDED': 'Suspended (4h)',
  'status.APPROVED': 'Approved',
  'status.REJECTED': 'Rejected',
  'status.autoTag': '(Auto)',
  'type.DAMAGED': 'Damaged',
  'type.SLOW_MOVING': 'Slow moving',
  'type.NO_OUTBOUND': 'No outbound trip',
  'type.OTHER': 'Other',
  'type.DAMAGED.long': 'Damaged goods (write off or destroy)',
  'type.SLOW_MOVING.long': 'Slow-moving goods (flag / recount)',
  'type.NO_OUTBOUND.long': 'No outbound trip (check dispatching)',
  'type.OTHER.long': 'Other',

  // Action buttons
  'btn.history': 'History',
  'btn.suspend': 'Suspend',
  'btn.approve': 'Approve',
  'btn.reject': 'Reject',

  // Create request popup
  'create.title': 'Create handling request',
  'create.item': '1. Select item in warehouse',
  'create.type': '2. Issue type',
  'create.boxes': '3. Related boxes',
  'create.boxesHint': 'For Damaged requests: these boxes are deducted from on-hand stock once the Manager approves.',
  'create.content': '4. Issue description',
  'create.contentPlaceholder': 'Describe the location, signs of damage, packaging condition...',
  'create.submit': 'Submit request',
  'create.submitting': 'Submitting...',
  'create.errorContent': 'Please enter the issue description!',

  // Manager action popup
  'action.SUSPEND.title': 'Suspend request (4-hour limit)',
  'action.SUSPEND.button': 'Confirm suspend',
  'action.SUSPEND.label': 'Suspend note',
  'action.SUSPEND.placeholder': 'Reason for suspending (e.g. waiting for inspector feedback)...',
  'action.APPROVE.title': 'Approve request',
  'action.APPROVE.button': 'Confirm approval',
  'action.APPROVE.label': 'Handling instruction for staff',
  'action.APPROVE.placeholder': 'Required: enter the handling instruction for warehouse staff...',
  'action.REJECT.title': 'Reject request',
  'action.REJECT.button': 'Confirm rejection',
  'action.REJECT.label': 'Rejection reason',
  'action.REJECT.placeholder': 'Required: enter the reason for rejecting this request...',
  'action.infoId': 'Request ID',
  'action.infoItem': 'Item',
  'action.infoBoxes': 'Quantity',
  'action.infoContent': 'Issue description',
  'action.suspendRule': 'Rule: Suspended status lasts at most 4 hours. If no decision is made by then, the system auto-rejects it.',
  'action.approveEffect': 'Stock impact: approving a Damaged request automatically deducts {boxes} boxes from on-hand stock.',
  'action.required': '(Required)',
  'action.noteRequired': 'This action requires a specific instruction or reason!',
  'action.processing': 'Processing...',

  // History popup
  'history.title': 'Request #{id} history',
  'history.item': 'Item',
  'history.type': 'Type',
  'history.creator': 'Created by',
  'history.createdAt': 'Created at',
  'history.content': 'Issue description',
  'history.steps': 'Status transitions',
  'history.empty': 'No history data yet',
  'history.performedBy': 'Performed by',
  'history.created': 'Created',

  // Countdown
  'countdown.expired': 'Expired, auto-rejecting...',
  'countdown.calculating': 'Calculating...',


  // Notifications
  'toast.created': 'Request created successfully (status: Pending)',
  'toast.updated': 'Request status updated successfully',
  'toast.reported': 'Request sent to the Manager',

  // Errors
  'error.loadInventory': 'Cannot connect to Inventory Service (port 8002)',
  'error.loadRequests': 'Cannot connect to Request Service (port 8004)',
  'error.network': 'Server connection error',
  'error.validation': 'Submitted data is invalid',
  'error.ALREADY_FINALIZED': 'This request is already finalized (Approved / Rejected) and cannot be changed',
  'error.INVALID_STATE_TRANSITION': 'Only Pending requests can be suspended',
  'error.REQUEST_NOT_FOUND': 'Request not found',
  'error.INVENTORY_SERVICE_ERROR': 'Inventory Service refused the stock adjustment',
  'error.INVENTORY_SERVICE_UNREACHABLE': 'Cannot reach Inventory Service, request is not finished yet',
  'error.UNAUTHORIZED': 'You need to sign in to do this',
  'error.FORBIDDEN': 'You do not have permission to do this',
  'error.INVALID_CREDENTIALS': 'Wrong username or password'
};

// Unknown keys return the key itself so they're easy to spot
export function t( key, params = {} ) {
  let text = strings[ key ];
  if ( text === undefined ) {
    return key;
  }
  Object.keys( params ).forEach( ( name ) => {
    text = text.replace( `{${ name }}`, params[ name ] );
  } );
  return text;
}

export const STRING_KEYS = Object.keys( strings );
