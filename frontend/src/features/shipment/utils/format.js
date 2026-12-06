import { formatExactTime, formatRelativeTime, parseServerTime } from '../../../utils/format';

// "12 min ago", with the exact local time for a tooltip
export const formatTime = (iso) => formatRelativeTime(parseServerTime(iso));
export const exactTime = (iso) => formatExactTime(parseServerTime(iso));

export const totalBoxes = (lines) => lines.reduce((sum, line) => sum + line.boxes, 0);

export const secondsBetween = (from, to) => (Date.parse(to) - Date.parse(from)) / 1000;

// 1 -> "1 line", 3 -> "3 lines"
export const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

// "1:24"
export const formatSeconds = (seconds) => {
  const total = Math.ceil(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};

// 1 -> "1 box", 40 -> "40 boxes"
export const boxesLabel = (count) => `${count.toLocaleString('en-US')} ${count === 1 ? 'box' : 'boxes'}`;
