import { VEHICLE_STATUS, VEHICLE_STEPS } from '../constants/vehicleStatus';

/** Where a truck is on its 7-step route, Arriving to Departed. */
export default function StepBar({ status }) {
  const now = VEHICLE_STEPS.indexOf(status);
  const departed = status === 'DEPARTED';
  return (
    <span className="steps" title={`Step ${now + 1} of ${VEHICLE_STEPS.length}: ${VEHICLE_STATUS[status].label}`}>
      {VEHICLE_STEPS.map((step, index) => (
        <i key={step} className={index < now || departed ? 'is-done' : index === now ? 'is-now' : undefined} />
      ))}
    </span>
  );
}
