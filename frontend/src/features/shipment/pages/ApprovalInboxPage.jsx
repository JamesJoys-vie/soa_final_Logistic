import { Button, Card, Empty, List, Space, Table, Tag, message } from 'antd';
import { useState } from 'react';
import AssignmentSummary from '../components/AssignmentSummary';
import Countdown from '../components/Countdown';
import LinesTable from '../components/LinesTable';
import LoadError from '../components/LoadError';
import StatusTag from '../components/StatusTag';
import { APPROVAL_TYPE, ASSIGNMENT_STATUS } from '../constants/assignmentStatus';
import { ROLES } from '../constants/roles';
import { useShipment } from '../context/ShipmentContext';
import { useItems } from '../hooks/useItems';
import { usePolling } from '../hooks/usePolling';
import { formatTime } from '../utils/format';

/** Managers approve assignments created by authorized staff, within 2 minutes. */
export default function ApprovalInboxPage() {
  const { shipment } = useShipment();
  const { nameOf } = useItems();
  const [busyId, setBusyId] = useState(null);
  const { data, error, reload } = usePolling(() => shipment.listAssignments(), 2000);
  const fromStaff = data?.filter((assignment) => assignment.creator_role === ROLES.AUTHORIZED_STAFF) ?? [];
  const inbox = fromStaff.filter((assignment) => assignment.status === 'PENDING');
  const decided = fromStaff.filter((assignment) => assignment.status !== 'PENDING');

  const decide = async (assignment, action) => {
    setBusyId(assignment.id);
    try {
      await shipment[action](assignment.id);
    } catch (e) {
      if (e.isWaitingForInventory) message.info('Recorded. Inventory has not responded yet, retrying');
      else message.warning(e.message);
    }
    setBusyId(null);
    reload();
  };

  const renderPending = (assignment) => {
    const locked = Boolean(assignment.decision) || busyId === assignment.id;
    return (
      <List.Item
        key={assignment.id}
        actions={[
          <Button key="confirm" type="primary" disabled={locked} onClick={() => decide(assignment, 'confirm')}>Approve</Button>,
          <Button key="reject" danger disabled={locked} onClick={() => decide(assignment, 'reject')}>Reject</Button>,
        ]}
      >
        <Space direction="vertical" style={{ width: '100%' }}>
          <span><b>#{assignment.id}</b> <AssignmentSummary assignment={assignment} />. Created by: #{assignment.created_by}</span>
          {assignment.decision
            ? <Tag color="processing">Decided, waiting for Inventory</Tag>
            : <Countdown assignment={assignment} onExpire={reload} />}
          <LinesTable lines={assignment.lines} nameOf={nameOf} />
        </Space>
      </List.Item>
    );
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Card title="Awaiting approval (auto-approved after 2 minutes)">
        <LoadError error={error} />
        {inbox.length ? <List dataSource={inbox} renderItem={renderPending} /> : <Empty description="No assignments awaiting approval" />}
      </Card>
      <Card title="Processed">
        <Table
          rowKey="id"
          size="small"
          dataSource={decided}
          pagination={{ pageSize: 10 }}
          scroll={{ x: true }}
          columns={[
            { title: '#', dataIndex: 'id' },
            { title: 'Vehicle', dataIndex: 'plate' },
            { title: 'Destination', dataIndex: 'destination' },
            { title: 'Status', dataIndex: 'status', render: (s) => <StatusTag statuses={ASSIGNMENT_STATUS} value={s} /> },
            { title: 'Decided by', dataIndex: 'decided_by', render: (id) => (id ? `#${id}` : '(none)') },
            { title: 'Approval type', dataIndex: 'approval_type', render: (type) => APPROVAL_TYPE[type] ?? '' },
            { title: 'Responsible', dataIndex: 'responsible_user', render: (id) => (id ? `#${id}` : '') },
            { title: 'At', dataIndex: 'decided_at', render: formatTime },
          ]}
        />
      </Card>
    </Space>
  );
}
