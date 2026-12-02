/** A thin progress bar (the same look as the score bar): how many of `total` items are answered. */
export default function SegmentedProgress({ done, total, label, onDark = false }) {
  const bagian = total > 0 ? Math.min(done / total, 1) : 0;
  const on = onDark ? "bg-azure-400" : "bg-navy-600";
  const off = onDark ? "bg-navy-700" : "bg-mist-200";

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-valuetext={`${done} dari ${total} terisi`}
      className={`h-2.5 overflow-hidden rounded-full ${off}`}
    >
      <span
        className={`block h-full w-full origin-left rounded-full transition-transform duration-base ease-out-soft ${on}`}
        style={{ transform: `scaleX(${bagian})` }}
      />
    </div>
  );
}
