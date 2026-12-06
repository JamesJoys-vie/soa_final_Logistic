import { Card, Segmented, Table, Tag } from 'antd';
import { useEffect, useState } from 'react';
import LinesTable from '../components/LinesTable';
import LoadError from '../components/LoadError';
import { useShipment } from '../context/ShipmentContext';
import { useItems } from '../hooks/useItems';
import { usePolling } from '../hooks/usePolling';
import { formatTime, totalBoxes } from '../utils/format';

const DIRECTIONS = [
  { value: 'IN', label: 'Inbound trips (stock in)' },
  { value: 'OUT', label: 'Outbound trips (stock out)' },
];

const OPEN_LABEL = { IN: 'Not unloaded yet', OUT: 'Not departed yet' };
const CLOSED_LABEL = { IN: 'Unloaded', OUT: 'Departed' };

/** Managers follow inbound / outbound trips and the goods on each trip. */
export default function TripsPage() {
  const { shipment } = useShipment();
  const { nameOf } = useItems();
  const [direction, setDirection] = useState('IN');
  const { data, error, reload } = usePolling(() => shipment.listTrips(direction), 5000);
  useEffect(() => { reload(); }, [direction, reload]);
  const trips = data?.filter((trip) => trip.direction === direction);

  return (
    <Card title="Arrivals & departures" extra={<Segmented options={DIRECTIONS} value={direction} onChange={setDirection} />}>
      <LoadError error={error} />
      <Table
        rowKey="id"
        loading={!trips && !error}
        dataSource={trips}
        pagination={false}
        scroll={{ x: true }}
        expandable={{ expandedRowRender: (trip) => <LinesTable lines={trip.lines} nameOf={nameOf} /> }}
        columns={[
          { title: 'Trip', dataIndex: 'id' },
          { title: 'Plate', dataIndex: 'plate' },
          { title: 'Driver', dataIndex: 'driver_name' },
          ...(direction === 'OUT' ? [{ title: 'Destination', dataIndex: 'destination' }] : []),
          { title: 'Lines', dataIndex: 'lines', align: 'right', render: (lines) => lines.length },
          { title: 'Total boxes', dataIndex: 'lines', align: 'right', render: totalBoxes, key: 'boxes' },
          {
            title: 'State',
            dataIndex: 'closed_at',
            render: (closedAt) => (closedAt
              ? <Tag>{CLOSED_LABEL[direction]} {formatTime(closedAt)}</Tag>
              : <Tag color="processing">{OPEN_LABEL[direction]}</Tag>),
          },
        ]}
      />
    </Card>
  );
}
