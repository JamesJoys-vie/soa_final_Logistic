import { PlusOutlined } from '@ant-design/icons';
import { Button, Popconfirm, Segmented } from 'antd';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import PageHead from '../../../components/PageHead';
import ResponsiveTable, { Meta, MobileRow } from '../../../components/ResponsiveTable';
import StatusDot from '../../../components/StatusDot';
import Toast from '../../../components/Toast';
import AssignDrawer from '../components/AssignDrawer';
import LoadError from '../components/LoadError';
import StatusTag from '../components/StatusTag';
import StepBar from '../components/StepBar';
import { ROLES } from '../constants/roles';
import { MOVE_EFFECT, VEHICLE_GROUPS, VEHICLE_STATUS } from '../constants/vehicleStatus';
import { useShipment } from '../context/ShipmentContext';
import { usePolling } from '../hooks/usePolling';
import { boxesLabel, plural, totalBoxes } from '../utils/format';

const ASSIGN_PATH = '/shipment/assign';
const VEHICLES_PATH = '/shipment/vehicles';
const VIEWS = [{ value: 'board', label: 'Board' }, { value: 'table', label: 'Table' }];

/**
 * Vehicles (docs/wireframes, frames 6 and 7): the three groups as board columns, or one table.
 * Only the next step is offered. /shipment/assign shows the same page with the Assign drawer open.
 */
