import { Alert, Button, Modal } from 'antd';
import { useEffect, useState } from 'react';
import { useShipment } from '../context/ShipmentContext';
import { useCountdown } from '../hooks/useCountdown';
import { usePolling } from '../hooks/usePolling';
import { boxesLabel, plural, secondsBetween, totalBoxes } from '../utils/format';
import { isUrgent } from './Countdown';

/** Seconds left as a ring, readable at a glance. */
function CountdownRing({ assignment, onExpire }) {
  const remaining = useCountdown(assignment.expires_at, assignment.server_time);
  const total = secondsBetween(assignment.created_at, assignment.expires_at);
  const expired = remaining <= 0;

  useEffect(() => {
    if (expired) onExpire();
    // notify once, right when time runs out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired]);

  return (
    <span
      className={`ring${isUrgent(remaining, total) ? ' is-urgent' : ''}`}
      style={{ '--share': `${Math.min(100, (remaining / total) * 100)}%` }}
      role="timer"
      aria-label={`${Math.ceil(remaining)} seconds left`}
    >
      <span className="num">{Math.ceil(remaining)}s</span>
    </span>
  );
}

/**
 * The manager's 30-second confirmation dialog. onDone receives the assignment in the final state decided by the SERVER:
 * on timeout or a slow Inventory, the dialog waits for the server before closing.
 */
export default function ConfirmAssignmentModal({ assignment, skuOf, nameOf, onDone }) {
  const { shipment } = useShipment();
  const [deciding, setDeciding] = useState(false);
  const [waiting, setWaiting] = useState(null);
  const [failure, setFailure] = useState(null);

  usePolling(async () => {
    const current = (await shipment.listAssignments()).find((item) => item.id === assignment.id);
    if (current && current.status !== 'PENDING') onDone(current);
  }, 1000);

  const decide = async (action) => {
    setDeciding(true);
    setFailure(null);
    try {
      onDone(await shipment[action](assignment.id));
    } catch (error) {
      if (error.isWaitingForInventory) setWaiting('Recorded. Inventory has not responded yet, retrying...');
      else if (error.status === 409) setWaiting('Assignment was just processed, fetching the result...');
      else {
        setFailure(error.message);
        setDeciding(false);
      }
    }
  };

  return (
    <Modal
      open
      closable={false}
      maskClosable={false}
      keyboard={false}
      width={420}
      title={`Confirm assignment #${assignment.id}`}
      footer={[
        <Button key="reject" danger disabled={deciding || Boolean(waiting)} onClick={() => decide('reject')}>Reject</Button>,
        <Button key="confirm" type="primary" loading={deciding} disabled={Boolean(waiting)} onClick={() => decide('confirm')}>
          Confirm
        </Button>,
      ]}
    >
      <div className="confirm-body">
        <div className="confirm-head">
          {waiting
            ? <span className="ring is-waiting"><span>…</span></span>
            : <CountdownRing assignment={assignment} onExpire={() => setWaiting('Time is up, handling it as Rejected...')} />}
          <div>
            <div className="is-strong num">{assignment.plate} → {assignment.destination}</div>
            <div className="is-muted confirm-sub">
              {plural(assignment.lines.length, 'line')} · {boxesLabel(totalBoxes(assignment.lines))} · leaves Available now
            </div>
          </div>
        </div>
        <ul className="confirm-lines">
          {assignment.lines.map((line) => (
            <li key={line.item_id}>
              <span className="mono">{skuOf(line.item_id)}</span>
              <span className="confirm-line-name">{nameOf(line.item_id)}</span>
              <span className="num">{line.boxes}</span>
            </li>
          ))}
        </ul>
        {waiting
          ? <Alert type="info" showIcon message={waiting} />
          : <div className="is-muted confirm-sub">If time runs out the assignment is treated as Rejected.</div>}
        {failure && <Alert type="error" showIcon message={failure} />}
      </div>
    </Modal>
  );
}
