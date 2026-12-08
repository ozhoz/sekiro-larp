import React from 'react';

export function AshinaCrestSvg({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <circle cx="32" cy="32" r="29" stroke="#c89d54" strokeWidth="1.5" strokeOpacity="0.65" />
      <circle cx="32" cy="32" r="24" stroke="#9e2424" strokeWidth="1.2" strokeOpacity="0.7" />
      {/* Crossed katana silhouettes */}
      <path
        d="M15 47L45 17L49 13L47 19L17 49L15 47Z"
        fill="#ede8dc"
        stroke="#0b0c10"
        strokeWidth="1"
      />
      <path
        d="M49 47L19 17L15 13L17 19L47 49L49 47Z"
        fill="#c89d54"
        stroke="#0b0c10"
        strokeWidth="1"
      />
      {/* Central diamond crest */}
      <path
        d="M32 22L40 32L32 42L24 32L32 22Z"
        fill="#9e2424"
        stroke="#ede8dc"
        strokeWidth="1.4"
      />
      <circle cx="32" cy="32" r="3" fill="#ede8dc" />
    </svg>
  );
}

export function DeathblowPipIcon({
  filled,
  className = 'w-5 h-5',
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle
        cx="12"
        cy="12"
        r="9.5"
        fill={filled ? '#9e2424' : '#181a20'}
        stroke={filled ? '#f0b865' : '#4a4d57'}
        strokeWidth="1.6"
      />
      {filled && (
        <>
          <circle cx="12" cy="12" r="5" fill="#dc2626" />
          <path d="M8 12H16M12 8V16" stroke="#fde68a" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function ResurrectionNodeIcon({
  filled,
  className = 'w-5 h-5',
}: {
  filled: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 3C15.5 7 19 10.5 19 14.5C19 18.2 15.9 21 12 21C8.1 21 5 18.2 5 14.5C5 10.5 8.5 7 12 3Z"
        fill={filled ? '#c84b61' : '#181a20'}
        stroke={filled ? '#f5d0d6' : '#454852'}
        strokeWidth="1.5"
      />
      {filled && (
        <path
          d="M12 7.5C13.8 10 15.2 12 15.2 14.2C15.2 16 13.8 17.4 12 17.4"
          stroke="#fff1f2"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function GourdIcon({
  empty,
  className = 'w-6 h-6',
}: {
  empty: boolean;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M10 3H14V5.2C14 5.9 15.5 6.8 15.5 8.8C15.5 10.4 14.2 11.4 14.2 11.9C14.2 12.4 17 13.6 17 16.8C17 19.6 14.8 21.5 12 21.5C9.2 21.5 7 19.6 7 16.8C7 13.6 9.8 12.4 9.8 11.9C9.8 11.4 8.5 10.4 8.5 8.8C8.5 6.8 10 5.9 10 5.2V3Z"
        fill={empty ? '#1b1d24' : '#3a7d5c'}
        stroke={empty ? '#4b505c' : '#d6c396'}
        strokeWidth="1.5"
      />
      {!empty && (
        <path
          d="M9.6 16.2C9.6 17.8 10.7 19 12 19"
          stroke="#a7f3d0"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function ShurikenEmblemIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z"
        fill="#d1d5db"
        stroke="#0b0c10"
        strokeWidth="1.2"
      />
      <circle cx="12" cy="12" r="2.2" fill="#0b0c10" />
    </svg>
  );
}
