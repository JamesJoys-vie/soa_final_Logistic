import StatusDot from '../../../components/StatusDot';

/** A status as the shell's dot and label. label overrides the default text. */
export default function StatusTag({ statuses, value, label }) {
  const { label: text, tone } = statuses[value];
  return <StatusDot tone={tone}>{label ?? text}</StatusDot>;
}
