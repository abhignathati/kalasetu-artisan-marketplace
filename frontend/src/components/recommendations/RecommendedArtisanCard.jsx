import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { getProductImageUrl } from '../../services/api';
import MatchScoreBadge from './MatchScoreBadge';
import {
  User,
  MapPin,
  Sparkles,
  Store,
  Package,
  Award,
  ArrowRight,
} from 'lucide-react';

export default function RecommendedArtisanCard({
  item,
  className = '',
  style = {},
}) {
  const { t, getLocalizedCategory } = useLanguage();
  const [isHovered, setIsHovered] = useState(false);

  const artisan = item.artisan || {};
  const score = item.match_score || 0;
  const breakdown = item.score_breakdown || {};
  const reasons = item.match_reasons || [];
  const sampleProducts = artisan.sample_products || [];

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
        padding: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: '1rem',
        transition: 'border-color 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease',
        transform: isHovered ? 'translateY(-2px)' : 'none',
        ...style,
      }}
      className={className}
    >
      <div>
        {/* Header: Avatar, Name, Category, Location & Match Score */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '12px',
                backgroundColor: '#fef3c7',
                color: '#B85C38',
                border: '1px solid #fde68a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '1.2rem',
                flexShrink: 0,
              }}
            >
              {artisan.full_name ? artisan.full_name.charAt(0) : <User size={22} />}
            </div>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#1b2a4a', margin: 0, lineHeight: 1.25 }}>
                {artisan.full_name}
              </h3>
              <p style={{ fontSize: '0.78rem', fontWeight: 600, color: '#B85C38', margin: '2px 0 0 0' }}>
                {getLocalizedCategory(artisan.craft_category) || artisan.craft_type || 'Master Craftsperson'}
              </p>
              {artisan.state && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '0.72rem',
                    color: '#64748b',
                    marginTop: '2px',
                  }}
                >
                  <MapPin size={11} color="#94a3b8" />
                  <span>
                    {artisan.district ? `${artisan.district}, ` : ''}{artisan.state}
                  </span>
                </div>
              )}
            </div>
          </div>

          <MatchScoreBadge score={score} breakdown={breakdown} showBreakdownToggle={true} />
        </div>

        {/* Heritage Story Bio Snippet */}
        {artisan.bio && (
          <p
            style={{
              fontSize: '0.78rem',
              fontStyle: 'italic',
              color: '#475569',
              backgroundColor: '#faf7f2',
              padding: '0.65rem 0.85rem',
              borderRadius: '10px',
              border: '1px solid #f0eae1',
              margin: '0.75rem 0 0 0',
              lineHeight: 1.45,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            "{artisan.bio}"
          </p>
        )}

        {/* Experience & Active Crafts Stats */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.75rem', fontSize: '0.75rem' }}>
          {artisan.years_of_experience > 0 && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                backgroundColor: '#fef3c7',
                color: '#92400e',
                padding: '3px 8px',
                borderRadius: '6px',
                fontWeight: 600,
                border: '1px solid #fde68a',
              }}
            >
              <Award size={13} style={{ color: '#b45309' }} />
              <span>{artisan.years_of_experience}+ Years Heritage</span>
            </span>
          )}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#64748b' }}>
            <Package size={13} color="#94a3b8" />
            <span>{t('activeCraftsCount', { count: artisan.active_products_count || sampleProducts.length })}</span>
          </span>
        </div>

        {/* Match Reasons Chips */}
        {reasons && reasons.length > 0 && (
          <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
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

        {/* Featured Workshop Crafts Preview */}
        {sampleProducts && sampleProducts.length > 0 && (
          <div style={{ marginTop: '0.85rem', paddingTop: '0.75rem', borderTop: '1px solid #f1ede8' }}>
            <span
              style={{
                fontSize: '0.7rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                color: '#64748b',
                letterSpacing: '0.04em',
                display: 'block',
                marginBottom: '0.5rem',
              }}
            >
              Featured Workshop Crafts:
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
              {sampleProducts.slice(0, 3).map((prod) => (
                <Link
                  key={prod.id}
                  to={`/products/${prod.id}`}
                  style={{
                    display: 'block',
                    position: 'relative',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    border: '1px solid #e2e8f0',
                    aspectRatio: '1 / 1',
                    backgroundColor: '#f8fafc',
                    textDecoration: 'none',
                  }}
                  title={prod.title}
                >
                  {prod.image_url ? (
                    <img
                      src={getProductImageUrl(prod.image_url)}
                      alt={prod.title}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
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
                      <Package size={16} />
                    </div>
                  )}
                  <span
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      backgroundColor: 'rgba(27, 42, 74, 0.85)',
                      color: '#ffffff',
                      fontSize: '0.65rem',
                      fontWeight: 700,
                      padding: '2px 4px',
                      textAlign: 'center',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    ₹{Number(prod.base_price || 0).toLocaleString('en-IN')}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Action Button */}
      <div style={{ paddingTop: '0.75rem', borderTop: '1px solid #f1ede8', display: 'flex', justifyContent: 'flex-end' }}>
        <Link
          to={`/artisans/${artisan.id}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            backgroundColor: '#B85C38',
            color: '#ffffff',
            textDecoration: 'none',
            padding: '0.5rem 1rem',
            borderRadius: '9px',
            fontSize: '0.8rem',
            fontWeight: 700,
            boxShadow: '0 2px 4px rgba(184, 92, 56, 0.25)',
            transition: 'background-color 0.15s ease',
          }}
        >
          <Store size={14} />
          <span>{t('viewArtisanShop')}</span>
          <ArrowRight size={13} />
        </Link>
      </div>
    </div>
  );
}
