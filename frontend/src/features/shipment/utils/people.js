import { ROLES } from '../constants/roles';

const ROLE_LABEL = { [ROLES.MANAGER]: 'manager', [ROLES.AUTHORIZED_STAFF]: 'authorized staff', [ROLES.STAFF]: 'staff' };

/** Shipment stores user ids only: "you", or "authorized staff (#2)". */
export const personLabel = (id, role, user) => {
  if (String(id) === String(user.id)) return 'you';
  return ROLE_LABEL[role] ? `${ROLE_LABEL[role]} (#${id})` : `user #${id}`;
};
