export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`${className} animate-spin`} fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.6" opacity="0.22" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function CardFan({ large = false }: { large?: boolean }) {
  return (
    <span className={large ? "rn-load rn-load-lg" : "rn-load"} aria-hidden>
      <span className="rn-load-card" />
      <span className="rn-load-card" />
      <span className="rn-load-card" />
    </span>
  );
}

export function Loader({
  label = "Зарежда се…",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div role="status" aria-live="polite" className={`flex items-center justify-center gap-3.5 py-16 text-sm text-mute ${className}`}>
      <CardFan />
      <span>{label}</span>
    </div>
  );
}

export function PageLoader({
  label = "Зарежда се…",
  admin = false,
}: {
  label?: string;
  admin?: boolean;
}) {
  return (
    <div className={admin ? "rn-admin flex min-h-screen items-center justify-center" : "flex min-h-[70vh] items-center justify-center bg-paper"}>
      <div className="flex flex-col items-center px-6">
        <CardFan large />
        <p role="status" aria-live="polite" className={`mt-6 font-display text-[1.65rem] leading-none tracking-tight ${admin ? "text-[#1a1614]" : "text-ink"}`}>
          {label}
        </p>
        <span className="rn-load-line" aria-hidden>
          <span />
        </span>
      </div>
    </div>
  );
}
