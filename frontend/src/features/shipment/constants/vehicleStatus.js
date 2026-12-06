// tone: the shell's StatusDot colour. The order of the keys is the truck's 7-step route.
export const VEHICLE_STATUS = {
  ARRIVING: { label: 'Arriving', tone: 'open' },
  WAITING_UNLOAD: { label: 'Waiting to unload', tone: 'open' },
  UNLOADING: { label: 'Unloading', tone: 'open' },
  IDLE: { label: 'Idle', tone: 'ok' },
  WAITING_LOAD: { label: 'Waiting to load', tone: 'warn' },
  LOADING: { label: 'Loading', tone: 'warn' },
  DEPARTED: { label: 'Departed', tone: 'idle' },
};

export const VEHICLE_STEPS = Object.keys(VEHICLE_STATUS);

// What a move does to stock, said in the confirmation (the two moves that call Inventory)
export const MOVE_EFFECT = {
  IDLE: 'The goods enter On hand now.',
  DEPARTED: 'The goods leave On hand now.',
};

// The three display groups: board columns, and filters in the table view
export const VEHICLE_GROUPS = [
  { value: 'INBOUND', label: 'Inbound', direction: 'IN' },
  { value: 'IDLE', label: 'Idle at warehouse' },
  { value: 'OUTBOUND', label: 'Outbound', direction: 'OUT' },
];
