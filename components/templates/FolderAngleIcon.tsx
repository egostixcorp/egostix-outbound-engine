'use client';

import React from 'react';

interface FolderAngleIconProps {
  fileCount?: number;
  className?: string;
}

/**
 * Custom SVG desktop-style folder icon with peeking document cards
 * whose count (0..3) reflects how many Touch templates are saved inside.
 */
export default function FolderAngleIcon({
  fileCount = 0,
  className = 'w-20 h-16',
}: FolderAngleIconProps) {
  const count = Math.max(0, Math.min(3, fileCount));

  return (
    <svg
      viewBox="0 0 120 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="folderPocketGrad" x1="60" y1="42" x2="60" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="45%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>

      {/* Backplate */}
      <path
        d="M8 18C8 12.4772 12.4772 8 18 8H42.5C45.9 8 49.05 9.7 50.9 12.5L54.2 17.5C55.3 19.1 57.1 20 59 20H102C107.523 20 112 24.4772 112 30V78C112 83.5228 107.523 88 102 88H18C12.4772 88 8 83.5228 8 78V18Z"
        fill="#0b1120"
      />

      {/* Peeking Document Cards (0, 1, 2, or 3) */}
      {count >= 1 && (
        <g>
          <rect x="20" y="27" width="38" height="32" rx="5" fill="#e2e8f0" />
          <rect x="25" y="34" width="20" height="2.5" rx="1.25" fill="#cbd5e1" />
          <rect x="25" y="39" width="26" height="2.5" rx="1.25" fill="#cbd5e1" />
        </g>
      )}
      {count >= 2 && (
        <g>
          <rect x="64" y="29" width="36" height="30" rx="5" fill="#e2e8f0" />
          <rect x="69" y="36" width="18" height="2.5" rx="1.25" fill="#cbd5e1" />
        </g>
      )}
      {count >= 3 && (
        <g transform="rotate(4 60 36)">
          <rect x="40" y="20" width="42" height="36" rx="5.5" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="0.8" />
          <rect x="46" y="27" width="22" height="3" rx="1.5" fill="#cbd5e1" />
          <rect x="46" y="33" width="28" height="2.5" rx="1.25" fill="#e2e8f0" />
          <rect x="46" y="38" width="24" height="2.5" rx="1.25" fill="#e2e8f0" />
        </g>
      )}

      {/* Front Pocket */}
      <rect
        x="8"
        y="42"
        width="104"
        height="46"
        rx="10"
        fill="url(#folderPocketGrad)"
        stroke="#020617"
        strokeWidth="1.5"
      />
      {/* Subtle top highlight & bottom groove */}
      <line x1="16" y1="43.5" x2="104" y2="43.5" stroke="#475569" strokeOpacity="0.45" strokeWidth="1" />
      <line x1="22" y1="74" x2="98" y2="74" stroke="#020617" strokeOpacity="0.4" strokeWidth="1" />
      <line x1="22" y1="78" x2="98" y2="78" stroke="#020617" strokeOpacity="0.4" strokeWidth="1" />
    </svg>
  );
}
