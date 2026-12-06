import { Segmented } from 'antd';
import { useState } from 'react';
import PageHead from '../../../components/PageHead';
import ResponsiveTable, { Meta, MobileRow } from '../../../components/ResponsiveTable';
import StatusDot from '../../../components/StatusDot';
import GoodsPopover from '../components/GoodsPopover';
import LoadError from '../components/LoadError';
import { useShipment } from '../context/ShipmentContext';
import { useItems } from '../hooks/useItems';
import { usePolling } from '../hooks/usePolling';
import { exactTime, formatTime, totalBoxes } from '../utils/format';

const DIRECTIONS = [
  { value: 'IN', label: 'Inbound' },
  { value: 'OUT', label: 'Outbound' },
];

const OPEN_LABEL = { IN: 'Not unloaded yet', OUT: 'Not departed yet' };
const CLOSED_LABEL = { IN: 'Unloaded', OUT: 'Departed' };

/** Managers follow inbound / outbound trips and the goods on each trip. Open trips first. */
export default function TripsPage() {
  const { shipment } = useShipment();
  const { nameOf } = useItems();
  const [direction, setDirection] = useState('IN');
  // Both directions at once, so the switch shows counts and changes instantly
  const { data, error } = usePolling(() => shipment.listTrips(), 5000);

  const ofDirection = (value) => (data ?? []).filter((trip) => trip.direction === value);
  const trips = ofDirection(direction)
    .slice()
    .sort((a, b) => (Boolean(a.closed_at) - Boolean(b.closed_at)) || b.id - a.id);
  const openCount = trips.filter((trip) => !trip.closed_at).length;

  const state = (trip) => (trip.closed_at
    ? <StatusDot tone="ok" title={exactTime(trip.closed_at)}>{CLOSED_LABEL[direction]} · {formatTime(trip.closed_at)}</StatusDot>
    : <StatusDot tone="open">{OPEN_LABEL[direction]}</StatusDot>);

  // Narrow screens: trip, truck and boxes on top; driver, destination and state below
  const mobileRow = (trip) => (
    <MobileRow
      title={<><span className="mono">#{trip.id}</span> <span className="plate">{trip.plate}</span></>}
      value={<span className="num is-strong">{totalBoxes(trip.lines)}</span>}
      sub={(
        <Meta>
          {trip.driver_name}
          {trip.destination && `→ ${trip.destination}`}
          {state(trip)}
        </Meta>
      )}
      action={<GoodsPopover lines={trip.lines} nameOf={nameOf} title={`Trip #${trip.id}`} />}
    />
  );

  return (
    <div className="page">
      <PageHead title="Trips" meta={data && `${openCount} open`}>
        <Segmented
          size="small"
          value={direction}
          onChange={setDirection}
          options={DIRECTIONS.map((item) => ({
            value: item.value,
            label: <span>{item.label}<span className="seg-count">{ofDirection(item.value).length}</span></span>,
          }))}
        />
      </PageHead>

      <LoadError error={error} />

      <ResponsiveTable
        mobileRow={mobileRow}
        className="dense-table"
        size="small"
        rowKey="id"
        loading={!data && !error}
        dataSource={trips}
        pagination={false}
        scroll={trips?.length ? { x: 'max-content' } : undefined}
        locale={{ emptyText: direction === 'IN' ? 'No inbound trips' : 'No outbound trips' }}
        columns={[
          { title: 'Trip', dataIndex: 'id', width: 56, render: (id) => <span className="mono">{id}</span> },
          { title: 'Truck', dataIndex: 'plate', render: (plate) => <span className="plate">{plate}</span> },
          { title: 'Driver', dataIndex: 'driver_name' },
          ...(direction === 'OUT' ? [{ title: 'Destination', dataIndex: 'destination' }] : []),
          { title: 'Items', key: 'items', render: (_, trip) => <GoodsPopover lines={trip.lines} nameOf={nameOf} title={`Trip #${trip.id}`} /> },
          { title: 'Boxes', key: 'boxes', align: 'right', render: (_, trip) => <span className="num is-strong">{totalBoxes(trip.lines)}</span> },
          {
            title: 'State',
            key: 'state',
            render: (_, trip) => state(trip),
          },
        ]}
      />
    </div>
  );
}
