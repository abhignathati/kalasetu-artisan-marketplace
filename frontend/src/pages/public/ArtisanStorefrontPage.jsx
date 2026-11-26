import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { getArtisanStorefront, getProductImageUrl } from '../../services/api';
import {
  ArrowLeft,
  MapPin,
  Sparkles,
  Package,
  Store,
  Clock,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  Tag,
} from 'lucide-react';

export default function ArtisanStorefrontPage() {
  const { id } = useParams();
  const { t, getLocalizedCategory } = useLanguage();

  const [storefront, setStorefront] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function loadStorefront() {
      setLoading(true);
      setError(null);
      try {
        const res = await getArtisanStorefront(id);
        if (isMounted) {
          if (res.status === 'success' && (res.data || res.artisan)) {
            const storefrontData = res.data || { artisan: res.artisan, products: res.products || [] };
            setStorefront(storefrontData);
          } else {
            setError(res.message || 'Artisan storefront not found');
          }
        }
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.message || 'Error loading artisan storefront');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadStorefront();
    return () => {
      isMounted = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div style={{ maxWidth: '1000px', margin: '3rem auto', textAlign: 'center', padding: '2rem' }}>
        <p style={{ color: '#b45309', fontSize: '1.1rem', fontWeight: 600 }}>{t('loading')}</p>
      </div>
    );
  }

  if (error || !storefront) {
    return (
      <div style={{ maxWidth: '650px', margin: '4rem auto', textAlign: 'center', padding: '2rem' }}>
        <div
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '12px',
            padding: '2rem',
            color: '#991b1b',
            marginBottom: '1.5rem',
          }}
        >
          <AlertCircle size={40} style={{ margin: '0 auto 0.75rem' }} />
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: '0 0 0.5rem 0' }}>
            Storefront Unavailable
          </h2>
          <p style={{ margin: 0 }}>{error || 'This artisan profile is not available.'}</p>
        </div>
        <Link
          to="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            backgroundColor: '#b45309',
            color: '#ffffff',
            padding: '0.65rem 1.25rem',
            borderRadius: '8px',
            textDecoration: 'none',
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={16} />
          <span>{t('backToMarketplace')}</span>
        </Link>
      </div>
    );
  }

  const { artisan, products = [] } = storefront;
  const locationString = [
    artisan.village_or_town,
    artisan.district,
    artisan.state,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div style={{ maxWidth: '1150px', margin: '0 auto', padding: '1.5rem 1.25rem 4rem' }}>
      {/* Back button */}
      <div style={{ marginBottom: '1.5rem' }}>
        <Link
          to="/"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            color: '#78350f',
            textDecoration: 'none',
            fontSize: '0.9rem',
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={16} />
          <span>{t('backToMarketplace')}</span>
        </Link>
      </div>

      {/* Artisan Profile Hero Header */}
      <section
        style={{
          background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 50%, #fde68a 100%)',
          borderRadius: '20px',
          padding: '2.5rem 2rem',
          border: '1px solid #fcd34d',
          marginBottom: '2.5rem',
          boxShadow: '0 4px 15px rgba(180, 83, 9, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1.5rem' }}>
          <div style={{ flex: 1, minWidth: '280px' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', backgroundColor: '#ffffff', padding: '0.3rem 0.8rem', borderRadius: '15px', border: '1px solid #fde68a', color: '#b45309', fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.75rem' }}>
              <Store size={14} />
              <span>{t('artisanStorefront')}</span>
            </div>

            <h1 style={{ fontSize: '2.2rem', fontWeight: 800, color: '#78350f', margin: '0 0 0.5rem 0', lineHeight: 1.2 }}>
              {artisan.full_name}
            </h1>

            {/* Badges */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
              {artisan.craft_category && (
                <span
                  style={{
                    backgroundColor: '#78350f',
                    color: '#ffffff',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  {getLocalizedCategory(artisan.craft_category)}
                </span>
              )}

              {artisan.craft_type && (
                <span
                  style={{
                    backgroundColor: '#ffffff',
                    color: '#92400e',
                    border: '1px solid #fde68a',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                  }}
                >
                  {artisan.craft_type}
                </span>
              )}

              {artisan.years_of_experience && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.3rem',
                    backgroundColor: '#dcfce7',
                    color: '#166534',
                    padding: '0.25rem 0.75rem',
                    borderRadius: '6px',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                  }}
                >
                  <Clock size={13} />
                  <span>{t('yearsExperience', { years: artisan.years_of_experience })}</span>
                </span>
              )}
            </div>

            {locationString && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#92400e', fontSize: '0.9rem', marginBottom: '1rem', fontWeight: 500 }}>
                <MapPin size={16} color="#b45309" />
                <span>{locationString}</span>
              </div>
            )}

            {/* Public Heritage Bio */}
            {artisan.bio && (
              <p
                style={{
                  fontSize: '0.95rem',
                  lineHeight: 1.6,
                  color: '#451a03',
                  maxWidth: '750px',
                  margin: 0,
                  fontStyle: 'italic',
                }}
              >
                "{artisan.bio}"
              </p>
            )}
          </div>

          {/* Fair Living Wage Stamp */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              border: '1px solid #fde68a',
              padding: '1.25rem 1.5rem',
              textAlign: 'center',
              boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
            }}
          >
            <ShieldCheck size={28} color="#15803d" style={{ margin: '0 auto 0.4rem' }} />
            <strong style={{ display: 'block', fontSize: '0.9rem', color: '#166534' }}>
              {t('verifiedLivingWage')}
            </strong>
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
              Direct Artisan Linkage • 0% Middlemen Fees
            </span>
          </div>
        </div>
      </section>

      {/* Published Works by this Artisan */}
      <section>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 700, color: '#1e293b', margin: 0 }}>
            {t('artisanCrafts')} ({products.length})
          </h2>
        </div>

        {products.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              padding: '3rem 2rem',
              border: '1px dashed #cbd5e1',
            }}
          >
            <Package size={40} color="#94a3b8" style={{ margin: '0 auto 0.75rem' }} />
            <p style={{ color: '#64748b', fontSize: '0.95rem', margin: 0 }}>
              {t('noArtisanCrafts')}
            </p>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: '1.5rem',
            }}
          >
            {products.map((p) => {
              const imgUrl = getProductImageUrl(p.image_url);
              const priceDisplay = (p.base_price !== null && p.base_price !== undefined)
                ? `₹${Number(p.base_price).toLocaleString('en-IN')}`
                : p.price ? `₹${Number(p.price).toLocaleString('en-IN')}` : 'Price on request';

              return (
                <div
                  key={p.id}
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: '14px',
                    border: '1px solid #e2e8f0',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.03)',
                  }}
                >
                  <Link
                    to={`/products/${p.id}`}
                    style={{
                      position: 'relative',
                      display: 'block',
                      width: '100%',
                      paddingTop: '75%',
                      backgroundColor: '#f8fafc',
                    }}
                  >
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={p.title}
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          position: 'absolute',
                          top: 0,
                          left: 0,
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#94a3b8',
                        }}
                      >
                        <Package size={32} />
                      </div>
                    )}
                  </Link>

                  <div style={{ padding: '1.1rem', display: 'flex', flexDirection: 'column', flex: 1 }}>
                    <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#1e293b', margin: '0 0 0.5rem 0' }}>
                      <Link to={`/products/${p.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                        {p.title}
                      </Link>
                    </h3>

                    {p.materials && p.materials.length > 0 && (
                      <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0 0 0.75rem 0' }}>
                        {Array.isArray(p.materials) ? p.materials.join(', ') : p.materials}
                      </p>
                    )}

                    <div
                      style={{
                        marginTop: 'auto',
                        paddingTop: '0.75rem',
                        borderTop: '1px solid #f1f5f9',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <strong style={{ fontSize: '1.1rem', color: '#b45309', fontWeight: 800 }}>
                        {priceDisplay}
                      </strong>

                      <Link
                        to={`/products/${p.id}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          backgroundColor: '#fef3c7',
                          color: '#92400e',
                          padding: '0.4rem 0.75rem',
                          borderRadius: '6px',
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          textDecoration: 'none',
                        }}
                      >
                        <span>{t('viewCraftDetails')}</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
