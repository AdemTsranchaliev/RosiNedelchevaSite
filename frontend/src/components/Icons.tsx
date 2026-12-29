type IconProps = {
  className?: string;
};

export function IconLeaf({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="1" opacity="0.35" />
      <path
        d="M24 34V16M24 16c-4 2-8 7-8 12 0 5 3.5 8 8 8s8-3 8-8c0-5-4-10-8-12Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconFlower({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="1" opacity="0.35" />
      <circle cx="24" cy="24" r="3" stroke="currentColor" strokeWidth="1.4" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
        <ellipse
          key={deg}
          cx="24"
          cy="14"
          rx="3.2"
          ry="5.5"
          stroke="currentColor"
          strokeWidth="1.2"
          transform={`rotate(${deg} 24 24)`}
        />
      ))}
    </svg>
  );
}

export function IconTree({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="1" opacity="0.35" />
      <path
        d="M24 34V22M18 34h12"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="24" cy="18" r="7" stroke="currentColor" strokeWidth="1.3" strokeDasharray="1.5 2" />
    </svg>
  );
}

export function IconSun({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="1" opacity="0.35" />
      <path
        d="M12 30h24M16 26c2.5-5 5.5-8 8-8s5.5 3 8 8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M24 14v3M18 16l1.5 2.5M30 16l-1.5 2.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function IconLotus({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="1" opacity="0.35" />
      <path
        d="M24 32c-3-4-8-6-11-6 2 5 6 9 11 10 5-1 9-5 11-10-3 0-8 2-11 6Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M24 30c-2-5-2-10 0-14 2 4 2 9 0 14Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconHandsHeart({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <circle cx="24" cy="24" r="22" stroke="currentColor" strokeWidth="1" opacity="0.35" />
      <path
        d="M16 28c0-3 2-5 5-5 1.5 0 2.5.5 3 1.2.5-.7 1.5-1.2 3-1.2 3 0 5 2 5 5 0 4-5 7-8 9-3-2-8-5-8-9Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M14 26c-1.5 1-2.5 3-2.5 5S14 36 17 37M34 26c1.5 1 2.5 3 2.5 5S34 36 31 37"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconTruck({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <path
        d="M6 30V14h24v16M30 20h8l4 6v4H30"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="14" cy="34" r="3" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="34" cy="34" r="3" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconShield({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <path
        d="M24 8 10 14v10c0 9 6 14 14 16 8-2 14-7 14-16V14L24 8Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="m18 24 4 4 8-8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconUsers({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <circle cx="18" cy="18" r="5" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="31" cy="20" r="4" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M8 36c1.5-5 5-8 10-8s8.5 3 10 8M28 30c3.5.5 6.5 2.5 8 6"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function IconSpark({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden>
      <path
        d="M24 8v8M24 32v8M8 24h8M32 24h8M13 13l5.5 5.5M29.5 29.5 35 35M35 13l-5.5 5.5M18.5 29.5 13 35"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="24" cy="24" r="4" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconCards({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="19" y="10" width="19" height="28" rx="3" transform="rotate(9 28.5 24)" />
      <path d="M17.5 13.5 11.6 15a3 3 0 0 0-2.2 3.6l5 19.6a3 3 0 0 0 3.6 2.2l2.6-.7" />
    </svg>
  );
}

export function IconSections({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="8" y="10" width="9" height="12" rx="2" />
      <rect x="19.5" y="10" width="9" height="12" rx="2" />
      <rect x="31" y="10" width="9" height="12" rx="2" />
      <rect x="8" y="26" width="9" height="12" rx="2" />
      <rect x="19.5" y="26" width="9" height="12" rx="2" />
      <rect x="31" y="26" width="9" height="12" rx="2" />
    </svg>
  );
}

export function IconHeadphones({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M9 30v-5a15 15 0 0 1 30 0v5" />
      <rect x="8" y="27" width="7" height="12" rx="3" />
      <rect x="33" y="27" width="7" height="12" rx="3" />
    </svg>
  );
}

export function IconClock({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <circle cx="24" cy="24" r="15" />
      <path d="M24 15v9l6 4" />
    </svg>
  );
}

export function IconPerson({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <circle cx="24" cy="16" r="6.5" />
      <path d="M11 39c1.4-7.5 6.5-11.5 13-11.5S35.6 31.5 37 39" />
    </svg>
  );
}

export function IconNotebook({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="12" y="8" width="25" height="32" rx="3" />
      <path d="M18 8v32M24 17h7M24 23h7M8.5 16H14M8.5 24H14M8.5 32H14" />
    </svg>
  );
}

export function IconMedical({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M24 40C15 33.5 8 27.5 8 19.5A8.5 8.5 0 0 1 24 15.5a8.5 8.5 0 0 1 16 4C40 27.5 33 33.5 24 40Z" />
      <path d="M24 20v10M19 25h10" />
    </svg>
  );
}

export function IconBag({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M12 16h24l-2 23H14l-2-23Z" />
      <path d="M18 16v-2a6 6 0 0 1 12 0v2" />
    </svg>
  );
}

export function IconTurn({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M38 24a14 14 0 1 1-4.5-10.3" />
      <path d="M39 7v8h-8" />
    </svg>
  );
}

export function IconChat({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M12 9h24a4 4 0 0 1 4 4v15a4 4 0 0 1-4 4H23l-9 8v-8h-2a4 4 0 0 1-4-4V13a4 4 0 0 1 4-4Z" />
      <path d="M16 18h16M16 24h10" />
    </svg>
  );
}

export function IconMic({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="18" y="7" width="12" height="21" rx="6" />
      <path d="M11 23a13 13 0 0 0 26 0M24 36v5M17 41h14" />
    </svg>
  );
}

export function IconMountain({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M5 38 18 16l8 13 5-7 12 16H5Z" />
      <circle cx="34" cy="13" r="4" />
    </svg>
  );
}

export function IconArrow({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M10 24h28M27 13l11 11-11 11" />
    </svg>
  );
}

export function IconMail({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="7" y="11" width="34" height="26" rx="4" />
      <path d="m8 14 16 13 16-13" />
    </svg>
  );
}

export const sectionIcons = [
  IconLeaf,
  IconFlower,
  IconTree,
  IconSun,
  IconLotus,
  IconHandsHeart,
] as const;
