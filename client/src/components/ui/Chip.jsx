const tones = {
  neutral: "bg-mist-200 text-ink",
  navy: "bg-navy-100 text-navy-900",
  azure: "bg-azure-100 text-navy-900",
  coral: "bg-coral-100 text-coral-700",
  outline: "border border-line-strong bg-transparent text-ink",
  // For dark surfaces (the rank-1 card).
  ondark: "bg-navy-800 text-navy-100",
};

/** Small label. Always pair a tone with text (and an icon where it carries status). */
export default function Chip({ tone = "neutral", icon: Icon, className = "", children }) {
  return (
    <span
      className={`inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium leading-tight ${tones[tone]} ${className}`}
    >
      {Icon && <Icon aria-hidden="true" size={14} strokeWidth={2} />}
      {children}
    </span>
  );
}
