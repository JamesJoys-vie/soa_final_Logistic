export const ASSIGNMENT_STATUS = {
  PENDING: { label: 'Awaiting confirmation', color: 'processing' },
  CONFIRMED: { label: 'Confirmed', color: 'success' },
  REJECTED: { label: 'Rejected', color: 'error' },
  WITHDRAWN: { label: 'Withdrawn', color: 'default' },
  AUTO_APPROVED: { label: 'Auto-approved', color: 'warning' },
};

export const APPROVAL_TYPE = { MANUAL: 'Manager approval', TIMEOUT: 'Timed out' };
