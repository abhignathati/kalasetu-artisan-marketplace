import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { Sparkles, ChevronDown, ChevronUp } from 'lucide-react';

export default function MatchScoreBadge({
  score = 0,
  breakdown = null,
  showBreakdownToggle = false,
  className = '',
  style = {},
}) {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);

  // Color coding based on match score
  let theme = {
    bg: '#ecfdf5',
    color: '#065f46',
    border: '#a7f3d0',
    dot: '#10b981',
  };

  if (score < 60) {
    theme = {
      bg: '#f1f5f9',
      color: '#475569',
      border: '#cbd5e1',
      dot: '#94a3b8',
    };
  } else if (score < 80) {
    theme = {
      bg: '#fef3c7',
      color: '#92400e',
      border: '#fde68a',
      dot: '#f59e0b',
    };
  }

  return (
    <div style={{ position: 'relative', display: 'inline-block', ...style }} className={className}>
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '4px 10px',
          borderRadius: '9999px',
          fontSize: '0.75rem',
          fontWeight: 700,
          backgroundColor: theme.bg,
          color: theme.color,
          border: `1px solid ${theme.border}`,
          boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
          whiteSpace: 'nowrap',
          userSelect: 'none',
        }}
      >
        <span
          style={{
            width: '7px',
            height: '7px',
            borderRadius: '50%',
            backgroundColor: theme.dot,
            display: 'inline-block',
          }}
        />
        <span>{t('matchScore', { score })}</span>
        {showBreakdownToggle && breakdown && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsOpen(!isOpen);
            }}
            aria-label="Toggle match score breakdown"
            style={{
              marginLeft: '2px',
              padding: '2px',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: 'inherit',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%',
            }}
          >
            {isOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
        )}
      </div>

      {/* Expandable Breakdown Popover */}
      {isOpen && breakdown && (
        <div
          style={{
            position: 'absolute',
            right: 0,
            top: 'calc(100% + 8px)',
            zIndex: 40,
            width: '260px',
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
            border: '1px solid #e2e8f0',
            padding: '0.85rem 1rem',
            fontSize: '0.78rem',
            color: '#334155',
            boxSizing: 'border-box',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontWeight: 700,
              color: '#1e293b',
              borderBottom: '1px solid #f1f5f9',
              paddingBottom: '0.5rem',
              marginBottom: '0.5rem',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <Sparkles size={14} color="#B85C38" />
              <span>{t('matchBreakdown')}</span>
            </span>
            <span style={{ color: '#B85C38', fontWeight: 800 }}>{score}/100</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#64748b' }}>{t('categoryMatch')} (30):</span>
              <span style={{ fontWeight: 600, color: '#1e293b' }}>+{breakdown.category_match || 0}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#64748b' }}>{t('productPreference')} (25):</span>
              <span style={{ fontWeight: 600, color: '#1e293b' }}>+{breakdown.product_preference || 0}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#64748b' }}>{t('locationRelevance')} (15):</span>
              <span style={{ fontWeight: 600, color: '#1e293b' }}>+{breakdown.location_relevance || 0}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#64748b' }}>{t('pricePreference')} (15):</span>
              <span style={{ fontWeight: 600, color: '#1e293b' }}>+{breakdown.price_preference || 0}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#64748b' }}>{t('productAvailability')} (10):</span>
              <span style={{ fontWeight: 600, color: '#1e293b' }}>+{breakdown.product_availability || 0}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#64748b' }}>{t('languagePreference')} (5):</span>
              <span style={{ fontWeight: 600, color: '#1e293b' }}>+{breakdown.language_preference || 0}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
