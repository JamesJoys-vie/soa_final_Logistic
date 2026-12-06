export const VEHICLE_STATUS = {
  ARRIVING: { label: 'Arriving', color: 'blue' },
  WAITING_UNLOAD: { label: 'Waiting to unload', color: 'geekblue' },
  UNLOADING: { label: 'Unloading', color: 'purple' },
  IDLE: { label: 'Idle', color: 'green' },
  WAITING_LOAD: { label: 'Waiting to load', color: 'gold' },
  LOADING: { label: 'Loading', color: 'orange' },
  DEPARTED: { label: 'Departed', color: 'default' },
};

// The three display groups are three filters on one vehicle table.
export const VEHICLE_GROUPS = [
  { value: 'ALL', label: 'All' },
  { value: 'INBOUND', label: 'Inbound' },
  { value: 'IDLE', label: 'Idle at warehouse' },
  { value: 'OUTBOUND', label: 'Outbound' },
];
