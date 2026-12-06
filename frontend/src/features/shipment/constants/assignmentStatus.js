// tone: the shell's StatusDot colour
export const ASSIGNMENT_STATUS = {
  PENDING: { label: 'Awaiting confirmation', tone: 'open' },
  CONFIRMED: { label: 'Confirmed', tone: 'ok' },
  REJECTED: { label: 'Rejected', tone: 'bad' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'idle' },
  AUTO_APPROVED: { label: 'Auto-approved', tone: 'warn' },
};

export const APPROVAL_TYPE = { MANUAL: 'Manager approval', TIMEOUT: 'Timed out' };
