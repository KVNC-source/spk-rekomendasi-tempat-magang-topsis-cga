/**
 * The KompasMagang logo. The SVG lives in ONE file, public/kompasmagang.svg, which is also the
 * favicon (index.html), so it is never copied into components.
 * `label` is the accessible name; pass label="" when the wordmark stands right next to it.
 */
export const LOGO_SRC = "/kompasmagang.svg";

export default function BrandMark({ className = "size-9", label = "KompasMagang" }) {
  return <img src={LOGO_SRC} alt={label} width="48" height="48" draggable="false" className={`shrink-0 ${className}`} />;
}
