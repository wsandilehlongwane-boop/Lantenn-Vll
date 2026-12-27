interface IconProps {
  className?: string;
  active?: boolean;
}

/**
 * Apple SF Symbols–inspired monochrome geometric icon set for Lantenn.
 * Strictly calibrated on a 24x24 optical grid with uniform 1.65px strokes (regular)
 * and solid negative-space fills (active), with zero decorative multi-color blobs.
 */

export function OverviewIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  if (active) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M11.34 3.24a1 1 0 0 1 1.32 0l7.75 6.82a.9.9 0 0 1-.6 1.58h-1.31v7.46c0 .77-.63 1.4-1.4 1.4h-3.6v-5.1c0-.55-.45-1-1-1h-1c-.55 0-1 .45-1 1v5.1H6.9c-.77 0-1.4-.63-1.4-1.4v-7.46H4.19a.9.9 0 0 1-.6-1.58l7.75-6.82Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M3.75 10.6L11.42 3.85a.88.88 0 0 1 1.16 0l7.67 6.75"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5.75 9.2v9.95c0 .75.6 1.35 1.35 1.35h9.8c.75 0 1.35-.6 1.35-1.35V9.2"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 20.5v-5.2c0-.55.45-1 1-1h2c.55 0 1 .45 1 1v5.2"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PropertiesIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  if (active) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M5.5 3.75C4.67 3.75 4 4.42 4 5.25v14.5H3a.75.75 0 0 0 0 1.5h18a.75.75 0 0 0 0-1.5h-1v-8.5c0-.83-.67-1.5-1.5-1.5h-3V5.25c0-.83-.67-1.5-1.5-1.5h-8.5ZM7.25 7.5a.75.75 0 0 1 .75-.75h1a.75.75 0 0 1 .75.75v1a.75.75 0 0 1-.75.75H8a.75.75 0 0 1-.75-.75v-1Zm3.5 0a.75.75 0 0 1 .75-.75h1a.75.75 0 0 1 .75.75v1a.75.75 0 0 1-.75.75h-1a.75.75 0 0 1-.75-.75v-1Zm-3.5 4a.75.75 0 0 1 .75-.75h1a.75.75 0 0 1 .75.75v1a.75.75 0 0 1-.75.75H8a.75.75 0 0 1-.75-.75v-1Zm3.5 0a.75.75 0 0 1 .75-.75h1a.75.75 0 0 1 .75.75v1a.75.75 0 0 1-.75.75h-1a.75.75 0 0 1-.75-.75v-1Zm-2 8.25v-3.25c0-.41.34-.75.75-.75h1.5c.41 0 .75.34.75.75v3.25h-3Zm6.75 0h3v-8.25h-3v8.25Z"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.5 20.25V5.5c0-.83.67-1.5 1.5-1.5h8c.83 0 1.5.67 1.5 1.5v14.75"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 10.25h3c.83 0 1.5.67 1.5 1.5v8.5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path d="M2.75 20.25h18.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
      <path
        d="M8 7.75h1.5M11 7.75h1.5M8 11.25h1.5M11 11.25h1.5M8 14.75h1.5M11 14.75h1.5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TenantsIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  if (active) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <circle cx="9.25" cy="7.75" r="3.5" />
        <path d="M2.75 19.25c0-3.15 2.91-5.25 6.5-5.25s6.5 2.1 6.5 5.25a.75.75 0 0 1-.75.75H3.5a.75.75 0 0 1-.75-.75Z" />
        <circle cx="16.25" cy="9" r="2.5" fillOpacity="0.85" />
        <path
          d="M16.25 13.5c2.55 0 4.75 1.48 4.98 3.95a.75.75 0 0 1-.74.8h-3.36a6.48 6.48 0 0 0-1.6-4.64c.24-.07.48-.11.72-.11Z"
          fillOpacity="0.85"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="9.25" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.65" />
      <path
        d="M3.25 19.5c0-3.05 2.68-5.25 6-5.25s6 2.2 6 5.25"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <path
        d="M15.6 6.85a2.75 2.75 0 0 1 0 5.3"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <path
        d="M16.75 14.55c2.25.55 3.9 2.25 4 4.95"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function RentWalletIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  if (active) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M5 5.25C3.76 5.25 2.75 6.26 2.75 7.5v9c0 1.24 1.01 2.25 2.25 2.25h14c1.24 0 2.25-1.01 2.25-2.25v-9c0-1.24-1.01-2.25-2.25-2.25H5Zm-.75 4.25h15.5v1.75H4.25V9.5Zm2.25 5.25a.75.75 0 0 1 .75-.75h3.5a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75Z"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="3"
        y="5.5"
        width="18"
        height="13"
        rx="2.25"
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <path d="M3.25 10h17.5" stroke="currentColor" strokeWidth="1.65" />
      <path d="M6.75 14.75h3.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

