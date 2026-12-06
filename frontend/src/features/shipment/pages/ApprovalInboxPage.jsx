import { Button, Segmented } from 'antd';
import { useState } from 'react';
import PageHead from '../../../components/PageHead';
import ResponsiveTable, { Meta, MobileRow } from '../../../components/ResponsiveTable';
import StatusDot from '../../../components/StatusDot';
import Toast from '../../../components/Toast';
import Countdown, { isUrgent } from '../components/Countdown';
import GoodsChips from '../components/GoodsChips';
import LoadError from '../components/LoadError';
import StatusTag from '../components/StatusTag';
import { ASSIGNMENT_STATUS } from '../constants/assignmentStatus';
import { ROLES } from '../constants/roles';
import { useShipment } from '../context/ShipmentContext';
import { useCountdown } from '../hooks/useCountdown';
import { useItems } from '../hooks/useItems';
import { usePolling } from '../hooks/usePolling';
import { boxesLabel, exactTime, formatTime, plural, secondsBetween, totalBoxes } from '../utils/format';
import { personLabel } from '../utils/people';

const PERIODS = [{ value: 'TODAY', label: 'Today' }, { value: 'ALL', label: 'All' }];

const isToday = (iso) => iso && new Date(iso).toDateString() === new Date().toDateString();

/** One waiting assignment: 2–3 lines, red edge in its last 30 seconds. */
function InboxCard({ assignment, busy, user, skuOf, nameOf, onDecide, onExpire }) {
  const remaining = useCountdown(assignment.expires_at, assignment.server_time);
  const urgent = !assignment.decision && isUrgent(remaining, secondsBetween(assignment.created_at, assignment.expires_at));
  const locked = Boolean(assignment.decision) || busy;

  return (
    <article className={`inbox-card${urgent ? ' is-urgent' : ''}`}>
      <div className="inbox-card-main">
        <div className="inbox-card-top">
          <b className="num">#{assignment.id}</b>
          <span className="plate">{assignment.plate}</span>
          <span className="is-muted">→ {assignment.destination}</span>
          {assignment.decision
            ? <StatusDot tone="open">Decided, waiting for Inventory</StatusDot>
            : <Countdown assignment={assignment} onExpire={onExpire} suffix=" left" />}
        </div>
        <div className="inbox-card-meta is-muted">
          <span>by {personLabel(assignment.created_by, assignment.creator_role, user)}</span>
          <span>{plural(assignment.lines.length, 'line')} · {boxesLabel(totalBoxes(assignment.lines))}</span>
        </div>
      </div>
      <div className="inbox-card-acts">
        <Button danger disabled={locked} onClick={() => onDecide(assignment, 'reject')}>Reject</Button>
        <Button type="primary" disabled={locked} loading={busy} onClick={() => onDecide(assignment, 'confirm')}>Approve</Button>
      </div>
      <GoodsChips lines={assignment.lines} skuOf={skuOf} nameOf={nameOf} />
    </article>
  );
}

