/**
 * The KompasMagang wordmark, one word with no space: "Kompas" in dark ink (bold, -0.02em tracking),
 * then "Magang" in white on a blue label with rounded corners, tilted -3deg.
 *
 * Sizes are in em, so the label follows the text size set with a text-* class. At 19px (the navbar)
 * that is exactly: label padding 0 7px 2px, radius 6px, 3px between the words.
 *
 * variant="cetak": for the printed summary, black and white only. The label is outlined (1px black)
 * instead of filled, so nothing depends on colour or a printed background.
 *
 * IBM Plex Sans has no weight 800, so "Kompas" uses 700 (font-bold).
 */
export default function Wordmark({ variant = "layar", className = "" }) {
  const cetak = variant === "cetak";
  return (
    <span className={`inline-flex items-baseline whitespace-nowrap font-bold leading-tight ${className}`}>
      <span className={`tracking-[-0.02em] ${cetak ? "text-black" : "text-brand-ink"}`}>Kompas</span>
      <span
        className={`ml-[0.16em] inline-block -rotate-3 rounded-[0.32em] px-[0.37em] pb-[0.1em] ${
          cetak ? "border border-black text-black" : "bg-brand-label text-white"
        }`}
      >
        Magang
      </span>
    </span>
  );
}