export function ReportsIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  if (active) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <rect x="3.75" y="12.5" width="4.25" height="7.75" rx="1.1" />
        <rect x="9.88" y="8.25" width="4.25" height="12" rx="1.1" />
        <rect x="16" y="4" width="4.25" height="16.25" rx="1.1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="12.75" width="3.75" height="7.25" rx="0.9" stroke="currentColor" strokeWidth="1.65" />
      <rect x="10.12" y="8.5" width="3.75" height="11.5" rx="0.9" stroke="currentColor" strokeWidth="1.65" />
      <rect x="16.25" y="4.25" width="3.75" height="15.75" rx="0.9" stroke="currentColor" strokeWidth="1.65" />
    </svg>
  );
}

export function MaintenanceIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  if (active) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M19.86 7.87a5.15 5.15 0 0 1-6.59 5.56l-6.18 6.18a2.1 2.1 0 1 1-2.97-2.97l6.18-6.18a5.15 5.15 0 0 1 5.56-6.59.65.65 0 0 1 .41 1.09l-2.46 2.46a1 1 0 0 0 0 1.42l1.08 1.08a1 1 0 0 0 1.42 0l2.46-2.46a.65.65 0 0 1 1.09.41Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M14.7 6.3a4.6 4.6 0 0 0-5.95 5.95L4.3 16.7a1.85 1.85 0 0 0 2.62 2.62l4.45-4.45a4.6 4.6 0 0 0 5.95-5.95l-2.55 2.55-2.62-2.62 2.55-2.55Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AnalyticsIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4 4.5v14.25c0 .69.56 1.25 1.25 1.25H20"
        stroke="currentColor"
        strokeWidth={active ? '2' : '1.65'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.5 15.25l3.75-4 3 2.5 5-6"
        stroke="currentColor"
        strokeWidth={active ? '2.15' : '1.65'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.75 7.75h3.5v3.5"
        stroke="currentColor"
        strokeWidth={active ? '2.15' : '1.65'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CommunicationIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  if (active) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path d="M12 4C6.9 4 3 7.36 3 11.5c0 1.88.8 3.6 2.13 4.92-.16 1.15-.64 2.26-1.38 3.06a.55.55 0 0 0 .42.92c1.66-.04 3.24-.56 4.46-1.34 1.04.3 2.17.44 3.37.44 5.1 0 9-3.36 9-7.5S17.1 4 12 4Z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 4.5c-4.7 0-8.5 3.13-8.5 7 0 1.72.74 3.3 1.98 4.52l-1.18 3.38 3.68-1.26c1.22.55 2.58.86 4.02.86 4.7 0 8.5-3.13 8.5-7s-3.8-7.5-8.5-7.5Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SettingsIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  if (active) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M10.45 2.75a1.5 1.5 0 0 1 3.1 0l.22 1.47a7.3 7.3 0 0 1 1.74.72l1.2-.88a1.5 1.5 0 0 1 2.19 2.19l-.88 1.2c.3.54.54 1.12.72 1.74l1.47.22a1.5 1.5 0 0 1 0 3.1l-1.47.22a7.3 7.3 0 0 1-.72 1.74l.88 1.2a1.5 1.5 0 0 1-2.19 2.19l-1.2-.88a7.3 7.3 0 0 1-1.74.72l-.22 1.47a1.5 1.5 0 0 1-3.1 0l-.22-1.47a7.3 7.3 0 0 1-1.74-.72l-1.2.88a1.5 1.5 0 0 1-2.19-2.19l.88-1.2a7.3 7.3 0 0 1-.72-1.74l-1.47-.22a1.5 1.5 0 0 1 0-3.1l1.47-.22c.18-.62.42-1.2.72-1.74l-.88-1.2a1.5 1.5 0 0 1 2.19-2.19l1.2.88c.54-.3 1.12-.54 1.74-.72l.22-1.47ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.65" />
      <path
        d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
        stroke="currentColor"
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BankIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M3.5 9.5L12 4.5L20.5 9.5H3.5Z"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M6.5 9.5V17.5M10.2 9.5V17.5M13.8 9.5V17.5M17.5 9.5V17.5"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <path d="M3.5 19.75H20.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

export function BroadcastIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M4.75 10.25v3.5c0 .69.56 1.25 1.25 1.25h2.25l8.25 3.6c.6.26 1.25-.18 1.25-.83V6.23c0-.65-.65-1.09-1.25-.83L8.25 9H6c-.69 0-1.25.56-1.25 1.25Z"
        fill={active ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path d="M8.25 15l1.15 4" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
      <path d="M20.25 9.75c.65 1.35.65 3.15 0 4.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

export function QuickPlusIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function SignOutIcon({ className = 'w-5 h-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M10 4.5H6.5c-.97 0-1.75.78-1.75 1.75v11.5c0 .97.78 1.75 1.75 1.75H10"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <path
        d="M14.75 8.25L18.75 12l-4 3.75M9.75 12h8.75"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MenuDotsIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  if (active) {
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
        <rect x="4" y="4" width="6.75" height="6.75" rx="1.5" />
        <rect x="13.25" y="4" width="6.75" height="6.75" rx="1.5" />
        <rect x="4" y="13.25" width="6.75" height="6.75" rx="1.5" />
        <rect x="13.25" y="13.25" width="6.75" height="6.75" rx="1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4.25" y="4.25" width="6.25" height="6.25" rx="1.4" stroke="currentColor" strokeWidth="1.65" />
      <rect x="13.5" y="4.25" width="6.25" height="6.25" rx="1.4" stroke="currentColor" strokeWidth="1.65" />
      <rect x="4.25" y="13.5" width="6.25" height="6.25" rx="1.4" stroke="currentColor" strokeWidth="1.65" />
      <rect x="13.5" y="13.5" width="6.25" height="6.25" rx="1.4" stroke="currentColor" strokeWidth="1.65" />
    </svg>
  );
}

export function LeaseDocIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M6.5 3.75h7.4l4.6 4.6v10.4c0 .83-.67 1.5-1.5 1.5H6.5c-.83 0-1.5-.67-1.5-1.5V5.25c0-.83.67-1.5 1.5-1.5Z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path d="M13.75 3.75v4.75h4.75" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" />
      <path d="M8.5 12h7M8.5 15.5h5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

export function ReceiptCheckIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5.5 4.75c0-.69.56-1.25 1.25-1.25h10.5c.69 0 1.25.56 1.25 1.25v14.75l-2.6-1.65-2.6 1.65-2.6-1.65-2.6 1.65-2.6-1.65V4.75Z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path d="M9 9.5l2 2 4-4" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9 14.25h6" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}

export function ExpenseIcon({ className = 'w-5 h-5', active = false }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect
        x="3.75"
        y="4.75"
        width="16.5"
        height="14.5"
        rx="2"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.14 : 0}
        stroke="currentColor"
        strokeWidth="1.65"
      />
      <path d="M7.5 9.75h5.5M7.5 13.75h3.5" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
      <path
        d="M15.75 9.75v5.5m0 0l-2-2m2 2l2-2"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
