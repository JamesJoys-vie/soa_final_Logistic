import { boxesLabel } from '../utils/format';

/**
 * Lines short of available stock: [{ item_id, requested, available, missing }].
 * Shown before submit from live stock, and in the same place for the server's 409 STOCK_INSUFFICIENT.
 */
export default function ShortageAlert({ shortages, skuOf, fromServer }) {
  return (
    <div className="callout is-bad" role="alert">
      {fromServer ? 'Stock changed before the assignment was saved. ' : ''}
      {shortages.map((line, index) => (
        <span key={line.item_id}>
          {index > 0 && '; '}
          <span className="mono">{skuOf(line.item_id)}</span> is <b>{boxesLabel(line.missing)} short</b> ({line.available.toLocaleString('en-US')} available)
        </span>
      ))}
      . The whole assignment would be rejected, so lower {shortages.length === 1 ? 'it' : 'them'} or remove the line.
    </div>
  );
}
