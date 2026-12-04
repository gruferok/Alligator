import React from 'react';
import { APP_ICON_PRESETS } from '../core/customizationCatalog';

interface AppLogoBadgeProps {
  presetId: string;
  size?: 'sm' | 'md' | 'lg';
  rounded?: 'xl' | '2xl';
  className?: string;
}

export const AppLogoBadge: React.FC<AppLogoBadgeProps> = ({
  presetId,
  size = 'md',
  rounded = '2xl',
  className = '',
}) => {
  const preset =
    APP_ICON_PRESETS.find((p) => p.id === presetId) ?? APP_ICON_PRESETS[0];

  const dimClass =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-14 h-14' : 'w-12 h-12';
  const roundedClass = rounded === 'xl' ? 'rounded-xl' : 'rounded-2xl';

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center shrink-0 select-none shadow-md ${dimClass} ${roundedClass} ${className}`}
      style={{ background: preset.bgStyle, color: preset.fgColor }}
    >
      {/* Subtle pattern overlays matching custom app icon styles */}
      {preset.pattern === 'circuit' && (
        <svg
          viewBox="0 0 48 48"
          className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
        >
          <path d="M4 12h10l4 4h10M8 36h12l4-4h18M34 4v10l4 4" />
          <circle cx="14" cy="12" r="1.5" fill="currentColor" />
          <circle cx="28" cy="16" r="1.5" fill="currentColor" />
          <circle cx="24" cy="32" r="1.5" fill="currentColor" />
        </svg>
      )}
      {preset.pattern === 'stars' && (
        <svg
          viewBox="0 0 48 48"
          className="absolute inset-0 w-full h-full opacity-70 pointer-events-none"
          fill="currentColor"
        >
          <circle cx="10" cy="11" r="1" />
          <circle cx="38" cy="9" r="1.2" />
          <circle cx="13" cy="37" r="0.9" />
          <circle cx="37" cy="36" r="1.3" />
          <circle cx="24" cy="7" r="0.8" />
        </svg>
      )}
      {preset.pattern === 'halftone' && (
        <div
          className="absolute inset-0 opacity-20 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle, #000000 1.2px, transparent 1.2px)',
            backgroundSize: '6px 6px',
          }}
        />
      )}
      {preset.pattern === 'sakura' && (
        <svg
          viewBox="0 0 48 48"
          className="absolute inset-0 w-full h-full opacity-50 pointer-events-none"
          fill="#fdf2f8"
        >
          <circle cx="10" cy="10" r="2.2" />
          <circle cx="38" cy="14" r="1.8" />
          <circle cx="14" cy="38" r="2" />
          <circle cx="35" cy="39" r="1.6" />
        </svg>
      )}
      {preset.pattern === 'camo' && (
        <svg
          viewBox="0 0 48 48"
          className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
          fill="#1a2e05"
        >
          <ellipse cx="12" cy="14" rx="8" ry="5" />
          <ellipse cx="36" cy="34" rx="9" ry="6" />
          <ellipse cx="34" cy="10" rx="6" ry="4" />
        </svg>
      )}

      {/* Custom Alligator Geometric Emblem */}
      <svg
        viewBox="0 0 32 32"
        className="relative z-10 w-[58%] h-[58%]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          d="M6 21C6 13.5 11 8 18 8C23.2 8 27 11.4 27 16C27 17.5 25.8 18.5 24 18.5H17L15 20.5H23.5C22.2 23 19.3 24.5 15.5 24.5C10.2 24.5 6 23.2 6 21Z"
          fill="currentColor"
        />
        <circle cx="19.5" cy="12.5" r="1.6" fill="rgba(0,0,0,0.45)" />
        <path
          d="M17.5 18.5L19 16.8L20.5 18.5L22 16.8L23.5 18.5"
          stroke="rgba(0,0,0,0.45)"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
