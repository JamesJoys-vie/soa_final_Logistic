import { Alert, Button, Modal, message } from 'antd';
import { useState } from 'react';
import { useShipment } from '../context/ShipmentContext';
import { usePolling } from '../hooks/usePolling';
import AssignmentSummary from './AssignmentSummary';
import Countdown from './Countdown';
import LinesTable from './LinesTable';

/**
 * The manager's 30-second confirmation dialog. onDone receives the assignment in the final state decided by the SERVER:
 * on timeout or a slow Inventory, the dialog waits for the server before closing.
 */
export default function ConfirmAssignmentModal({ assignment, nameOf, onDone }) {
  const { shipment } = useShipment();
  const [deciding, setDeciding] = useState(false);
  const [waiting, setWaiting] = useState(null);

  usePolling(async () => {
    const current = (await shipment.listAssignments()).find((item) => item.id === assignment.id);
    if (current && current.status !== 'PENDING') onDone(current);
  }, 1000);

  const decide = async (action) => {
    setDeciding(true);
    try {
      onDone(await shipment[action](assignment.id));
    } catch (error) {
      if (error.isWaitingForInventory) setWaiting('Recorded. Inventory has not responded yet, retrying...');
      else if (error.status === 409) setWaiting('Assignment was just processed, fetching the result...');
      else {
        message.error(error.message);
        setDeciding(false);
      }
    }
  };

  return (
    <Modal
      open
      closable={false}
      title={`Confirm assignment #${assignment.id}`}
      footer={[
        <Button key="reject" danger disabled={deciding || waiting} onClick={() => decide('reject')}>Reject</Button>,
        <Button key="confirm" type="primary" loading={deciding} disabled={Boolean(waiting)} onClick={() => decide('confirm')}>
          Confirm
        </Button>,
      ]}
    >
      <p><AssignmentSummary assignment={assignment} /></p>
      <LinesTable lines={assignment.lines} nameOf={nameOf} />
      {waiting
        ? <Alert type="info" showIcon message={waiting} />
        : <Countdown assignment={assignment} onExpire={() => setWaiting('Confirmation expired, handling as Rejected...')} />}
    </Modal>
  );
}
