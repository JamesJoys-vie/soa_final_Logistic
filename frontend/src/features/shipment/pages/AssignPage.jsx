import { Button, Card, Form, Input, Select, message } from 'antd';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ConfirmAssignmentModal from '../components/ConfirmAssignmentModal';
import LinesInput from '../components/LinesInput';
import ShortageAlert from '../components/ShortageAlert';
import { ROLES } from '../constants/roles';
import { useShipment } from '../context/ShipmentContext';
import { useItems } from '../hooks/useItems';
import { usePolling } from '../hooks/usePolling';

/**
 * Assign outbound goods to an empty vehicle.
 * Manager: 30-second confirmation dialog. Authorized staff: sends for approval, the manager has 2 minutes.
 * When rejected, the user returns here with the data kept, to change the destination or the goods.
 */
export default function AssignPage() {
  const { shipment, user } = useShipment();
  const { items, nameOf } = useItems();
  const navigate = useNavigate();
  const { state: draft } = useLocation();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [shortages, setShortages] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const { data: idleVehicles, reload } = usePolling(() => shipment.listVehicles(['IDLE']), 3000);

  const submit = async (values) => {
    setSubmitting(true);
    setShortages(null);
    try {
      const assignment = await shipment.createAssignment(values);
      if (user.role === ROLES.MANAGER) setConfirming(assignment);
      else {
        message.success(`Assignment #${assignment.id} sent for manager approval`);
        navigate('/shipment/my-assignments');
      }
    } catch (error) {
      if (error.code === 'STOCK_INSUFFICIENT') setShortages(error.details);
      else message.error(error.message);
    } finally {
      setSubmitting(false);
      reload();
    }
  };

  const onDecided = (assignment) => {
    setConfirming(null);
    if (assignment.status === 'CONFIRMED') {
      message.success(`Assignment #${assignment.id} is in effect, vehicle ${assignment.plate} is now Waiting to load`);
      navigate('/shipment/vehicles');
    } else {
      message.warning(`Assignment #${assignment.id} was rejected. Change the destination or goods and assign again`);
      reload();
    }
  };

  return (
    <Card title="Assign outbound goods">
      <Form form={form} layout="vertical" onFinish={submit} initialValues={{ lines: [{}], ...draft }} style={{ maxWidth: 640 }}>
        <Form.Item name="vehicle_id" label="Idle vehicle" rules={[{ required: true, message: 'Select a vehicle' }]}>
          <Select
            placeholder="Select a vehicle"
            loading={!idleVehicles}
            options={idleVehicles?.map((vehicle) => ({
              value: vehicle.id,
              label: `${vehicle.plate} - ${vehicle.driver_name}`,
              disabled: Boolean(vehicle.pending_assignment_id),
            }))}
          />
        </Form.Item>
        <Form.Item name="destination" label="Destination" rules={[{ required: true, whitespace: true, message: 'Enter the destination' }]}>
          <Input />
        </Form.Item>
        <Form.Item label="Goods (boxes)" required>
          <LinesInput items={items} />
        </Form.Item>
        {shortages && <Form.Item><ShortageAlert shortages={shortages} nameOf={nameOf} /></Form.Item>}
        <Button type="primary" htmlType="submit" loading={submitting}>
          {user.role === ROLES.MANAGER ? 'Assign' : 'Request approval'}
        </Button>
      </Form>
      {confirming && <ConfirmAssignmentModal assignment={confirming} nameOf={nameOf} onDone={onDecided} />}
    </Card>
  );
}
