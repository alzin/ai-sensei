interface BrandMarkProps {
  size?: number;
  className?: string;
  title?: string;
}

/** AI Sensei mark: a voice (three bars) with a highlighter stroke through it. */
export function BrandMark({ size = 36, className, title }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <rect width="64" height="64" rx="16" fill="var(--color-night)" />
      <rect x="8" y="26" width="48" height="16" rx="5" fill="var(--color-sun)" transform="rotate(-6 32 34)" />
      <rect x="15" y="25" width="7" height="16" rx="3.5" fill="var(--color-paper-strong)" />
      <rect x="28.5" y="13" width="7" height="38" rx="3.5" fill="var(--color-paper-strong)" />
      <rect x="42" y="21" width="7" height="24" rx="3.5" fill="var(--color-paper-strong)" />
    </svg>
  );
}

export function BrandLockup({ size = 36, name }: { size?: number; name: string }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <BrandMark size={size} />
      <span className="font-display text-[1.2rem] font-black leading-none tracking-tight text-night">
        {name}
      </span>
    </span>
  );
}
