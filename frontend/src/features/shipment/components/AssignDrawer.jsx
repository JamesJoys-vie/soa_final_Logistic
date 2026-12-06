import { CloseOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Drawer, Input, InputNumber, Select } from 'antd';
import { useEffect, useState } from 'react';
import { useNarrowScreen } from '../../../app/useNarrowScreen';
import { ROLES } from '../constants/roles';
import { useShipment } from '../context/ShipmentContext';
import { boxesLabel, totalBoxes } from '../utils/format';
import ConfirmAssignmentModal from './ConfirmAssignmentModal';
import ShortageAlert from './ShortageAlert';

const FORM_ID = 'assign-goods-form';
const STOCK_REFRESH_MS = 3000;

let nextKey = 1;
const newLine = (line = {}) => ({ key: nextKey++, item_id: line.item_id ?? null, boxes: line.boxes ?? null });

/**
 * Assign outbound goods to an idle truck (docs/wireframes, frame 7). Opens over the Vehicles board.
 * Each line is checked as you type against available stock, read every 3 seconds while the drawer is open;
 * the server's 409 STOCK_INSUFFICIENT stays the final check.
 * Manager: Assign, then the 30-second confirmation. Authorized staff: Request approval, the manager has 2 minutes.
 * - vehicles: the board's list; draft: { vehicle_id, destination, lines } to start from (a truck card, or Edit & reassign)
 * - onAssigned(message) when the assignment is in effect or sent for approval; onRejected(message) keeps the drawer open
 */
