import React from 'react';
import { Link } from 'react-router-dom';

/**
 * KalaSetu Brand Logo Component
 * Concept:
 * - Setu (Bridge): Curved architectural bridge connecting two banks (Artisans <-> Patrons)
 * - Kala (Art/Craft): Traditional Indian craft diamond & loom suspension threads in warm gold
 * - Brand Colors:
 *   Terracotta: #B85C38
 *   Cream: #F8F1E7
 *   Deep Navy: #24364B
 *   Warm Gold Accent: #D97706 / #F59E0B / #FDE68A
 */
export default function KalaSetuLogo({
  variant = 'default', // 'default' (navy + terracotta), 'light' (white + gold), 'icon' (mark only)
  size = 'md', // 'sm' (32px), 'md' (40px), 'lg' (48px)
  showTagline = false,
  linkTo = '/',
  subtitle = null,
  style = {},
}) {
  const iconSizes = {
    sm: 34,
    md: 40,
    lg: 50,
  };
  const iconPx = iconSizes[size] || 40;

  const textSizes = {
    sm: { title: '1.18rem', sub: '0.68rem' },
    md: { title: '1.38rem', sub: '0.72rem' },
    lg: { title: '1.65rem', sub: '0.8rem' },
  };
  const { title: titleSize, sub: subSize } = textSizes[size] || textSizes.md;

  const isLight = variant === 'light';

  const logoIcon = (
    <svg
      width={iconPx}
      height={iconPx}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{
        flexShrink: 0,
        borderRadius: `${Math.round(iconPx * 0.25)}px`,
        boxShadow: isLight
          ? '0 3px 10px rgba(0, 0, 0, 0.2)'
          : '0 4px 10px rgba(184, 92, 56, 0.25)',
      }}
    >
      {/* Background Badge in Rich Terracotta Gradient */}
      <rect width="48" height="48" rx="12" fill="url(#ksGradient)" />

      {/* Decorative Gold Craft Warp Accent */}
      <circle cx="24" cy="9" r="2" fill="#FDE68A" />

      {/* Central Kala Craft Diamond Motif (Weaving / Art) */}
      <path
        d="M24 13L29 18L24 23L19 18Z"
        fill="#FDE68A"
        stroke="#FFFFFF"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <circle cx="24" cy="18" r="1.5" fill="#B85C38" />

      {/* Vertical Loom / Suspension Threads */}
      <line x1="19" y1="18" x2="19" y2="31" stroke="#FDE68A" strokeWidth="1" strokeDasharray="1.5 1.5" opacity="0.85" />
      <line x1="24" y1="23" x2="24" y2="31" stroke="#FFFFFF" strokeWidth="1.2" />
      <line x1="29" y1="18" x2="29" y2="31" stroke="#FDE68A" strokeWidth="1" strokeDasharray="1.5 1.5" opacity="0.85" />

      {/* The Setu (Graceful Bridge Arch Connecting Artisans to Buyers) */}
      <path
        d="M9 32C14 21 34 21 39 32"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
      />

      {/* Bridge Deck Base / River Foundation */}
      <path
        d="M8 33.5H40"
        stroke="#FDE68A"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* Foundation Pillars */}
      <path d="M11 33.5V38.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
      <path d="M37 33.5V38.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />

      {/* Subtle River Wave of Flowing Commerce */}
      <path
        d="M13 41.5C18 39.5 30 43.5 35 41.5"
        stroke="#FDE68A"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.8"
      />

      {/* Gradient Definitions */}
      <defs>
        <linearGradient id="ksGradient" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop stopColor="#B85C38" />
          <stop offset="0.65" stopColor="#9C3B19" />
          <stop offset="1" stopColor="#7E2D12" />
        </linearGradient>
      </defs>
    </svg>
  );

  if (variant === 'icon') {
    return linkTo ? (
      <Link to={linkTo} style={{ display: 'inline-flex', textDecoration: 'none', ...style }}>
        {logoIcon}
      </Link>
    ) : (
      <span style={{ display: 'inline-flex', ...style }}>{logoIcon}</span>
    );
  }

  const content = (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', ...style }}>
      {logoIcon}
      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', fontFamily: 'serif', letterSpacing: '-0.02em' }}>
          <span
            style={{
              fontSize: titleSize,
              fontWeight: 800,
              color: isLight ? '#FFFFFF' : '#24364B',
              letterSpacing: '-0.01em',
            }}
          >
            Kala
          </span>
          <span
            style={{
              fontSize: titleSize,
              fontWeight: 800,
              color: isLight ? '#F59E0B' : '#B85C38',
              letterSpacing: '-0.01em',
            }}
          >
            Setu
          </span>
        </div>
        {subtitle ? (
          <span
            style={{
              fontSize: subSize,
              fontWeight: 700,
              color: isLight ? '#FDE68A' : '#78350F',
              marginTop: '0.2rem',
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
            }}
          >
            {subtitle}
          </span>
        ) : showTagline ? (
          <span
            style={{
              fontSize: subSize,
              fontWeight: 500,
              color: isLight ? '#CBD5E1' : '#64748B',
              marginTop: '0.2rem',
              letterSpacing: '-0.01em',
            }}
          >
            Bridging Artisans to the World
          </span>
        ) : null}
      </div>
    </div>
  );

  if (!linkTo) {
    return content;
  }

  return (
    <Link to={linkTo} style={{ textDecoration: 'none', display: 'inline-flex' }}>
      {content}
    </Link>
  );
}
