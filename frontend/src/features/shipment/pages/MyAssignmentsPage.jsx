import { Button, Popconfirm, Segmented } from 'antd';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHead from '../../../components/PageHead';
import ResponsiveTable, { Meta, MobileRow } from '../../../components/ResponsiveTable';
import StatusDot from '../../../components/StatusDot';
import Toast from '../../../components/Toast';
import Countdown from '../components/Countdown';
import GoodsPopover from '../components/GoodsPopover';
import LoadError from '../components/LoadError';
import StatusTag from '../components/StatusTag';
import { ASSIGNMENT_STATUS } from '../constants/assignmentStatus';
import { useShipment } from '../context/ShipmentContext';
import { useItems } from '../hooks/useItems';
import { usePolling } from '../hooks/usePolling';
import { boxesLabel, exactTime, formatTime, totalBoxes } from '../utils/format';

const isWaiting = (assignment) => assignment.status === 'PENDING';

/**
 * Authorized staff (docs/wireframes, frame 9): withdraw within 2 minutes; if rejected, edit and assign again.
 * "Needs action" is a rejection not yet followed by a newer assignment for the same truck.
 */
export default function MyAssignmentsPage() {
  const { shipment } = useShipment();
  const { nameOf } = useItems();
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState(null);
  const [filter, setFilter] = useState('ALL');
  const [toast, setToast] = useState('');
  const { data, error, reload } = usePolling(() => shipment.listAssignments(), 2000);

  const rows = (data ?? []).slice().sort((a, b) => b.id - a.id);
  const needsAction = (assignment) => assignment.status === 'REJECTED'
    && !rows.some((other) => other.vehicle_id === assignment.vehicle_id && other.id > assignment.id);

  const filters = [
    { value: 'ALL', label: 'All', test: () => true },
    { value: 'WAITING', label: 'Waiting', test: isWaiting },
    { value: 'ACTION', label: 'Needs action', test: needsAction },
  ];
  const active = filters.find((item) => item.value === filter);
  const shown = rows.filter(active.test);

  const withdraw = async (assignment) => {
    setBusyId(assignment.id);
    try {
      await shipment.withdraw(assignment.id);
      setToast(`Withdrew assignment #${assignment.id}`);
    } catch (e) {
      setToast(e.isWaitingForInventory ? 'Recorded. Inventory has not responded yet, retrying' : e.message);
    }
    setBusyId(null);
    reload();
  };

  // Reopens the Assign drawer over Vehicles with the truck, destination and lines kept
  const editAgain = ({ vehicle_id, destination, lines }) =>
    navigate('/shipment/assign', { state: { vehicle_id, destination, lines } });

  const renderDeadline = (_, assignment) => {
    if (!isWaiting(assignment)) {
      return <span className="is-muted" title={exactTime(assignment.decided_at)}>{formatTime(assignment.decided_at)}</span>;
    }
    if (assignment.decision) return <StatusDot tone="open">Waiting for Inventory</StatusDot>;
    return <Countdown assignment={assignment} onExpire={reload} />;
  };

  const renderAction = (_, assignment) => {
    if (isWaiting(assignment) && !assignment.decision) {
      return (
        <Popconfirm title="Withdraw this assignment?" description="The reserved stock is released." okText="Withdraw" cancelText="Keep" onConfirm={() => withdraw(assignment)}>
          <Button size="small" danger loading={busyId === assignment.id}>Withdraw</Button>
        </Popconfirm>
      );
    }
    if (needsAction(assignment)) {
      return <Button size="small" onClick={() => editAgain(assignment)}>Edit &amp; reassign</Button>;
    }
    if (assignment.status === 'AUTO_APPROVED') return <span className="responsible-badge">You're responsible</span>;
    return null;
  };

  const status = (s) => <StatusTag statuses={ASSIGNMENT_STATUS} value={s} label={s === 'PENDING' ? 'Awaiting manager' : undefined} />;

  // Narrow screens: #, truck, boxes and status on top; destination, goods and deadline below, the action on the right
  const mobileRow = (a) => (
    <MobileRow
      title={<><span className="mono">#{a.id}</span> <span className="plate">{a.plate}</span></>}
      value={status(a.status)}
      sub={(
        <Meta>
          {`→ ${a.destination}`}
          <span className="num">{boxesLabel(totalBoxes(a.lines))}</span>
          {renderDeadline(null, a)}
          {a.status === 'AUTO_APPROVED' && <span className="responsible-badge">You're responsible</span>}
        </Meta>
      )}
      action={a.status === 'AUTO_APPROVED' ? null : renderAction(null, a)}
    />
  );

  return (
    <div className="page">
      <PageHead title="My assignments">
        <Segmented
          size="small"
          value={filter}
          onChange={setFilter}
          options={filters.map((item) => ({
            value: item.value,
            label: <span>{item.label}<span className="seg-count">{rows.filter(item.test).length}</span></span>,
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
        dataSource={shown}
        pagination={shown.length > 20 ? { pageSize: 20, size: 'small', showSizeChanger: false } : false}
        scroll={shown?.length ? { x: 'max-content' } : undefined}
        locale={{ emptyText: filter === 'ALL' ? 'No assignments yet. Assign goods from an idle truck on Vehicles.' : 'Nothing here' }}
        columns={[
          { title: '#', dataIndex: 'id', width: 56, render: (id) => <span className="mono">{id}</span> },
          { title: 'Truck', dataIndex: 'plate', render: (plate) => <span className="plate">{plate}</span> },
          { title: 'Destination', dataIndex: 'destination' },
          { title: 'Items', key: 'items', render: (_, a) => <GoodsPopover lines={a.lines} nameOf={nameOf} /> },
          { title: 'Boxes', key: 'boxes', align: 'right', render: (_, a) => <span className="num is-strong">{totalBoxes(a.lines)}</span> },
          {
            title: 'Status',
            dataIndex: 'status',
            render: status,
          },
          { title: 'Deadline', key: 'deadline', render: renderDeadline },
          { title: '', key: 'action', render: renderAction },
        ]}
      />

      <Toast message={toast} onClose={() => setToast('')} />
    </div>
  );
}
