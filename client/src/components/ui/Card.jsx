// Not every card is equal: `plain` is the ordinary surface, `quiet` is for
// secondary content and drops the border so it recedes, `alert` is for a warning
// or error notice. Colour comes from the tone, never from `className`: Tailwind
// orders same-property utilities alphabetically, so a `bg-coral-50` passed in
// `className` would lose to the tone's `bg-surface` and the card would stay white.
const tones = {
  // white on the warm ground, a hairline and a faint navy shadow (as on the landing page)
  plain: "border border-mist-200 bg-surface shadow-lg shadow-navy-900/5 print:shadow-none",
  quiet: "bg-navy-50",
  alert: "border border-coral-300 bg-coral-50",
};

/** Surface container. `as` lets callers pick the right semantic element. */
export default function Card({
  as: Tag = "div",
  tone = "plain",
  padded = true,
  interactive = false,
  className = "",
  children,
  ...rest
}) {
  return (
    <Tag
      className={`rounded-card ${tones[tone]} ${padded ? "p-4 md:p-5" : ""} ${
        interactive ? "press hover:border-line-strong" : ""
      } ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
}
