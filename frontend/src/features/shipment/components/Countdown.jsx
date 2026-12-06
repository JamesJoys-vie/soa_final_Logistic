import { useEffect } from 'react';
import { useCountdown } from '../hooks/useCountdown';
import { formatSeconds, secondsBetween } from '../utils/format';

/** Red for the last 30 seconds of a 2-minute window, the last 10 of a 30-second one. */
export const isUrgent = (remaining, total) => remaining <= Math.min(30, total / 3);

/** Time left and a thin bar for one assignment. The real deadline is decided by Shipment's scheduler; this is display only. */
export default function Countdown({ assignment, onExpire, suffix = '' }) {
  const remaining = useCountdown(assignment.expires_at, assignment.server_time);
  const total = secondsBetween(assignment.created_at, assignment.expires_at);
  const expired = remaining <= 0;

  useEffect(() => {
    if (expired) onExpire?.();
    // notify once, right when time runs out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expired]);

  if (expired) return <span className="countdown is-plain is-urgent">Time is up</span>;
  return (
    <span className={`countdown is-plain${isUrgent(remaining, total) ? ' is-urgent' : ''}`}>
      <span className="countdown-time num">{formatSeconds(remaining)}{suffix}</span>
      <span className="countdown-bar"><i style={{ width: `${Math.min(100, (remaining / total) * 100)}%` }} /></span>
    </span>
  );
}