export default function AssignDrawer({ open, draft, vehicles, onClose, onAssigned, onRejected }) {
  const { shipment, inventory, user } = useShipment();
  const isManager = user.role === ROLES.MANAGER;
  const isNarrow = useNarrowScreen();

  const [vehicleId, setVehicleId] = useState(null);
  const [destination, setDestination] = useState('');
  const [lines, setLines] = useState([newLine()]);
  const [stock, setStock] = useState(null);
  const [showErrors, setShowErrors] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverShortages, setServerShortages] = useState(null);
  const [failure, setFailure] = useState(null);
  const [confirming, setConfirming] = useState(null);

  // Start from the draft each time it opens
  useEffect(() => {
    if (!open) return;
    setVehicleId(draft?.vehicle_id ?? null);
    setDestination(draft?.destination ?? '');
    setLines(draft?.lines?.length ? draft.lines.map(newLine) : [newLine()]);
    setShowErrors(false);
    setServerShortages(null);
    setFailure(null);
  }, [open, draft]);

  // Live availability while open; a failed read keeps the last numbers
  useEffect(() => {
    if (!open) return undefined;
    const load = () => inventory.listStock().then(setStock).catch(() => {});
    load();
    const timer = setInterval(load, STOCK_REFRESH_MS);
    return () => clearInterval(timer);
  }, [open, inventory]);

  const stockOf = (itemId) => stock?.find((row) => row.item_id === itemId);
  const skuOf = (itemId) => stockOf(itemId)?.sku ?? `#${itemId}`;
  const nameOf = (itemId) => stockOf(itemId)?.name ?? `Item #${itemId}`;

  // Idle and not waiting on an assignment (except the one being confirmed right now)
  const freeTrucks = (vehicles ?? []).filter((vehicle) => vehicle.status === 'IDLE'
    && (!vehicle.pending_assignment_id || vehicle.pending_assignment_id === confirming?.id));
  const truck = freeTrucks.find((vehicle) => vehicle.id === vehicleId);

  const shortages = lines
    .filter((line) => line.item_id && line.boxes > 0 && stockOf(line.item_id))
    .map((line) => ({ line, available: stockOf(line.item_id).available_stock }))
    .filter(({ line, available }) => line.boxes > available)
    .map(({ line, available }) => ({ item_id: line.item_id, requested: line.boxes, available, missing: line.boxes - available }));

  // Checked in place; the service checks again
  const errors = {
    vehicle: !vehicleId ? 'Select a truck'
      : !truck && vehicles ? 'This truck is no longer free, pick another' : null,
    destination: !destination.trim() ? 'Enter the destination' : null,
    lines: lines.some((line) => !line.item_id || !(line.boxes >= 1)) ? 'Each line needs an item and at least 1 box' : null,
  };

  const changeLine = (key, field, value) => {
    setServerShortages(null);
    setLines((current) => current.map((line) => (line.key === key ? { ...line, [field]: value } : line)));
  };

  const removeLine = (key) => {
    setServerShortages(null);
    setLines((current) => current.filter((line) => line.key !== key));
  };

  const submit = async (event) => {
    event.preventDefault();
    setShowErrors(true);
    if (Object.values(errors).some(Boolean) || shortages.length) return;

    setSubmitting(true);
    setFailure(null);
    setServerShortages(null);
    try {
      const assignment = await shipment.createAssignment({
        vehicle_id: vehicleId,
        destination: destination.trim(),
        lines: lines.map((line) => ({ item_id: line.item_id, boxes: line.boxes })),
      });
      if (isManager) setConfirming(assignment);
      else onAssigned(`Assignment #${assignment.id} sent for manager approval`);
    } catch (error) {
      if (error.code === 'STOCK_INSUFFICIENT') setServerShortages(error.details);
      else setFailure(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const onDecided = (assignment) => {
    setConfirming(null);
    if (assignment.status === 'CONFIRMED') {
      onAssigned(`Assignment #${assignment.id} is in effect, ${assignment.plate} is now Waiting to load`);
    } else {
      onRejected(`Assignment #${assignment.id} was rejected. Change the destination or goods and assign again`);
    }
  };

  const fieldError = (key) => showErrors && errors[key] && <div className="field-error">{errors[key]}</div>;

  const availability = (line) => {
    const row = stockOf(line.item_id);
    if (!row) return <span className="is-faint">—</span>;
    const left = row.available_stock - (line.boxes || 0);
    if (left < 0) return <span className="line-avail is-short">{row.available_stock} · short {-left}</span>;
    return <span className="line-avail">{line.boxes ? `${row.available_stock} → ${left}` : row.available_stock}</span>;
  };

  const chosen = lines.map((line) => line.item_id);

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Assign goods"
      width={isNarrow ? '100%' : 480}
      className="sheet"
      footer={(
        <div className="sheet-foot">
          <Button onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button type="primary" htmlType="submit" form={FORM_ID} loading={submitting} disabled={shortages.length > 0}>
            {isManager ? 'Assign' : 'Request approval'}
          </Button>
        </div>
      )}
    >
      <form id={FORM_ID} className="sheet-form" onSubmit={submit} noValidate>
        {failure && <Alert type="error" showIcon message={failure} />}

        <div className="field">
          <label htmlFor="assign-truck">Truck</label>
          <Select
            id="assign-truck"
            size="large"
            placeholder={freeTrucks.length ? 'Select an idle truck' : 'No idle truck is free'}
            value={vehicleId ?? undefined}
            onChange={setVehicleId}
            loading={!vehicles}
            status={showErrors && errors.vehicle ? 'error' : undefined}
            options={freeTrucks.map((vehicle) => ({ value: vehicle.id, label: `${vehicle.plate} · ${vehicle.driver_name} · Idle` }))}
            labelRender={({ value, label }) => label ?? vehicles?.find((vehicle) => vehicle.id === value)?.plate ?? `Truck #${value}`}
          />
          {fieldError('vehicle')}
        </div>

        <div className="field">
          <label htmlFor="assign-destination">Destination</label>
          <Input
            id="assign-destination"
            size="large"
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
            placeholder="e.g. Ward 7 depot"
            status={showErrors && errors.destination ? 'error' : undefined}
          />
          {fieldError('destination')}
        </div>

        <div className="field">
          <span className="field-label">Goods</span>
          <div className="assign-lines" role="table" aria-label="Goods">
            <div className="assign-line is-head" role="row">
              <span role="columnheader">Item</span>
              <span role="columnheader" className="is-right">Boxes</span>
              <span role="columnheader" className="is-right">Available</span>
              <span />
            </div>
            {lines.map((line, index) => {
              const short = shortages.some((item) => item.item_id === line.item_id);
              const missing = showErrors && (!line.item_id || !(line.boxes >= 1));
              return (
                <div key={line.key} className="assign-line" role="row">
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder="Item"
                    value={line.item_id ?? undefined}
                    onChange={(value) => changeLine(line.key, 'item_id', value)}
                    status={short || (missing && !line.item_id) ? 'error' : undefined}
                    loading={!stock}
                    aria-label={`Item, line ${index + 1}`}
                    popupMatchSelectWidth={340}
                    options={(stock ?? []).map((row) => ({
                      value: row.item_id,
                      label: `${row.sku} · ${row.name}`,
                      disabled: row.item_id !== line.item_id && chosen.includes(row.item_id),
                    }))}
                  />
                  <InputNumber
                    min={1}
                    precision={0}
                    value={line.boxes}
                    onChange={(value) => changeLine(line.key, 'boxes', value)}
                    status={short || (missing && !(line.boxes >= 1)) ? 'error' : undefined}
                    aria-label={`Boxes, line ${index + 1}`}
                    className="assign-boxes"
                  />
                  <span className="is-right">{line.item_id ? availability(line) : <span className="is-faint">—</span>}</span>
                  <Button
                    type="text"
                    size="small"
                    icon={<CloseOutlined />}
                    disabled={lines.length === 1}
                    onClick={() => removeLine(line.key)}
                    aria-label={`Remove line ${index + 1}`}
                  />
                </div>
              );
            })}
            <div className="assign-line is-foot">
              <Button type="text" size="small" icon={<PlusOutlined />} onClick={() => setLines((current) => [...current, newLine()])}>
                Add line
              </Button>
              <span />
              <span className="is-right is-muted">{boxesLabel(totalBoxes(lines.map((line) => ({ boxes: line.boxes || 0 }))))}</span>
              <span />
            </div>
          </div>
          {fieldError('lines')}
        </div>

        {serverShortages
          ? <ShortageAlert shortages={serverShortages} skuOf={skuOf} fromServer />
          : shortages.length > 0 && <ShortageAlert shortages={shortages} skuOf={skuOf} />}

        <div className="callout is-info">
          {isManager
            ? <>After <b>Assign</b> you have <b>30 seconds</b> to confirm. If time runs out the assignment is treated as Rejected.</>
            : <>You are authorized staff: the manager has <b>2 minutes</b> to approve. After that it is approved automatically and you are recorded as responsible.</>}
        </div>
      </form>

      {confirming && <ConfirmAssignmentModal assignment={confirming} skuOf={skuOf} nameOf={nameOf} onDone={onDecided} />}
    </Drawer>
  );
}
