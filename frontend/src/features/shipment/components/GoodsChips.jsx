/** An assignment's goods as "SKU × boxes" chips, the name on hover. */
export default function GoodsChips({ lines, skuOf, nameOf }) {
  return (
    <span className="goods-chips">
      {lines.map((line) => (
        <span key={line.item_id} className="goods-chip" title={nameOf(line.item_id)}>
          <span className="mono">{skuOf(line.item_id)}</span> × {line.boxes}
        </span>
      ))}
    </span>
  );
}