/** Approvals (docs/wireframes, frame 8): the manager approves authorized staff's assignments within 2 minutes. */
export default function ApprovalInboxPage() {
  const { shipment, user } = useShipment();
  const { skuOf, nameOf } = useItems();
  const [busyId, setBusyId] = useState(null);
  const [period, setPeriod] = useState('TODAY');
  const [toast, setToast] = useState('');
  const { data, error, reload } = usePolling(() => shipment.listAssignments(), 2000);

  const fromStaff = data?.filter((assignment) => assignment.creator_role === ROLES.AUTHORIZED_STAFF) ?? [];
  // Most urgent first
  const inbox = fromStaff
    .filter((assignment) => assignment.status === 'PENDING')
    .sort((a, b) => Date.parse(a.expires_at) - Date.parse(b.expires_at));
  const decided = fromStaff
    .filter((assignment) => assignment.status !== 'PENDING')
    .sort((a, b) => b.id - a.id);
  const shownDecided = decided.filter((assignment) => period === 'ALL' || isToday(assignment.decided_at));

  const decide = async (assignment, action) => {
    setBusyId(assignment.id);
    try {
      const result = await shipment[action](assignment.id);
      setToast(`Assignment #${assignment.id} ${result.status === 'REJECTED' ? 'rejected' : 'approved'}`);
    } catch (e) {
      setToast(e.isWaitingForInventory ? 'Recorded. Inventory has not responded yet, retrying' : e.message);
    }
    setBusyId(null);
    reload();
  };

  const who = (id, role) => (id ? personLabel(id, role, user) : null);
  const decidedBy = (a) => (a.approval_type === 'TIMEOUT'
    ? <span className="is-muted">timeout</span>
    : who(a.decided_by, a.decided_by === a.created_by ? a.creator_role : ROLES.MANAGER));

  // Narrow screens: #, truck and result on top; destination, who decided and when below
  const mobileRow = (a) => (
    <MobileRow
      title={<><span className="mono">#{a.id}</span> <span className="plate">{a.plate}</span></>}
      value={<StatusTag statuses={ASSIGNMENT_STATUS} value={a.status} />}
      sub={(
        <Meta>
          {`→ ${a.destination}`}
          {decidedBy(a)}
          {a.responsible_user && <>responsible: {who(a.responsible_user, a.creator_role)}</>}
          <span title={exactTime(a.decided_at)}>{formatTime(a.decided_at)}</span>
        </Meta>
      )}
    />
  );

  return (
    <div className="page">
      <PageHead
        title="Approvals"
        meta={data && `${inbox.length} waiting · approved automatically after 2 min`}
      />

      <LoadError error={error} />

      {inbox.length > 0 ? (
        <div className="inbox">
          {inbox.map((assignment) => (
            <InboxCard
              key={assignment.id}
              assignment={assignment}
              busy={busyId === assignment.id}
              user={user}
              skuOf={skuOf}
              nameOf={nameOf}
              onDecide={decide}
              onExpire={reload}
            />
          ))}
        </div>
      ) : data && <div className="inbox-empty is-muted">Nothing is waiting for your approval.</div>}

      <div className="section-head">
        <h2>Processed</h2>
        <span className="board-count num">{decided.length}</span>
        <span className="page-head-spacer" />
        <Segmented size="small" options={PERIODS} value={period} onChange={setPeriod} />
      </div>

      <ResponsiveTable
        mobileRow={mobileRow}
        className="dense-table"
        size="small"
        rowKey="id"
        loading={!data && !error}
        dataSource={shownDecided}
        pagination={shownDecided.length > 20 ? { pageSize: 20, size: 'small', showSizeChanger: false } : false}
        scroll={shownDecided?.length ? { x: 'max-content' } : undefined}
        locale={{ emptyText: period === 'TODAY' ? 'Nothing processed today' : 'Nothing processed yet' }}
        columns={[
          { title: '#', dataIndex: 'id', width: 56, render: (id) => <span className="mono">{id}</span> },
          { title: 'Truck', dataIndex: 'plate', render: (plate) => <span className="plate">{plate}</span> },
          { title: 'Destination', dataIndex: 'destination' },
          { title: 'Result', dataIndex: 'status', render: (s) => <StatusTag statuses={ASSIGNMENT_STATUS} value={s} /> },
          {
            title: 'Decided by',
            key: 'decided_by',
            render: (_, a) => decidedBy(a) ?? <span className="is-faint">—</span>,
          },
          {
            title: 'Responsible',
            dataIndex: 'responsible_user',
            render: (id, a) => who(id, a.creator_role) ?? <span className="is-faint">—</span>,
          },
          {
            title: 'When',
            dataIndex: 'decided_at',
            render: (at) => <span className="is-muted" title={exactTime(at)}>{formatTime(at)}</span>,
          },
        ]}
      />

      <Toast message={toast} onClose={() => setToast('')} />
    </div>
  );
}