export default function VehiclesPage() {
  const { shipment, user } = useShipment();
  const isManager = user.role === ROLES.MANAGER;
  const navigate = useNavigate();
  const { pathname, state: draft } = useLocation();
  const assignOpen = pathname === ASSIGN_PATH;

  // Board or table, remembered per user
  const viewKey = `vehicles_view:${user.id}`;
  const [view, setView] = useState(() => (localStorage.getItem(viewKey) === 'table' ? 'table' : 'board'));
  const changeView = (value) => {
    localStorage.setItem(viewKey, value);
    setView(value);
  };

  const [group, setGroup] = useState('ALL');
  const [movingId, setMovingId] = useState(null);
  const [toast, setToast] = useState('');

  // Trips (manager only) add the trip, destination and boxes to each truck
  const { data, error, reload } = usePolling(async () => {
    const [vehicles, trips] = await Promise.all([
      shipment.listVehicles(),
      isManager ? shipment.listTrips().catch(() => []) : [],
    ]);
    return { vehicles, trips };
  }, 3000);
  const vehicles = data?.vehicles;

  // The truck's current trip: the latest one in the direction of its group
  const tripOf = (vehicle) => {
    const direction = VEHICLE_GROUPS.find((item) => item.value === vehicle.group)?.direction;
    if (!direction) return null;
    return (data?.trips ?? [])
      .filter((trip) => trip.vehicle_id === vehicle.id && trip.direction === direction)
      .reduce((latest, trip) => (!latest || trip.id > latest.id ? trip : latest), null);
  };

  const moveToNext = async (vehicle) => {
    setMovingId(vehicle.id);
    try {
      await shipment.changeVehicleStatus(vehicle.id, vehicle.next_status);
      setToast(`${vehicle.plate}: ${VEHICLE_STATUS[vehicle.next_status].label}`);
    } catch (e) {
      setToast(e.message);
    }
    setMovingId(null);
    reload();
  };

  const openAssign = (vehicle) => navigate(ASSIGN_PATH, { state: vehicle ? { vehicle_id: vehicle.id } : null });
  const closeAssign = () => navigate(VEHICLES_PATH);

  const freeTrucks = vehicles?.filter((vehicle) => vehicle.status === 'IDLE' && !vehicle.pending_assignment_id) ?? [];

  const summary = (vehicle) => {
    const trip = tripOf(vehicle);
    const parts = [vehicle.driver_name];
    if (vehicle.group === 'IDLE') parts.push('empty');
    if (trip?.destination) parts.push(`→ ${trip.destination}`);
    else if (trip) parts.push(`Trip #${trip.id}`);
    if (trip) parts.push(boxesLabel(totalBoxes(trip.lines)));
    return parts.join(' · ');
  };

  // The one action a truck allows: its next step, Assign goods, or the assignment it waits on
  const action = (vehicle) => {
    if (vehicle.next_status) {
      const next = VEHICLE_STATUS[vehicle.next_status].label;
      return (
        <Popconfirm
          title={<>Move <b>{vehicle.plate}</b> to “{next}”?</>}
          description={MOVE_EFFECT[vehicle.next_status]}
          okText="Move"
          cancelText="Cancel"
          onConfirm={() => moveToNext(vehicle)}
        >
          <Button size="small" loading={movingId === vehicle.id}>→ {next}</Button>
        </Popconfirm>
      );
    }
    if (vehicle.status !== 'IDLE') return null;
    if (vehicle.pending_assignment_id) {
      return <StatusDot tone="open">Pending assignment #{vehicle.pending_assignment_id}</StatusDot>;
    }
    return <Button size="small" type="primary" onClick={() => openAssign(vehicle)}>Assign goods</Button>;
  };

  const board = (
    <div className="board">
      {VEHICLE_GROUPS.map((column) => {
        const trucks = vehicles?.filter((vehicle) => vehicle.group === column.value) ?? [];
        return (
          <section key={column.value} className="board-col" aria-label={column.label}>
            <h2 className="board-col-head">{column.label}<span className="board-count num">{trucks.length}</span></h2>
            {trucks.map((vehicle) => (
              <article key={vehicle.id} className={`truck-card${vehicle.status === 'DEPARTED' ? ' is-done' : ''}`}>
                <div className="truck-card-top">
                  <span className="plate">{vehicle.plate}</span>
                  <StatusTag statuses={VEHICLE_STATUS} value={vehicle.status} />
                </div>
                <div className="truck-card-sub">{summary(vehicle)}</div>
                <StepBar status={vehicle.status} />
                {action(vehicle) && <div className="truck-card-action">{action(vehicle)}</div>}
              </article>
            ))}
            {vehicles && trucks.length === 0 && <div className="board-empty">No trucks</div>}
          </section>
        );
      })}
    </div>
  );

  const groups = [{ value: 'ALL', label: 'All' }, ...VEHICLE_GROUPS];
  const shown = vehicles?.filter((vehicle) => group === 'ALL' || vehicle.group === group);

  // Narrow screens: plate and status on top, driver and trip below, the truck's action on the right
  const mobileRow = (vehicle) => {
    const trip = tripOf(vehicle);
    return (
      <MobileRow
        title={<span className="plate">{vehicle.plate}</span>}
        value={<StatusTag statuses={VEHICLE_STATUS} value={vehicle.status} />}
        sub={(
          <Meta>
            {vehicle.driver_name}
            {trip && (trip.destination ? `→ ${trip.destination}` : `Trip #${trip.id}`)}
            {trip && boxesLabel(totalBoxes(trip.lines))}
          </Meta>
        )}
        action={action(vehicle)}
      />
    );
  };

  const table = (
    <ResponsiveTable
      mobileRow={mobileRow}
      className="dense-table"
      size="small"
      rowKey="id"
      loading={!vehicles && !error}
      dataSource={shown}
      pagination={false}
      scroll={shown?.length ? { x: 'max-content' } : undefined}
      columns={[
        { title: 'Plate', dataIndex: 'plate', render: (plate) => <span className="plate">{plate}</span> },
        { title: 'Driver', dataIndex: 'driver_name' },
        { title: 'Status', dataIndex: 'status', render: (s) => <StatusTag statuses={VEHICLE_STATUS} value={s} /> },
        { title: 'Step', key: 'step', render: (_, vehicle) => <StepBar status={vehicle.status} /> },
        ...(isManager ? [
          {
            title: 'Trip',
            key: 'trip',
            render: (_, vehicle) => {
              const trip = tripOf(vehicle);
              if (!trip) return <span className="is-faint">—</span>;
              return trip.destination ? <>#{trip.id} → {trip.destination}</> : `#${trip.id}`;
            },
          },
          {
            title: 'Boxes',
            key: 'boxes',
            align: 'right',
            render: (_, vehicle) => {
              const trip = tripOf(vehicle);
              return trip ? <span className="num is-strong">{totalBoxes(trip.lines)}</span> : <span className="is-faint">—</span>;
            },
          },
        ] : []),
        { title: '', key: 'action', render: (_, vehicle) => action(vehicle) },
      ]}
    />
  );

  return (
    <div className="page">
      <PageHead
        title="Vehicles"
        meta={vehicles && plural(vehicles.length, 'truck')}
        actions={(
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openAssign(null)} disabled={freeTrucks.length === 0}>
            Assign goods
          </Button>
        )}
      >
        <Segmented size="small" options={VIEWS} value={view} onChange={changeView} aria-label="View" />
        {view === 'table' && (
          <Segmented
            size="small"
            value={group}
            onChange={setGroup}
            options={groups.map((item) => ({
              value: item.value,
              label: (
                <span>
                  {item.label}
                  <span className="seg-count">{vehicles?.filter((vehicle) => item.value === 'ALL' || vehicle.group === item.value).length ?? 0}</span>
                </span>
              ),
            }))}
          />
        )}
      </PageHead>

      <LoadError error={error} />

      {view === 'board' ? board : table}

      <AssignDrawer
        open={assignOpen}
        draft={draft}
        vehicles={vehicles}
        onClose={closeAssign}
        onAssigned={(message) => {
          setToast(message);
          closeAssign();
          reload();
        }}
        onRejected={(message) => {
          setToast(message);
          reload();
        }}
      />

      <Toast message={toast} onClose={() => setToast('')} />
    </div>
  );
}
