import type { RouteId } from '../../app/routes.ts';

interface FeatureIconProps {
  readonly routeId: RouteId;
  readonly size?: number;
}

export function FeatureIcon({ routeId, size = 20 }: FeatureIconProps) {
  const sharedProps = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  };

  switch (routeId) {
    case 'home':
      return (
        <svg {...sharedProps}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
    case 'positioning':
      return (
        <svg {...sharedProps}>
          <circle cx="12" cy="12" r="6" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
          <line x1="12" y1="2" x2="12" y2="5" />
          <line x1="12" y1="19" x2="12" y2="22" />
          <line x1="2" y1="12" x2="5" y2="12" />
          <line x1="19" y1="12" x2="22" y2="12" />
        </svg>
      );
    case 'coordinate':
      return (
        <svg {...sharedProps}>
          <path d="M7 7h11l-3-3" />
          <path d="M17 17H6l3 3" />
          <circle cx="5" cy="7" r="1.5" />
          <circle cx="19" cy="17" r="1.5" />
        </svg>
      );
    case 'projection':
      return (
        <svg {...sharedProps}>
          <circle cx="12" cy="12" r="9" />
          <ellipse cx="12" cy="12" rx="4.5" ry="9" />
          <line x1="3" y1="12" x2="21" y2="12" />
          <line x1="5" y1="7.5" x2="19" y2="7.5" />
          <line x1="5" y1="16.5" x2="19" y2="16.5" />
        </svg>
      );
    case 'helmert':
      return (
        <svg {...sharedProps}>
          <line x1="12" y1="12" x2="12" y2="3" />
          <polyline points="9,6 12,3 15,6" />
          <line x1="12" y1="12" x2="20" y2="16.5" />
          <polyline points="17.5,18 20,16.5 19.5,13.5" />
          <line x1="12" y1="12" x2="4" y2="16.5" />
          <polyline points="4.5,13.5 4,16.5 6.5,18" />
        </svg>
      );
    case 'map':
      return (
        <svg {...sharedProps}>
          <polygon points="3,6 9,4 15,7 21,5 21,18 15,20 9,17 3,19" />
          <line x1="9" y1="4" x2="9" y2="17" />
          <line x1="15" y1="7" x2="15" y2="20" />
        </svg>
      );
    case 'calculator':
      return (
        <svg {...sharedProps}>
          <polygon points="4,19 12,5 20,19" />
          <line x1="12" y1="11" x2="12" y2="19" />
          <circle cx="12" cy="19" r="1" fill="currentColor" />
        </svg>
      );
    case 'points':
      return (
        <svg {...sharedProps}>
          <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" />
          <circle cx="12" cy="11" r="2.2" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...sharedProps}>
          <circle cx="12" cy="12" r="3.2" />
          <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.4.9z" />
        </svg>
      );
    case 'about':
      return (
        <svg {...sharedProps}>
          <circle cx="12" cy="12" r="9" />
          <line x1="12" y1="16" x2="12" y2="11" />
          <circle cx="12" cy="8" r="0.8" fill="currentColor" />
        </svg>
      );
  }
}
