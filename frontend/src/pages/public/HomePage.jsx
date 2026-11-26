import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../hooks/useAuth';
import { getFeaturedProducts, getMarketplaceProducts, getProductImageUrl } from '../../services/api';
import KalaSetuLogo from '../../components/common/KalaSetuLogo';
import {
  Sparkles,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  Mic,
  Languages,
  Camera,
  TrendingUp,
  Heart,
  Award,
  CheckCircle2,
  MapPin,
  Users,
  RefreshCw,
  SlidersHorizontal,
  Layers,
  ChevronRight,
  Star,
  Compass,
} from 'lucide-react';

export default function HomePage() {
  const { t, language } = useLanguage();
  const { isAuthenticated, role } = useAuth();
  const navigate = useNavigate();

  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productsError, setProductsError] = useState(null);

  // Fetch real featured products from backend API
  useEffect(() => {
    let isMounted = true;
    async function loadFeatured() {
      setLoadingProducts(true);
      setProductsError(null);
      try {
        // Try featured endpoint first; fallback to public products
        const res = await getFeaturedProducts(6).catch(() => null);
        let prods = [];
        if (res && res.status === 'success' && res.featured_products?.length > 0) {
          prods = res.featured_products;
        } else {
          const fallback = await getMarketplaceProducts({ per_page: 6, sort: 'newest' }).catch(() => null);
          if (fallback && fallback.status === 'success') {
            prods = fallback.products || fallback.data || [];
          }
        }
        if (isMounted) {
          setFeaturedProducts(prods);
        }
      } catch (err) {
        if (isMounted) {
          console.error('Failed to load featured products:', err);
          setProductsError(err.message || 'Unable to connect to marketplace service');
        }
      } finally {
        if (isMounted) {
          setLoadingProducts(false);
        }
      }
    }
    loadFeatured();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleCategoryClick = (categoryName) => {
    navigate(`/marketplace?category=${encodeURIComponent(categoryName)}`);
  };

  const handleScrollTo = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  // Curated category definitions with authentic imagery
  const categories = [
    {
      id: 'handloom',
      name: t('landingCatHandloom'),
      filterKey: 'Handloom & Textiles',
      desc: t('landingCatHandloomDesc'),
      image: 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?q=80&w=700&auto=format&fit=crop',
      badge: 'GI Certified',
      examples: 'Ikat • Mangalagiri • Khadi • Mulberry Silk',
    },
    {
      id: 'pottery',
      name: t('landingCatPottery'),
      filterKey: 'Pottery & Ceramics',
      desc: t('landingCatPotteryDesc'),
      image: 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?q=80&w=700&auto=format&fit=crop',
      badge: 'Ancestral Clay',
      examples: 'Terracotta • Jaipur Blue • Clay Cookware',
    },
    {
      id: 'jewelry',
      name: t('landingCatJewellery'),
      filterKey: 'Jewelry & Beadwork',
      desc: t('landingCatJewelleryDesc'),
      image: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?q=80&w=700&auto=format&fit=crop',
      badge: 'Tribal Metalwork',
      examples: 'Dokra Brass • Silver Filigree • Terracotta Beads',
    },
    {
      id: 'woodcraft',
      name: t('landingCatWooden'),
      filterKey: 'Woodcraft & Carving',
      desc: t('landingCatWoodenDesc'),
      image: 'https://images.unsplash.com/photo-1582562124811-c09040d0a901?q=80&w=700&auto=format&fit=crop',
      badge: 'Eco-Lacquered',
      examples: 'Saharanpur Carving • Channapatna Toys • Teak Art',
    },
    {
      id: 'bamboo',
      name: t('landingCatBamboo'),
      filterKey: 'Other Traditional Craft',
      desc: t('landingCatBambooDesc'),
      image: 'https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=700&auto=format&fit=crop',
      badge: '100% Eco-Friendly',
      examples: 'North-East Bamboo • Golden Jute • Cane Baskets',
    },
    {
      id: 'paintings',
      name: t('landingCatPaintings'),
      filterKey: 'Painting & Folk Art',
      desc: t('landingCatPaintingsDesc'),
      image: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?q=80&w=700&auto=format&fit=crop',
      badge: 'Natural Dyes',
      examples: 'Kalamkari • Madhubani • Warli • Tanjore Art',
    },
  ];

  return (
    <div style={{ backgroundColor: '#FAF7F2', color: '#1B2A4A', minHeight: '100vh', overflowX: 'hidden' }}>
      {/* -------------------------------------------------------------
          ANNOUNCEMENT RIBBON
      -------------------------------------------------------------- */}
      <div
        style={{
          background: 'linear-gradient(90deg, #9C3B19 0%, #C85A32 50%, #B84A24 100%)',
          color: '#FFFDF9',
          padding: '0.5rem 1rem',
          textAlign: 'center',
          fontSize: '0.82rem',
          fontWeight: 600,
          letterSpacing: '0.3px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.5rem',
        }}
      >
        <Sparkles size={14} color="#FDE68A" />
        <span>{t('landingHeroBadge')}</span>
        <span style={{ opacity: 0.75 }}>•</span>
        <button
          onClick={() => handleScrollTo('features')}
          style={{
            background: 'none',
            border: 'none',
            color: '#FFFDF9',
            textDecoration: 'underline',
            cursor: 'pointer',
            fontSize: '0.82rem',
            fontWeight: 700,
            padding: 0,
          }}
        >
          {t('landingAiFeaturesTitle')} →
        </button>
      </div>

      {/* -------------------------------------------------------------
          SECTION 2: HERO SECTION
      -------------------------------------------------------------- */}
      <section
        style={{
          position: 'relative',
          padding: '4rem 1.5rem 5rem',
          maxWidth: '1240px',
          margin: '0 auto',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '3rem',
            alignItems: 'center',
          }}
        >
          {/* Left Column: Narrative & CTAs */}
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: '#F3E8DE',
                color: '#9C3B19',
                padding: '0.4rem 0.95rem',
                borderRadius: '9999px',
                fontSize: '0.82rem',
                fontWeight: 700,
                marginBottom: '1.25rem',
                border: '1px solid #E5D2C1',
              }}
            >
              <Award size={15} color="#B85C38" />
              <span>KalaSetu — {t('tagline')}</span>
            </div>

            <h1
              style={{
                fontSize: 'clamp(2.2rem, 4.5vw, 3.5rem)',
                fontWeight: 800,
                lineHeight: 1.15,
                color: '#1B2A4A',
                marginBottom: '1.25rem',
                letterSpacing: '-0.02em',
                fontFamily: 'serif',
              }}
            >
              {t('landingHeroHeadline')}{' '}
              <span
                style={{
                  background: 'linear-gradient(135deg, #B85C38 0%, #D4A373 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  display: 'block',
                  fontSize: 'clamp(1.4rem, 2.6vw, 2.1rem)',
                  marginTop: '0.5rem',
                  fontFamily: 'serif',
                  fontWeight: 700,
                }}
              >
                {t('supportingTagline')}
              </span>
            </h1>

            <p
              style={{
                fontSize: 'clamp(1rem, 1.8vw, 1.15rem)',
                lineHeight: 1.65,
                color: '#4A5568',
                marginBottom: '2rem',
                maxWidth: '560px',
              }}
            >
              {t('landingHeroSubtitle')}
            </p>

            {/* CTAs */}
            <div
              style={{
                display: 'flex',
                gap: '1rem',
                flexWrap: 'wrap',
                alignItems: 'center',
                marginBottom: '2.5rem',
              }}
            >
              <Link
                to="/marketplace"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  backgroundColor: '#C85A32',
                  color: '#FFFFFF',
                  padding: '0.9rem 1.85rem',
                  borderRadius: '12px',
                  fontWeight: 700,
                  fontSize: '1rem',
                  textDecoration: 'none',
                  boxShadow: '0 8px 20px -4px rgba(200, 90, 50, 0.38)',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#B84A24';
                  e.currentTarget.style.transform = 'translateY(-2px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#C85A32';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                <ShoppingBag size={18} />
                <span>{t('landingHeroExploreBtn')}</span>
                <ArrowRight size={16} />
              </Link>

              <Link
                to="/register?role=artisan"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.6rem',
                  backgroundColor: '#FFFFFF',
                  color: '#1B2A4A',
                  padding: '0.85rem 1.7rem',
                  borderRadius: '12px',
                  fontWeight: 700,
                  fontSize: '1rem',
                  textDecoration: 'none',
                  border: '2px solid #E2D9CC',
                  boxShadow: '0 4px 12px rgba(27, 42, 74, 0.05)',
                  transition: 'all 0.2s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#C85A32';
                  e.currentTarget.style.color = '#C85A32';
                  e.currentTarget.style.transform = 'translateY(-2px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = '#E2D9CC';
                  e.currentTarget.style.color = '#1B2A4A';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                <Sparkles size={18} color="#C85A32" />
                <span>{t('landingHeroJoinBtn')}</span>
              </Link>
            </div>

            {/* Impact Metric Counters */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '1rem',
                paddingTop: '1.5rem',
                borderTop: '1px solid #EADBCE',
              }}
            >
              <div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#C85A32', fontFamily: 'serif' }}>100%</div>
                <div style={{ fontSize: '0.8rem', color: '#64748B', fontWeight: 600 }}>{t('landingHeroStatArtisans')}</div>
              </div>
              <div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#1B2A4A', fontFamily: 'serif' }}>0%</div>
                <div style={{ fontSize: '0.8rem', color: '#64748B', fontWeight: 600 }}>{t('landingHeroStatZeroMiddlemen')}</div>
              </div>
              <div>
                <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#B38A38', fontFamily: 'serif' }}>3 Langs</div>
                <div style={{ fontSize: '0.8rem', color: '#64748B', fontWeight: 600 }}>{t('landingHeroStatLanguages')}</div>
              </div>
            </div>
          </div>

          {/* Right Column: Hero Visual Artwork */}
          <div style={{ position: 'relative' }}>
            <div
              style={{
                position: 'relative',
                borderRadius: '24px',
                overflow: 'hidden',
                boxShadow: '0 20px 40px -10px rgba(27, 42, 74, 0.22)',
                border: '8px solid #FFFFFF',
                aspectRatio: '4 / 3.4',
                backgroundColor: '#EAE1D5',
              }}
            >
              <img
                src="https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=1200&auto=format&fit=crop"
                alt="Indian master weaver crafting heritage handloom textiles"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block',
                }}
                onError={(e) => {
                  e.currentTarget.src =
                    'https://images.unsplash.com/photo-1590736969955-71cc94801759?q=80&w=1200&auto=format&fit=crop';
                }}
              />

              {/* Gradient Overlay */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'linear-gradient(to top, rgba(27, 42, 74, 0.75) 0%, rgba(27, 42, 74, 0.1) 60%, transparent 100%)',
                }}
              />

              {/* Bottom Image Caption */}
              <div
                style={{
                  position: 'absolute',
                  bottom: '1.25rem',
                  left: '1.25rem',
                  right: '1.25rem',
                  color: '#FFFFFF',
                }}
              >
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    backgroundColor: 'rgba(200, 90, 50, 0.9)',
                    padding: '0.25rem 0.65rem',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    marginBottom: '0.4rem',
                  }}
                >
                  <MapPin size={12} />
                  <span>Pochampally Ikat Cluster, Telangana</span>
                </div>
                <div style={{ fontSize: '0.95rem', fontWeight: 600 }}>Master Weaver on a Traditional Handloom Pit Loom</div>
              </div>
            </div>

            {/* Floating Glassmorphic Badge: Voice AI */}
            <div
              style={{
                position: 'absolute',
                top: '-1rem',
                left: '-1rem',
                backgroundColor: '#FFFFFF',
                padding: '0.75rem 1.15rem',
                borderRadius: '16px',
                boxShadow: '0 12px 28px -6px rgba(27, 42, 74, 0.16)',
                border: '1px solid #EADBCE',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
              }}
            >
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  backgroundColor: '#FEF3C7',
                  color: '#9C3B19',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Mic size={20} color="#C85A32" />
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#1B2A4A' }}>Voice Description AI</div>
                <div style={{ fontSize: '0.7rem', color: '#64748B' }}>తెలుగు • हिन्दी • English</div>
              </div>
            </div>

            {/* Floating Glassmorphic Badge: Fair Living Wage */}
            <div
              style={{
                position: 'absolute',
                bottom: '-1.25rem',
                right: '-1rem',
                backgroundColor: '#FFFFFF',
                padding: '0.75rem 1.15rem',
                borderRadius: '16px',
                boxShadow: '0 12px 28px -6px rgba(27, 42, 74, 0.16)',
                border: '1px solid #EADBCE',
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
              }}
            >
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '10px',
                  backgroundColor: '#ECFDF5',
                  color: '#059669',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShieldCheck size={20} color="#059669" />
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#1B2A4A' }}>Living Wage Guarantee</div>
                <div style={{ fontSize: '0.7rem', color: '#059669', fontWeight: 700 }}>Min ₹150/hr Floor Protected</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          SECTION 3: PRODUCT CATEGORIES
      -------------------------------------------------------------- */}
      <section id="categories" style={{ padding: '4.5rem 1.5rem', backgroundColor: '#FFFFFF', borderTop: '1px solid #EADBCE' }}>
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 3rem' }}>
            <div
              style={{
                display: 'inline-block',
                color: '#C85A32',
                fontSize: '0.85rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '1px',
                marginBottom: '0.5rem',
              }}
            >
              Traditional Clusters
            </div>
            <h2
              style={{
                fontSize: 'clamp(1.8rem, 3.5vw, 2.5rem)',
                fontWeight: 800,
                color: '#1B2A4A',
                marginBottom: '0.75rem',
                fontFamily: 'serif',
              }}
            >
              {t('landingCategoriesTitle')}
            </h2>
            <p style={{ fontSize: '1rem', color: '#64748B', lineHeight: 1.6 }}>{t('landingCategoriesSubtitle')}</p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '1.75rem',
            }}
          >
            {categories.map((cat) => (
              <div
                key={cat.id}
                onClick={() => handleCategoryClick(cat.filterKey)}
                style={{
                  backgroundColor: '#FFFDF9',
                  borderRadius: '20px',
                  overflow: 'hidden',
                  border: '1px solid #EADBCE',
                  boxShadow: '0 6px 18px rgba(27, 42, 74, 0.04)',
                  cursor: 'pointer',
                  transition: 'all 0.25s ease',
                  display: 'flex',
                  flexDirection: 'column',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-6px)';
                  e.currentTarget.style.boxShadow = '0 16px 32px rgba(200, 90, 50, 0.16)';
                  e.currentTarget.style.borderColor = '#C85A32';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = '0 6px 18px rgba(27, 42, 74, 0.04)';
                  e.currentTarget.style.borderColor = '#EADBCE';
                }}
              >
                <div style={{ position: 'relative', height: '180px', overflow: 'hidden' }}>
                  <img
                    src={cat.image}
                    alt={cat.name}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      display: 'block',
                      transition: 'transform 0.4s ease',
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      top: '0.85rem',
                      left: '0.85rem',
                      backgroundColor: 'rgba(27, 42, 74, 0.85)',
                      backdropFilter: 'blur(4px)',
                      color: '#FFFDF9',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '0.25rem 0.6rem',
                      borderRadius: '6px',
                    }}
                  >
                    {cat.badge}
                  </div>
                </div>

                <div style={{ padding: '1.4rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#1B2A4A', marginBottom: '0.4rem', fontFamily: 'serif' }}>
                    {cat.name}
                  </h3>
                  <p style={{ fontSize: '0.86rem', color: '#64748B', lineHeight: 1.5, marginBottom: '0.85rem', flex: 1 }}>
                    {cat.desc}
                  </p>
                  <div
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      color: '#9C3B19',
                      backgroundColor: '#FDF4EB',
                      padding: '0.35rem 0.65rem',
                      borderRadius: '8px',
                      marginBottom: '1rem',
                    }}
                  >
                    {cat.examples}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      color: '#C85A32',
                      paddingTop: '0.75rem',
                      borderTop: '1px solid #F1E7DD',
                    }}
                  >
                    <span>{t('navExplore')}</span>
                    <ArrowRight size={15} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          SECTION 4: FEATURED PRODUCTS (REAL BACKEND INTEGRATION)
      -------------------------------------------------------------- */}
      <section id="featured" style={{ padding: '4.5rem 1.5rem', backgroundColor: '#FAF7F2' }}>
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              flexWrap: 'wrap',
              gap: '1.5rem',
              marginBottom: '2.5rem',
            }}
          >
            <div>
              <div
                style={{
                  color: '#C85A32',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '1px',
                  marginBottom: '0.35rem',
                }}
              >
                Direct from Makers
              </div>
              <h2 style={{ fontSize: 'clamp(1.8rem, 3vw, 2.4rem)', fontWeight: 800, color: '#1B2A4A', fontFamily: 'serif' }}>
                {t('landingFeaturedTitle')}
              </h2>
              <p style={{ fontSize: '0.95rem', color: '#64748B', maxWidth: '600px' }}>{t('landingFeaturedSubtitle')}</p>
            </div>

            <Link
              to="/marketplace"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                color: '#C85A32',
                fontWeight: 700,
                fontSize: '0.92rem',
                textDecoration: 'none',
                padding: '0.5rem 1rem',
                borderRadius: '8px',
                backgroundColor: '#FFFDF9',
                border: '1px solid #EADBCE',
              }}
            >
              <span>{t('landingViewAllProducts')}</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          {/* Loading State */}
          {loadingProducts && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '1.5rem',
              }}
            >
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '16px',
                    padding: '1.25rem',
                    border: '1px solid #E2D9CC',
                    minHeight: '280px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.75rem',
                    color: '#94A3B8',
                  }}
                >
                  <RefreshCw size={24} style={{ animation: 'spin 1.5s linear infinite' }} />
                  <span style={{ fontSize: '0.85rem' }}>Loading verified artisan crafts...</span>
                </div>
              ))}
            </div>
          )}

          {/* Error State */}
          {!loadingProducts && productsError && (
            <div
              style={{
                backgroundColor: '#FFFBEB',
                border: '1px solid #FDE68A',
                borderRadius: '16px',
                padding: '2rem',
                textAlign: 'center',
                color: '#92400E',
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: '0.5rem' }}>Unable to fetch featured crafts</div>
              <p style={{ fontSize: '0.9rem', marginBottom: '1rem' }}>{productsError}</p>
              <Link
                to="/marketplace"
                style={{
                  display: 'inline-block',
                  backgroundColor: '#C85A32',
                  color: '#FFFFFF',
                  padding: '0.5rem 1.25rem',
                  borderRadius: '8px',
                  fontWeight: 600,
                  textDecoration: 'none',
                  fontSize: '0.85rem',
                }}
              >
                Browse Marketplace Directory
              </Link>
            </div>
          )}

          {/* Empty State */}
          {!loadingProducts && !productsError && featuredProducts.length === 0 && (
            <div
              style={{
                backgroundColor: '#FFFFFF',
                border: '1px dashed #D1C5B6',
                borderRadius: '16px',
                padding: '3rem 1.5rem',
                textAlign: 'center',
              }}
            >
              <ShoppingBag size={36} color="#C85A32" style={{ margin: '0 auto 0.75rem' }} />
              <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1B2A4A', marginBottom: '0.4rem' }}>
                {t('landingNoFeaturedFound')}
              </div>
              <Link
                to="/marketplace"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  marginTop: '1rem',
                  backgroundColor: '#C85A32',
                  color: '#FFFFFF',
                  padding: '0.65rem 1.25rem',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  textDecoration: 'none',
                }}
              >
                <span>{t('landingViewAllProducts')}</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          )}

          {/* Real Products Grid */}
          {!loadingProducts && !productsError && featuredProducts.length > 0 && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '1.75rem',
              }}
            >
              {featuredProducts.slice(0, 6).map((prod) => {
                const artisan = prod.artisan || {};
                const imageUrl = getProductImageUrl(prod.enhanced_image_url || prod.image_url);
                const price = parseFloat(prod.base_price) || 0;

                return (
                  <div
                    key={prod.id}
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '18px',
                      overflow: 'hidden',
                      border: '1px solid #EADBCE',
                      boxShadow: '0 6px 18px rgba(27, 42, 74, 0.04)',
                      display: 'flex',
                      flexDirection: 'column',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-4px)';
                      e.currentTarget.style.boxShadow = '0 14px 28px rgba(27, 42, 74, 0.1)';
                      e.currentTarget.style.borderColor = '#C85A32';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = '0 6px 18px rgba(27, 42, 74, 0.04)';
                      e.currentTarget.style.borderColor = '#EADBCE';
                    }}
                  >
                    {/* Image Area */}
                    <div style={{ position: 'relative', height: '210px', backgroundColor: '#F1E7DD' }}>
                      {imageUrl ? (
                        <img
                          src={imageUrl}
                          alt={prod.title}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                            display: 'block',
                          }}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            e.currentTarget.nextSibling.style.display = 'flex';
                          }}
                        />
                      ) : null}
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          display: imageUrl ? 'none' : 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: '#F3E8DE',
                          color: '#C85A32',
                        }}
                      >
                        <ShoppingBag size={38} />
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, marginTop: '0.4rem' }}>Certified Handcrafted</span>
                      </div>

                      {/* Stock Badge */}
                      <div
                        style={{
                          position: 'absolute',
                          top: '0.75rem',
                          right: '0.75rem',
                          backgroundColor: 'rgba(255, 255, 255, 0.95)',
                          backdropFilter: 'blur(4px)',
                          color: '#059669',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.55rem',
                          borderRadius: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                        }}
                      >
                        <CheckCircle2 size={12} />
                        <span>{t('landingInStockBadge')}</span>
                      </div>

                      {/* Living Wage Verified Badge */}
                      <div
                        style={{
                          position: 'absolute',
                          bottom: '0.75rem',
                          left: '0.75rem',
                          backgroundColor: 'rgba(27, 42, 74, 0.88)',
                          color: '#FDE68A',
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          padding: '0.2rem 0.55rem',
                          borderRadius: '6px',
                        }}
                      >
                        Fair Living Wage Floor
                      </div>
                    </div>

                    {/* Content Area */}
                    <div style={{ padding: '1.25rem', flex: 1, display: 'flex', flexDirection: 'column' }}>
                      <div
                        style={{
                          fontSize: '0.75rem',
                          color: '#64748B',
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          marginBottom: '0.35rem',
                        }}
                      >
                        <MapPin size={12} color="#C85A32" />
                        <span>
                          {artisan.state || 'India'}
                          {artisan.craft_type ? ` • ${artisan.craft_type}` : ''}
                        </span>
                      </div>

                      <h3
                        style={{
                          fontSize: '1.05rem',
                          fontWeight: 700,
                          color: '#1B2A4A',
                          marginBottom: '0.35rem',
                          lineHeight: 1.35,
                          fontFamily: 'serif',
                        }}
                      >
                        {prod.title}
                      </h3>

                      <div style={{ fontSize: '0.8rem', color: '#64748B', marginBottom: '0.85rem' }}>
                        by <span style={{ fontWeight: 600, color: '#334155' }}>{artisan.full_name || 'Master Artisan'}</span>
                      </div>

                      <div
                        style={{
                          marginTop: 'auto',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          paddingTop: '0.85rem',
                          borderTop: '1px solid #F1E7DD',
                        }}
                      >
                        <div>
                          <div style={{ fontSize: '0.68rem', color: '#64748B', textTransform: 'uppercase' }}>
                            {t('landingDirectPrice')}
                          </div>
                          <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#C85A32' }}>
                            ₹{price.toLocaleString('en-IN')}
                          </div>
                        </div>

                        <Link
                          to={`/products/${prod.id}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            backgroundColor: '#C85A32',
                            color: '#FFFFFF',
                            padding: '0.5rem 0.95rem',
                            borderRadius: '8px',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            textDecoration: 'none',
                          }}
                        >
                          <span>{t('landingViewCraftBtn')}</span>
                          <ArrowRight size={13} />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* -------------------------------------------------------------
          SECTION 5: HOW IT WORKS FOR ARTISANS
      -------------------------------------------------------------- */}
      <section id="how-it-works" style={{ padding: '5rem 1.5rem', backgroundColor: '#FFFFFF', borderTop: '1px solid #EADBCE' }}>
        <div style={{ maxWidth: '1180px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', maxWidth: '680px', margin: '0 auto 3.5rem' }}>
            <div
              style={{
                color: '#C85A32',
                fontSize: '0.85rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '1px',
                marginBottom: '0.5rem',
              }}
            >
              Simplicity by Design
            </div>
            <h2
              style={{
                fontSize: 'clamp(1.8rem, 3.5vw, 2.5rem)',
                fontWeight: 800,
                color: '#1B2A4A',
                marginBottom: '0.75rem',
                fontFamily: 'serif',
              }}
            >
              {t('landingHowItWorksTitle')}
            </h2>
            <p style={{ fontSize: '1rem', color: '#64748B', lineHeight: 1.6 }}>{t('landingHowItWorksSubtitle')}</p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '2.5rem',
              position: 'relative',
            }}
          >
            {/* Step 1 */}
            <div
              style={{
                backgroundColor: '#FAF7F2',
                borderRadius: '24px',
                padding: '2.5rem 1.85rem',
                border: '1px solid #EADBCE',
                position: 'relative',
                boxShadow: '0 8px 24px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '16px',
                  backgroundColor: '#C85A32',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.5rem',
                  boxShadow: '0 6px 16px rgba(200, 90, 50, 0.3)',
                }}
              >
                <Camera size={26} />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.75rem', fontFamily: 'serif' }}>
                {t('landingStep1Title')}
              </h3>
              <p style={{ fontSize: '0.92rem', color: '#4A5568', lineHeight: 1.6 }}>{t('landingStep1Desc')}</p>
            </div>

            {/* Step 2 */}
            <div
              style={{
                backgroundColor: '#FAF7F2',
                borderRadius: '24px',
                padding: '2.5rem 1.85rem',
                border: '1px solid #EADBCE',
                position: 'relative',
                boxShadow: '0 8px 24px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '16px',
                  backgroundColor: '#B38A38',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.5rem',
                  boxShadow: '0 6px 16px rgba(179, 138, 56, 0.3)',
                }}
              >
                <Mic size={26} />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.75rem', fontFamily: 'serif' }}>
                {t('landingStep2Title')}
              </h3>
              <p style={{ fontSize: '0.92rem', color: '#4A5568', lineHeight: 1.6 }}>{t('landingStep2Desc')}</p>
            </div>

            {/* Step 3 */}
            <div
              style={{
                backgroundColor: '#FAF7F2',
                borderRadius: '24px',
                padding: '2.5rem 1.85rem',
                border: '1px solid #EADBCE',
                position: 'relative',
                boxShadow: '0 8px 24px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '16px',
                  backgroundColor: '#1B2A4A',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.5rem',
                  boxShadow: '0 6px 16px rgba(27, 42, 74, 0.3)',
                }}
              >
                <Sparkles size={26} color="#FDE68A" />
              </div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.75rem', fontFamily: 'serif' }}>
                {t('landingStep3Title')}
              </h3>
              <p style={{ fontSize: '0.92rem', color: '#4A5568', lineHeight: 1.6 }}>{t('landingStep3Desc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          SECTION 6: AI-POWERED FEATURES
      -------------------------------------------------------------- */}
      <section id="features" style={{ padding: '5rem 1.5rem', backgroundColor: '#FAF7F2' }}>
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 3.5rem' }}>
            <div
              style={{
                color: '#C85A32',
                fontSize: '0.85rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '1px',
                marginBottom: '0.5rem',
              }}
            >
              Ethical Technology
            </div>
            <h2
              style={{
                fontSize: 'clamp(1.8rem, 3.5vw, 2.5rem)',
                fontWeight: 800,
                color: '#1B2A4A',
                marginBottom: '0.75rem',
                fontFamily: 'serif',
              }}
            >
              {t('landingAiFeaturesTitle')}
            </h2>
            <p style={{ fontSize: '1rem', color: '#64748B', lineHeight: 1.6 }}>{t('landingAiFeaturesSubtitle')}</p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '2rem',
            }}
          >
            {/* Feat 1: Voice Descriptions */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '20px',
                padding: '2rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 6px 16px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  backgroundColor: '#FDF4EB',
                  color: '#C85A32',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.25rem',
                }}
              >
                <Mic size={24} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.5rem', fontFamily: 'serif' }}>
                {t('landingAiFeat1Title')}
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', lineHeight: 1.6 }}>{t('landingAiFeat1Desc')}</p>
            </div>

            {/* Feat 2: Trilingual Support */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '20px',
                padding: '2rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 6px 16px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  backgroundColor: '#FDF4EB',
                  color: '#C85A32',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.25rem',
                }}
              >
                <Languages size={24} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.5rem', fontFamily: 'serif' }}>
                {t('landingAiFeat2Title')}
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', lineHeight: 1.6 }}>{t('landingAiFeat2Desc')}</p>
            </div>

            {/* Feat 3: Vision Cataloging */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '20px',
                padding: '2rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 6px 16px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  backgroundColor: '#FDF4EB',
                  color: '#C85A32',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.25rem',
                }}
              >
                <Camera size={24} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.5rem', fontFamily: 'serif' }}>
                {t('landingAiFeat3Title')}
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', lineHeight: 1.6 }}>{t('landingAiFeat3Desc')}</p>
            </div>

            {/* Feat 4: Non-Destructive Image Enhancement */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '20px',
                padding: '2rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 6px 16px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  backgroundColor: '#FDF4EB',
                  color: '#C85A32',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.25rem',
                }}
              >
                <Layers size={24} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.5rem', fontFamily: 'serif' }}>
                {t('landingAiFeat4Title')}
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', lineHeight: 1.6 }}>{t('landingAiFeat4Desc')}</p>
            </div>

            {/* Feat 5: Evidence-Based Pricing */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '20px',
                padding: '2rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 6px 16px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  backgroundColor: '#FDF4EB',
                  color: '#C85A32',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.25rem',
                }}
              >
                <TrendingUp size={24} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.5rem', fontFamily: 'serif' }}>
                {t('landingAiFeat5Title')}
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', lineHeight: 1.6 }}>{t('landingAiFeat5Desc')}</p>
            </div>

            {/* Feat 6: Intelligent Matching */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '20px',
                padding: '2rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 6px 16px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '12px',
                  backgroundColor: '#FDF4EB',
                  color: '#C85A32',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.25rem',
                }}
              >
                <Compass size={24} />
              </div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.5rem', fontFamily: 'serif' }}>
                {t('landingAiFeat6Title')}
              </h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', lineHeight: 1.6 }}>{t('landingAiFeat6Desc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          SECTIONS 7 & 8: DUAL PROMOTION (ARTISAN & BUYER)
      -------------------------------------------------------------- */}
      <section style={{ padding: '5rem 1.5rem', backgroundColor: '#FFFFFF', borderTop: '1px solid #EADBCE' }}>
        <div
          style={{
            maxWidth: '1240px',
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '2.5rem',
          }}
        >
          {/* Section 7: Artisan Promotion Card */}
          <div
            style={{
              background: 'linear-gradient(145deg, #A8411D 0%, #C85A32 50%, #9C3B19 100%)',
              color: '#FFFDF9',
              borderRadius: '24px',
              padding: '3rem 2.25rem',
              boxShadow: '0 16px 36px rgba(200, 90, 50, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: 'rgba(255, 255, 255, 0.18)',
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                fontSize: '0.78rem',
                fontWeight: 700,
                alignSelf: 'flex-start',
                marginBottom: '1.25rem',
              }}
            >
              <Sparkles size={14} color="#FDE68A" />
              <span>{t('navArtisans')}</span>
            </div>

            <h2
              style={{
                fontSize: 'clamp(1.6rem, 2.5vw, 2.1rem)',
                fontWeight: 800,
                lineHeight: 1.25,
                marginBottom: '1rem',
                fontFamily: 'serif',
              }}
            >
              {t('landingArtisanPromoHeadline')}
            </h2>

            <p style={{ fontSize: '0.95rem', opacity: 0.92, lineHeight: 1.6, marginBottom: '1.75rem' }}>
              {t('landingArtisanPromoSubtitle')}
            </p>

            <ul
              style={{
                listStyle: 'none',
                padding: 0,
                margin: '0 0 2rem 0',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                fontSize: '0.9rem',
              }}
            >
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <CheckCircle2 size={17} color="#FDE68A" />
                <span>{t('landingArtisanPerk1')}</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <CheckCircle2 size={17} color="#FDE68A" />
                <span>{t('landingArtisanPerk2')}</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <CheckCircle2 size={17} color="#FDE68A" />
                <span>{t('landingArtisanPerk3')}</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <CheckCircle2 size={17} color="#FDE68A" />
                <span>{t('landingArtisanPerk4')}</span>
              </li>
            </ul>

            <Link
              to="/register?role=artisan"
              style={{
                marginTop: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                backgroundColor: '#FFFFFF',
                color: '#9C3B19',
                padding: '0.9rem 1.6rem',
                borderRadius: '12px',
                fontWeight: 800,
                fontSize: '0.95rem',
                textDecoration: 'none',
                boxShadow: '0 6px 16px rgba(0, 0, 0, 0.15)',
              }}
            >
              <span>{t('landingArtisanPromoBtn')}</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          {/* Section 8: Buyer Promotion Card */}
          <div
            style={{
              background: 'linear-gradient(145deg, #111D35 0%, #1B2A4A 60%, #15223C 100%)',
              color: '#FFFDF9',
              borderRadius: '24px',
              padding: '3rem 2.25rem',
              boxShadow: '0 16px 36px rgba(27, 42, 74, 0.28)',
              display: 'flex',
              flexDirection: 'column',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                backgroundColor: 'rgba(255, 255, 255, 0.15)',
                padding: '0.35rem 0.75rem',
                borderRadius: '8px',
                fontSize: '0.78rem',
                fontWeight: 700,
                alignSelf: 'flex-start',
                marginBottom: '1.25rem',
              }}
            >
              <Heart size={14} color="#F87171" />
              <span>{t('navBuyers')}</span>
            </div>

            <h2
              style={{
                fontSize: 'clamp(1.6rem, 2.5vw, 2.1rem)',
                fontWeight: 800,
                lineHeight: 1.25,
                marginBottom: '1rem',
                fontFamily: 'serif',
              }}
            >
              {t('landingBuyerPromoHeadline')}
            </h2>

            <p style={{ fontSize: '0.95rem', opacity: 0.92, lineHeight: 1.6, marginBottom: '1.75rem' }}>
              {t('landingBuyerPromoSubtitle')}
            </p>

            <ul
              style={{
                listStyle: 'none',
                padding: 0,
                margin: '0 0 2rem 0',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem',
                fontSize: '0.9rem',
              }}
            >
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <CheckCircle2 size={17} color="#34D399" />
                <span>{t('landingBuyerPerk1')}</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <CheckCircle2 size={17} color="#34D399" />
                <span>{t('landingBuyerPerk2')}</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <CheckCircle2 size={17} color="#34D399" />
                <span>{t('landingBuyerPerk3')}</span>
              </li>
              <li style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <CheckCircle2 size={17} color="#34D399" />
                <span>{t('landingBuyerPerk4')}</span>
              </li>
            </ul>

            <Link
              to="/marketplace"
              style={{
                marginTop: 'auto',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                backgroundColor: '#C85A32',
                color: '#FFFFFF',
                padding: '0.9rem 1.6rem',
                borderRadius: '12px',
                fontWeight: 800,
                fontSize: '0.95rem',
                textDecoration: 'none',
                boxShadow: '0 6px 16px rgba(200, 90, 50, 0.4)',
              }}
            >
              <span>{t('landingBuyerPromoBtn')}</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          SECTION 9: MISSION SECTION
      -------------------------------------------------------------- */}
      <section id="mission" style={{ padding: '5rem 1.5rem', backgroundColor: '#FAF7F2', borderTop: '1px solid #EADBCE' }}>
        <div style={{ maxWidth: '1180px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', maxWidth: '780px', margin: '0 auto 3.5rem' }}>
            <div
              style={{
                color: '#C85A32',
                fontSize: '0.85rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '1px',
                marginBottom: '0.5rem',
              }}
            >
              Social Impact & Purpose
            </div>
            <h2
              style={{
                fontSize: 'clamp(1.8rem, 3.5vw, 2.5rem)',
                fontWeight: 800,
                color: '#1B2A4A',
                marginBottom: '1rem',
                fontFamily: 'serif',
              }}
            >
              {t('landingMissionTitle')}
            </h2>
            <p style={{ fontSize: '1rem', color: '#4A5568', lineHeight: 1.7 }}>{t('landingMissionSubtitle')}</p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
              gap: '2rem',
            }}
          >
            {/* Pillar 1 */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '20px',
                padding: '2.25rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 8px 20px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '50px',
                  height: '50px',
                  borderRadius: '14px',
                  backgroundColor: '#FEF3C7',
                  color: '#9C3B19',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.25rem',
                }}
              >
                <Award size={26} color="#B45309" />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.65rem', fontFamily: 'serif' }}>
                {t('landingMissionPillar1Title')}
              </h3>
              <p style={{ fontSize: '0.92rem', color: '#64748B', lineHeight: 1.65 }}>{t('landingMissionPillar1Desc')}</p>
            </div>

            {/* Pillar 2 */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '20px',
                padding: '2.25rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 8px 20px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '50px',
                  height: '50px',
                  borderRadius: '14px',
                  backgroundColor: '#ECFDF5',
                  color: '#059669',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.25rem',
                }}
              >
                <ShieldCheck size={26} color="#059669" />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.65rem', fontFamily: 'serif' }}>
                {t('landingMissionPillar2Title')}
              </h3>
              <p style={{ fontSize: '0.92rem', color: '#64748B', lineHeight: 1.65 }}>{t('landingMissionPillar2Desc')}</p>
            </div>

            {/* Pillar 3 */}
            <div
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: '20px',
                padding: '2.25rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 8px 20px rgba(27, 42, 74, 0.04)',
              }}
            >
              <div
                style={{
                  width: '50px',
                  height: '50px',
                  borderRadius: '14px',
                  backgroundColor: '#EFF6FF',
                  color: '#2563EB',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '1.25rem',
                }}
              >
                <Users size={26} color="#2563EB" />
              </div>
              <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#1B2A4A', marginBottom: '0.65rem', fontFamily: 'serif' }}>
                {t('landingMissionPillar3Title')}
              </h3>
              <p style={{ fontSize: '0.92rem', color: '#64748B', lineHeight: 1.65 }}>{t('landingMissionPillar3Desc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          SECTION 10: TESTIMONIALS & IMPACT VOICES
      -------------------------------------------------------------- */}
      <section id="testimonials" style={{ padding: '5rem 1.5rem', backgroundColor: '#FFFFFF', borderTop: '1px solid #EADBCE' }}>
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', maxWidth: '720px', margin: '0 auto 3.5rem' }}>
            <div
              style={{
                color: '#C85A32',
                fontSize: '0.85rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '1px',
                marginBottom: '0.5rem',
              }}
            >
              Authentic Perspectives
            </div>
            <h2
              style={{
                fontSize: 'clamp(1.8rem, 3.5vw, 2.5rem)',
                fontWeight: 800,
                color: '#1B2A4A',
                marginBottom: '0.75rem',
                fontFamily: 'serif',
              }}
            >
              {t('landingTestimonialsTitle')}
            </h2>
            <p style={{ fontSize: '1rem', color: '#64748B', lineHeight: 1.6 }}>{t('landingTestimonialsSubtitle')}</p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
              gap: '2rem',
            }}
          >
            {/* Quote 1 */}
            <div
              style={{
                backgroundColor: '#FFFDF9',
                borderRadius: '20px',
                padding: '2.25rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 6px 18px rgba(27, 42, 74, 0.04)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '1rem', color: '#D97706' }}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} size={16} fill="#D97706" />
                ))}
              </div>
              <p
                style={{
                  fontSize: '0.94rem',
                  color: '#334155',
                  lineHeight: 1.65,
                  fontStyle: 'italic',
                  marginBottom: '1.5rem',
                  flex: 1,
                }}
              >
                "{t('landingTestimonial1Quote')}"
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '50%',
                    backgroundColor: '#C85A32',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '1rem',
                  }}
                >
                  KR
                </div>
                <div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#1B2A4A' }}>
                    {t('landingTestimonial1Author')}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{t('landingTestimonial1Role')}</div>
                </div>
              </div>
            </div>

            {/* Quote 2 */}
            <div
              style={{
                backgroundColor: '#FFFDF9',
                borderRadius: '20px',
                padding: '2.25rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 6px 18px rgba(27, 42, 74, 0.04)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '1rem', color: '#D97706' }}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} size={16} fill="#D97706" />
                ))}
              </div>
              <p
                style={{
                  fontSize: '0.94rem',
                  color: '#334155',
                  lineHeight: 1.65,
                  fontStyle: 'italic',
                  marginBottom: '1.5rem',
                  flex: 1,
                }}
              >
                "{t('landingTestimonial2Quote')}"
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '50%',
                    backgroundColor: '#1B2A4A',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '1rem',
                  }}
                >
                  DM
                </div>
                <div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#1B2A4A' }}>
                    {t('landingTestimonial2Author')}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{t('landingTestimonial2Role')}</div>
                </div>
              </div>
            </div>

            {/* Quote 3 */}
            <div
              style={{
                backgroundColor: '#FFFDF9',
                borderRadius: '20px',
                padding: '2.25rem',
                border: '1px solid #EADBCE',
                boxShadow: '0 6px 18px rgba(27, 42, 74, 0.04)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '1rem', color: '#D97706' }}>
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} size={16} fill="#D97706" />
                ))}
              </div>
              <p
                style={{
                  fontSize: '0.94rem',
                  color: '#334155',
                  lineHeight: 1.65,
                  fontStyle: 'italic',
                  marginBottom: '1.5rem',
                  flex: 1,
                }}
              >
                "{t('landingTestimonial3Quote')}"
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '50%',
                    backgroundColor: '#B38A38',
                    color: '#FFFFFF',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 700,
                    fontSize: '1rem',
                  }}
                >
                  MP
                </div>
                <div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#1B2A4A' }}>
                    {t('landingTestimonial3Author')}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{t('landingTestimonial3Role')}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------
          SECTION 11: COMPREHENSIVE LANDING FOOTER
      -------------------------------------------------------------- */}
      <footer
        style={{
          backgroundColor: '#121A2C',
          color: '#F1E7DD',
          padding: '4.5rem 1.5rem 2.5rem',
          borderTop: '4px solid #C85A32',
        }}
      >
        <div style={{ maxWidth: '1240px', margin: '0 auto' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '3rem',
              marginBottom: '3.5rem',
            }}
          >
            {/* Col 1: Identity & Cultural Mission */}
            <div style={{ maxWidth: '340px' }}>
              <div style={{ marginBottom: '1.25rem' }}>
                <KalaSetuLogo variant="light" size="md" showTagline />
              </div>
              <p style={{ fontSize: '0.86rem', color: '#94A3B8', lineHeight: 1.6, marginBottom: '1.25rem' }}>
                {t('landingFooterAbout')}
              </p>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  backgroundColor: 'rgba(200, 90, 50, 0.2)',
                  color: '#FDE68A',
                  padding: '0.35rem 0.65rem',
                  borderRadius: '6px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  border: '1px solid rgba(200, 90, 50, 0.4)',
                }}
              >
                <span>తెలుగు • हिन्दी • English</span>
              </div>
            </div>

            {/* Col 2: Explore Platform */}
            <div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#FFFFFF', marginBottom: '1.15rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                {t('landingFooterQuickLinks')}
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.86rem' }}>
                <li>
                  <Link to="/marketplace" style={{ color: '#94A3B8', textDecoration: 'none' }} onMouseEnter={(e) => (e.target.style.color = '#FFFFFF')} onMouseLeave={(e) => (e.target.style.color = '#94A3B8')}>
                    {t('navExplore')}
                  </Link>
                </li>
                <li>
                  <button onClick={() => handleScrollTo('categories')} style={{ background: 'none', border: 'none', padding: 0, color: '#94A3B8', fontSize: '0.86rem', cursor: 'pointer' }} onMouseEnter={(e) => (e.target.style.color = '#FFFFFF')} onMouseLeave={(e) => (e.target.style.color = '#94A3B8')}>
                    {t('navCategories')}
                  </button>
                </li>
                <li>
                  <button onClick={() => handleScrollTo('how-it-works')} style={{ background: 'none', border: 'none', padding: 0, color: '#94A3B8', fontSize: '0.86rem', cursor: 'pointer' }} onMouseEnter={(e) => (e.target.style.color = '#FFFFFF')} onMouseLeave={(e) => (e.target.style.color = '#94A3B8')}>
                    {t('navHowItWorks')}
                  </button>
                </li>
                <li>
                  <button onClick={() => handleScrollTo('mission')} style={{ background: 'none', border: 'none', padding: 0, color: '#94A3B8', fontSize: '0.86rem', cursor: 'pointer' }} onMouseEnter={(e) => (e.target.style.color = '#FFFFFF')} onMouseLeave={(e) => (e.target.style.color = '#94A3B8')}>
                    {t('navMission')}
                  </button>
                </li>
                <li>
                  <Link to="/test" style={{ color: '#94A3B8', textDecoration: 'none' }} onMouseEnter={(e) => (e.target.style.color = '#FFFFFF')} onMouseLeave={(e) => (e.target.style.color = '#94A3B8')}>
                    Platform Health Diagnostics
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 3: Traditional Crafts */}
            <div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#FFFFFF', marginBottom: '1.15rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                {t('landingFooterCategories')}
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.86rem' }}>
                <li>
                  <Link to="/marketplace?category=Handloom" style={{ color: '#94A3B8', textDecoration: 'none' }} onMouseEnter={(e) => (e.target.style.color = '#FFFFFF')} onMouseLeave={(e) => (e.target.style.color = '#94A3B8')}>
                    {t('landingCatHandloom')}
                  </Link>
                </li>
                <li>
                  <Link to="/marketplace?category=Pottery" style={{ color: '#94A3B8', textDecoration: 'none' }} onMouseEnter={(e) => (e.target.style.color = '#FFFFFF')} onMouseLeave={(e) => (e.target.style.color = '#94A3B8')}>
                    {t('landingCatPottery')}
                  </Link>
                </li>
                <li>
                  <Link to="/marketplace?category=Jewelry" style={{ color: '#94A3B8', textDecoration: 'none' }} onMouseEnter={(e) => (e.target.style.color = '#FFFFFF')} onMouseLeave={(e) => (e.target.style.color = '#94A3B8')}>
                    {t('landingCatJewellery')}
                  </Link>
                </li>
                <li>
                  <Link to="/marketplace?category=Woodcraft" style={{ color: '#94A3B8', textDecoration: 'none' }} onMouseEnter={(e) => (e.target.style.color = '#FFFFFF')} onMouseLeave={(e) => (e.target.style.color = '#94A3B8')}>
                    {t('landingCatWooden')}
                  </Link>
                </li>
                <li>
                  <Link to="/marketplace?category=Painting" style={{ color: '#94A3B8', textDecoration: 'none' }} onMouseEnter={(e) => (e.target.style.color = '#FFFFFF')} onMouseLeave={(e) => (e.target.style.color = '#94A3B8')}>
                    {t('landingCatPaintings')}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Col 4: For Makers & Legal */}
            <div>
              <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#FFFFFF', marginBottom: '1.15rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                {t('landingFooterForMakers')}
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.65rem', fontSize: '0.86rem' }}>
                <li>
                  <Link to="/register?role=artisan" style={{ color: '#FDE68A', fontWeight: 600, textDecoration: 'none' }}>
                    {t('landingArtisanPromoBtn')}
                  </Link>
                </li>
                <li>
                  <Link to="/login" style={{ color: '#94A3B8', textDecoration: 'none' }} onMouseEnter={(e) => (e.target.style.color = '#FFFFFF')} onMouseLeave={(e) => (e.target.style.color = '#94A3B8')}>
                    {t('login')}
                  </Link>
                </li>
                <li>
                  <span style={{ color: '#94A3B8' }}>{t('landingFooterFairTrade')}</span>
                </li>
                <li>
                  <span style={{ color: '#94A3B8' }}>{t('landingFooterPrivacy')}</span>
                </li>
                <li>
                  <span style={{ color: '#94A3B8' }}>{t('landingFooterTerms')}</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Bar */}
          <div
            style={{
              paddingTop: '2rem',
              borderTop: '1px solid rgba(255, 255, 255, 0.12)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
              fontSize: '0.8rem',
              color: '#94A3B8',
            }}
          >
            <div>
              © {new Date().getFullYear()} {t('appName')}. {t('landingFooterCopyright')}
            </div>
            <div style={{ fontStyle: 'italic', color: '#64748B' }}>
              Final-Year Engineering Project • AI for Social Good & Indigenous Artisans
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
