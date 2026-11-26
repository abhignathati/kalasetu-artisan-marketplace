import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { getProductImageUrl } from '../../services/api';
import MatchScoreBadge from './MatchScoreBadge';
import {
  Package,
  MapPin,
  Sparkles,
  Bookmark,
  BookmarkCheck,
  X,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';

export default function RecommendedProductCard({
  item,
  onDismiss,
  onToggleFavourite,
  className = '',
  style = {},
}) {
  const { t, getLocalizedCategory } = useLanguage();
  const [isFav, setIsFav] = useState(item.is_favourite || false);
  const [favLoading, setFavLoading] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const product = item.product || {};
  const artisan = item.artisan || {};
  const score = item.match_score || 0;
  const breakdown = item.score_breakdown || {};
  const reasons = item.match_reasons || [];

  const handleFavClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (favLoading) return;
    setFavLoading(true);
    const nextState = !isFav;
    setIsFav(nextState);
    if (onToggleFavourite) {
      await onToggleFavourite(product.id, nextState);
    }
    setFavLoading(false);
  };

  const handleDismissClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (dismissing) return;
    setDismissing(true);
    if (onDismiss) {
      await onDismiss(product.id);
    }
  };

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        border: isHovered ? '1px solid #B85C38' : '1px solid #e7dfd5',
        boxShadow: isHovered
          ? '0 10px 25px -5px rgba(184, 92, 56, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.04)'
          : '0 2px 8px rgba(0, 0, 0, 0.04)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        transition: 'border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease',
        transform: isHovered ? 'translateY(-2px)' : 'none',
        ...style,
      }}
      className={className}
    >
      {/* Top Floating Controls */}
      <div
        style={{
          position: 'absolute',
          top: '10px',
          left: '10px',
          right: '10px',
          zIndex: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          pointerEvents: 'none',
        }}
      >
        <div style={{ pointerEvents: 'auto' }}>
          <MatchScoreBadge score={score} breakdown={breakdown} showBreakdownToggle={true} />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', pointerEvents: 'auto' }}>
          {/* Favourite Button */}
          <button
            type="button"
            onClick={handleFavClick}
            disabled={favLoading}
            title={isFav ? t('savedToFavourites') : t('saveToFavourites')}
            style={{
              padding: '7px',
              borderRadius: '50%',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isFav ? '#B85C38' : 'rgba(255, 255, 255, 0.92)',
              color: isFav ? '#ffffff' : '#475569',
              boxShadow: '0 2px 5px rgba(0,0,0,0.12)',
              transition: 'all 0.15s ease',
            }}
          >
            {isFav ? <BookmarkCheck size={15} style={{ fill: '#ffffff' }} /> : <Bookmark size={15} />}
          </button>

          {/* Dismiss Button */}
          {onDismiss && (
            <button
              type="button"
              onClick={handleDismissClick}
              disabled={dismissing}
              title={t('dismissRecommendation')}
              style={{
                padding: '7px',
                borderRadius: '50%',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'rgba(255, 255, 255, 0.92)',
                color: '#64748b',
                boxShadow: '0 2px 5px rgba(0,0,0,0.12)',
                transition: 'all 0.15s ease',
              }}
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Product Image Link */}
      <Link
        to={`/products/${product.id}`}
        style={{
          display: 'block',
          position: 'relative',
          width: '100%',
          height: '210px',
          backgroundColor: '#f6f1eb',
          overflow: 'hidden',
          textDecoration: 'none',
        }}
      >
        {product.image_url ? (
          <img
            src={getProductImageUrl(product.image_url)}
            alt={product.title}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              transition: 'transform 0.35s ease',
              transform: isHovered ? 'scale(1.04)' : 'scale(1)',
            }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#cbd5e1',
            }}
          >
            <Package size={44} />
          </div>
        )}

        {/* Living Wage Verified Badge */}
        <div
          style={{
            position: 'absolute',
            bottom: '8px',
            left: '8px',
            backgroundColor: 'rgba(255, 255, 255, 0.94)',
            backdropFilter: 'blur(4px)',
            color: '#15803d',
            padding: '3px 8px',
            borderRadius: '9999px',
            fontSize: '0.7rem',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.08)',
          }}
        >
          <ShieldCheck size={13} style={{ color: '#16a34a' }} />
          <span>Fair Direct Living Wage</span>
        </div>
      </Link>

      {/* Card Body */}
      <div
        style={{
          padding: '1rem 1.15rem 1.15rem',
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div>
          {/* Category & Region */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.72rem',
              marginBottom: '0.35rem',
            }}
          >
            <span
              style={{
                fontWeight: 700,
                color: '#B85C38',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              {getLocalizedCategory(product.category_name)}
            </span>
            {artisan.state && (
              <span
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                  color: '#64748b',
                  fontSize: '0.72rem',
                }}
              >
                <MapPin size={12} color="#94a3b8" />
                <span>{artisan.state}</span>
              </span>
            )}
          </div>

          {/* Product Title */}
          <Link
            to={`/products/${product.id}`}
            style={{
              display: '-webkit-box',
              WebkitLineClamp: 1,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              fontWeight: 700,
              fontSize: '0.95rem',
              color: isHovered ? '#B85C38' : '#1b2a4a',
              textDecoration: 'none',
              lineHeight: 1.35,
              transition: 'color 0.15s ease',
            }}
          >
            {product.title}
          </Link>

          {/* Artisan Name */}
          <p
            style={{
              fontSize: '0.78rem',
              color: '#64748b',
              margin: '0.2rem 0 0 0',
            }}
          >
            By{' '}
            <span style={{ fontWeight: 600, color: '#334155' }}>
              {artisan.full_name || 'Master Artisan'}
            </span>
          </p>

          {/* Key Match Reasons Chips */}
          {reasons && reasons.length > 0 && (
            <div style={{ marginTop: '0.65rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {reasons.slice(0, 2).map((reason, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    fontSize: '0.72rem',
                    color: '#065f46',
                    backgroundColor: '#ecfdf5',
                    border: '1px solid #d1fae5',
                    borderRadius: '6px',
                    padding: '3px 7px',
                    lineHeight: 1.25,
                  }}
                >
                  <Sparkles size={11} style={{ color: '#059669', flexShrink: 0 }} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {reason}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Price & Action Row */}
        <div
          style={{
            borderTop: '1px solid #f1ede8',
            paddingTop: '0.75rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
          }}
        >
          <div>
            <span
              style={{
                fontSize: '0.66rem',
                textTransform: 'uppercase',
                color: '#64748b',
                fontWeight: 600,
                display: 'block',
                letterSpacing: '0.03em',
              }}
            >
              Direct Price
            </span>
            <span style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1b2a4a' }}>
              ₹{Number(product.base_price || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
            </span>
          </div>

          <Link
            to={`/products/${product.id}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              backgroundColor: '#B85C38',
              color: '#ffffff',
              textDecoration: 'none',
              padding: '0.45rem 0.85rem',
              borderRadius: '8px',
              fontSize: '0.78rem',
              fontWeight: 700,
              boxShadow: '0 2px 4px rgba(184, 92, 56, 0.25)',
              transition: 'background-color 0.15s ease',
            }}
          >
            <span>View</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </div>
  );
}
