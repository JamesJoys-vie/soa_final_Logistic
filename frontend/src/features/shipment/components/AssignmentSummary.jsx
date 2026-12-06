import { totalBoxes } from '../utils/format';

export default function AssignmentSummary({ assignment }) {
  return (
    <span>
      Vehicle <b>{assignment.plate}</b> to <b>{assignment.destination}</b>, <b>{totalBoxes(assignment.lines)}</b> boxes in total
    </span>
  );
}
