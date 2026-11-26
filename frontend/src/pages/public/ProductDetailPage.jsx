import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import {
  getMarketplaceProductDetails,
  submitBuyerEnquiry,
  getProductImageUrl,
} from '../../services/api';
import {
  ArrowLeft,
  MapPin,
  Tag,
  ShieldCheck,
  Send,
  Sparkles,
  Package,
  Layers,
  Clock,
  CheckCircle,
  AlertCircle,
  Store,
  User,
  Eye,
  ShoppingBag,
} from 'lucide-react';
import OrderConfirmationModal from '../../components/order/OrderConfirmationModal';

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, language, getLocalizedCategory } = useLanguage();
  const { user, isAuthenticated, role } = useAuth();
  const { addToCart, openCart } = useCart();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedPhotoType, setSelectedPhotoType] = useState('enhanced'); // 'enhanced' or 'original'
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);

  // Enquiry form state
  const [enquiryName, setEnquiryName] = useState('');
  const [enquiryEmail, setEnquiryEmail] = useState('');
  const [enquiryPhone, setEnquiryPhone] = useState('');
  const [enquiryMessage, setEnquiryMessage] = useState('');
  const [isSubmittingEnquiry, setIsSubmittingEnquiry] = useState(false);
  const [enquirySuccess, setEnquirySuccess] = useState(false);
  const [enquiryError, setEnquiryError] = useState(null);

  // Pre-fill buyer details if authenticated
  useEffect(() => {
    if (user) {
      if (user.full_name) setEnquiryName(user.full_name);
      if (user.email) setEnquiryEmail(user.email);
      if (user.phone_number) setEnquiryPhone(user.phone_number);
    }
  }, [user]);

  // Fetch product data
  useEffect(() => {
    let isMounted = true;
    async function loadProduct() {
      setLoading(true);
      setError(null);
      try {
        const res = await getMarketplaceProductDetails(id, language);
        if (isMounted) {
          if (res.status === 'success' && (res.data || res.product)) {
            const rawProduct = res.product || res.data;
            const fullProduct = {
              ...rawProduct,
              catalog: res.catalog || rawProduct.catalog,
              artisan: res.artisan || rawProduct.artisan,
              pricing: res.pricing || rawProduct.pricing,
              price: res.pricing?.confirmed_price ?? rawProduct.base_price ?? rawProduct.price,
              base_price: res.pricing?.confirmed_price ?? rawProduct.base_price ?? rawProduct.price,
            };
            setProduct(fullProduct);
            // Default to enhanced image if available, else standard image
            if (fullProduct.enhanced_image_url) {
              setSelectedPhotoType('enhanced');
            } else {
              setSelectedPhotoType('original');
            }

            // Record into recently viewed in local storage
            try {
              const viewedRaw = localStorage.getItem('kalasetu_recently_viewed');
              const viewedList = viewedRaw ? JSON.parse(viewedRaw) : [];
              const filtered = viewedList.filter((item) => item.id !== fullProduct.id);
              const updated = [
                {
                  id: fullProduct.id,
                  title: fullProduct.title,
                  price: fullProduct.price,
                  base_price: fullProduct.base_price,
                  image_url: fullProduct.image_url,
                  category: fullProduct.category?.name || fullProduct.category || 'Craft',
                  artisan_name: fullProduct.artisan?.full_name || 'Master Artisan',
                  viewed_at: new Date().toISOString(),
                },
                ...filtered,
              ].slice(0, 8);
              localStorage.setItem('kalasetu_recently_viewed', JSON.stringify(updated));
            } catch (storageErr) {
              console.error('Failed to update recently viewed:', storageErr);
            }
          } else {
            setError(res.message || 'Product not found');
          }
        }
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.message || 'Error loading product details');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadProduct();
    return () => {
      isMounted = false;
    };
  }, [id, language]);

  // Handle Enquiry Submission
  const handleEnquirySubmit = async (e) => {
    e.preventDefault();
    if (!enquiryName.trim() || !enquiryEmail.trim() || !enquiryMessage.trim()) {
      setEnquiryError('Please provide your name, email, and inquiry message.');
      return;
    }

    setIsSubmittingEnquiry(true);
    setEnquiryError(null);
    try {
      const res = await submitBuyerEnquiry(id, {
        buyer_name: enquiryName.trim(),
        buyer_email: enquiryEmail.trim(),
        buyer_phone: enquiryPhone.trim() || undefined,
        message: enquiryMessage.trim(),
      });

      if (res.status === 'success') {
        setEnquirySuccess(true);
        setEnquiryMessage('');
      } else {
        setEnquiryError(res.message || 'Failed to submit enquiry');
      }
    } catch (err) {
      setEnquiryError(err.response?.data?.message || 'Error sending enquiry to artisan');
    } finally {
      setIsSubmittingEnquiry(false);
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: '1000px', margin: '3rem auto', textAlign: 'center', padding: '2rem' }}>
        <p style={{ color: '#b45309', fontSize: '1.1rem', fontWeight: 600 }}>{t('loading')}</p>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div style={{ maxWidth: '700px', margin: '4rem auto', textAlign: 'center', padding: '2rem' }}>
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
            Product Unavailable
          </h2>
          <p style={{ margin: 0 }}>{error || 'This handcrafted product is no longer active.'}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (window.history.state && window.history.state.idx > 0) {
              navigate(-1);
            } else if (role === 'buyer') {
              navigate('/buyer/dashboard');
            } else {
              navigate('/marketplace');
            }
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            backgroundColor: '#B85C38',
            color: '#ffffff',
            padding: '0.65rem 1.25rem',
            borderRadius: '8px',
            border: 'none',
            fontSize: '0.9rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <ArrowLeft size={16} />
          <span>{t('back') || 'Back'}</span>
        </button>
      </div>
    );
  }

  // Resolve Images
  const hasEnhanced = Boolean(product.enhanced_image_url);
  const hasOriginal = Boolean(product.original_image_url || product.image_url);
  const activeImageUrl =
    selectedPhotoType === 'enhanced' && hasEnhanced
      ? getProductImageUrl(product.enhanced_image_url)
      : getProductImageUrl(product.original_image_url || product.image_url);

  const displayPrice = (product.base_price !== null && product.base_price !== undefined)
    ? `₹${Number(product.base_price).toLocaleString('en-IN')}`
    : product.price ? `₹${Number(product.price).toLocaleString('en-IN')}` : 'Price upon request';

  const locationString = [
    product.artisan?.village_or_town,
    product.artisan?.district,
    product.artisan?.state,
  ]
    .filter(Boolean)
    .join(', ');

  const storyText = product.catalog?.cultural_story || product.story;
  const descriptionText = product.catalog?.description || product.description;

  return (
    <div style={{ maxWidth: '1150px', margin: '0 auto', padding: '1.5rem 1.25rem 4rem' }}>
      {/* Breadcrumb Navigation & Back Button */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: '1.5rem',
          flexWrap: 'wrap',
          gap: '0.75rem',
        }}
      >
        {/* Breadcrumb Trail */}
        <nav
          aria-label="Breadcrumb"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            fontSize: '0.85rem',
            color: '#64748B',
            flexWrap: 'wrap',
          }}
        >
          <Link to="/" style={{ color: '#64748B', textDecoration: 'none' }}>
            {t('home')}
          </Link>
          <span>/</span>

          {role === 'buyer' && (
            <>
              <Link to="/buyer/dashboard" style={{ color: '#64748B', textDecoration: 'none' }}>
                {t('dashboard')}
              </Link>
              <span>/</span>
            </>
          )}

          <Link to="/marketplace" style={{ color: '#64748B', textDecoration: 'none' }}>
            {t('navExplore') || 'Marketplace'}
          </Link>

          {product.category?.name && (
            <>
              <span>/</span>
              <Link
                to={`/marketplace?category=${encodeURIComponent(product.category.name)}`}
                style={{ color: '#64748B', textDecoration: 'none' }}
              >
                {getLocalizedCategory ? getLocalizedCategory(product.category.name) : product.category.name}
              </Link>
            </>
          )}

          <span>/</span>
          <span style={{ fontWeight: 700, color: '#1B2A4A' }}>
            {product.title}
          </span>
        </nav>

        {/* Back Button */}
        <button
          type="button"
          onClick={() => {
            if (window.history.state && window.history.state.idx > 0) {
              navigate(-1);
            } else if (role === 'buyer') {
              navigate('/buyer/dashboard');
            } else {
              navigate('/marketplace');
            }
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            backgroundColor: '#FAF7F2',
            border: '1px solid #EADBCE',
            color: '#B85C38',
            padding: '0.4rem 0.85rem',
            borderRadius: '8px',
            fontSize: '0.85rem',
            fontWeight: 700,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#FEF3C7';
            e.currentTarget.style.borderColor = '#B85C38';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#FAF7F2';
            e.currentTarget.style.borderColor = '#EADBCE';
          }}
          title={t('back') || 'Back'}
        >
          <ArrowLeft size={15} />
          <span>{t('back') || 'Back'}</span>
        </button>
      </div>

      {/* Main Two-Column Layout */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: '2.5rem',
          alignItems: 'start',
        }}
      >
        {/* Left Column: Visuals & Specifications */}
        <div>
          {/* Main Photo Card */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '1px solid #e2e8f0',
              overflow: 'hidden',
              boxShadow: '0 4px 10px rgba(0,0,0,0.05)',
              marginBottom: '1rem',
            }}
          >
            <div
              style={{
                position: 'relative',
                width: '100%',
                paddingTop: '80%', // 5:4 aspect ratio
                backgroundColor: '#f8fafc',
              }}
            >
              {activeImageUrl ? (
                <img
                  src={activeImageUrl}
                  alt={product.title}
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
                  <Package size={56} />
                </div>
              )}

              {/* Verified Living Wage Badge Overlay */}
              <div
                style={{
                  position: 'absolute',
                  top: '12px',
                  left: '12px',
                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                  backdropFilter: 'blur(4px)',
                  color: '#b45309',
                  padding: '0.35rem 0.75rem',
                  borderRadius: '20px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
                }}
              >
                <ShieldCheck size={14} color="#b45309" />
                <span>{t('verifiedLivingWage')}</span>
              </div>
            </div>

            {/* Photo View Toggle: Studio Enhanced vs Original */}
            {hasEnhanced && hasOriginal && (
              <div
                style={{
                  display: 'flex',
                  borderTop: '1px solid #e2e8f0',
                  backgroundColor: '#fafaf9',
                }}
              >
                <button
                  type="button"
                  onClick={() => setSelectedPhotoType('enhanced')}
                  style={{
                    flex: 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    padding: '0.65rem',
                    border: 'none',
                    borderRight: '1px solid #e2e8f0',
                    backgroundColor: selectedPhotoType === 'enhanced' ? '#ffffff' : 'transparent',
                    color: selectedPhotoType === 'enhanced' ? '#b45309' : '#64748b',
                    fontWeight: selectedPhotoType === 'enhanced' ? 700 : 500,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={14} />
                  <span>{t('viewEnhancedPhoto')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPhotoType('original')}
                  style={{
                    flex: 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.4rem',
                    padding: '0.65rem',
                    border: 'none',
                    backgroundColor: selectedPhotoType === 'original' ? '#ffffff' : 'transparent',
                    color: selectedPhotoType === 'original' ? '#b45309' : '#64748b',
                    fontWeight: selectedPhotoType === 'original' ? 700 : 500,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                  }}
                >
                  <Eye size={14} />
                  <span>{t('viewOriginalPhoto')}</span>
                </button>
              </div>
            )}
          </div>

          {/* Craft Specifications Card */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              padding: '1.25rem',
              boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
            }}
          >
            <h3
              style={{
                fontSize: '1rem',
                fontWeight: 700,
                color: '#1e293b',
                margin: '0 0 1rem 0',
                display: 'flex',
                alignItems: 'center',
                gap: '0.4rem',
              }}
            >
              <Layers size={17} color="#b45309" />
              <span>{t('craftSpecifications')}</span>
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.88rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.4rem' }}>
                <span style={{ color: '#64748b' }}>{t('category')}</span>
                <strong style={{ color: '#1e293b' }}>{getLocalizedCategory(product.category_name)}</strong>
              </div>

              {product.craft_type && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.4rem' }}>
                  <span style={{ color: '#64748b' }}>{t('techniqueUsed')}</span>
                  <strong style={{ color: '#1e293b' }}>{product.craft_type}</strong>
                </div>
              )}

              {product.materials && product.materials.length > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.4rem' }}>
                  <span style={{ color: '#64748b' }}>{t('materialsUsed')}</span>
                  <span style={{ color: '#1e293b', fontWeight: 600, textAlign: 'right' }}>
                    {Array.isArray(product.materials) ? product.materials.join(', ') : product.materials}
                  </span>
                </div>
              )}

              {product.dimensions && (
                <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.4rem' }}>
                  <span style={{ color: '#64748b' }}>{t('dimensions')}</span>
                  <span style={{ color: '#1e293b', fontWeight: 600 }}>{product.dimensions}</span>
                </div>
              )}

              {locationString && (
                <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '0.2rem' }}>
                  <span style={{ color: '#64748b' }}>{t('regionalOrigin')}</span>
                  <strong style={{ color: '#b45309', textAlign: 'right' }}>{locationString}</strong>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Title, Living-Wage Pricing, AI Heritage Story, Artisan Card, Enquiry */}
        <div>
          {/* Category Tag */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
            <span
              style={{
                fontSize: '0.8rem',
                fontWeight: 700,
                color: '#b45309',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              {getLocalizedCategory(product.category_name)}
            </span>
            {product.craft_type && (
              <>
                <span style={{ color: '#cbd5e1' }}>•</span>
                <span style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 500 }}>
                  {product.craft_type}
                </span>
              </>
            )}
          </div>

          {/* Product Title */}
          <h1
            style={{
              fontSize: '1.9rem',
              fontWeight: 800,
              color: '#1e293b',
              margin: '0 0 1rem 0',
              lineHeight: 1.25,
            }}
          >
            {product.title}
          </h1>

          {/* Pricing Box */}
          <div
            style={{
              backgroundColor: '#fffbeb',
              borderRadius: '12px',
              border: '1px solid #fef3c7',
              padding: '1.25rem 1.5rem',
              marginBottom: '1.75rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div>
              <span style={{ display: 'block', fontSize: '0.75rem', color: '#92400e', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.02em' }}>
                {t('directArtisanPrice')}
              </span>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: '#78350f' }}>
                {displayPrice}
              </div>
              <span style={{ fontSize: '0.78rem', color: '#b45309', display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.2rem' }}>
                <CheckCircle size={13} color="#15803d" />
                <span>{t('guaranteedFairPrice')}</span>
              </span>
            </div>

            {/* Stock Availability */}
            <div>
              {product.stock_quantity > 0 ? (
                <div
                  style={{
                    backgroundColor: '#dcfce7',
                    color: '#166534',
                    padding: '0.4rem 0.85rem',
                    borderRadius: '20px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    textAlign: 'center',
                  }}
                >
                  {t('inStock')} ({product.stock_quantity} available)
                </div>
              ) : (
                <div
                  style={{
                    backgroundColor: '#fee2e2',
                    color: '#991b1b',
                    padding: '0.4rem 0.85rem',
                    borderRadius: '20px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                  }}
                >
                  {t('outOfStock')}
                </div>
              )}
            </div>
          </div>

          {/* Purchase & Enquiry Action Buttons */}
          <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.75rem', flexWrap: 'wrap' }}>
            {/* Buy Now & Add to Cart: Exclusively for users with the 'buyer' role */}
            {role === 'buyer' ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsOrderModalOpen(true)}
                  disabled={product.stock_quantity <= 0}
                  style={{
                    flex: 1,
                    minWidth: '180px',
                    backgroundColor: product.stock_quantity > 0 ? '#b45309' : '#cbd5e1',
                    color: '#ffffff',
                    padding: '0.85rem 1.5rem',
                    borderRadius: '12px',
                    border: 'none',
                    fontSize: '0.95rem',
                    fontWeight: 700,
                    cursor: product.stock_quantity > 0 ? 'pointer' : 'not-allowed',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    boxShadow: product.stock_quantity > 0 ? '0 4px 12px rgba(180, 83, 9, 0.25)' : 'none',
                    transition: 'all 0.2s',
                  }}
                >
                  <ShoppingBag size={18} />
                  <span>{t('buyNowBtn')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    addToCart(product, 1);
                    openCart();
                  }}
                  disabled={product.stock_quantity <= 0}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    padding: '0.85rem 1.25rem',
                    backgroundColor: '#FAF7F2',
                    border: '1.5px solid #EADBCE',
                    color: '#B85C38',
                    borderRadius: '12px',
                    fontSize: '0.95rem',
                    fontWeight: 700,
                    cursor: product.stock_quantity > 0 ? 'pointer' : 'not-allowed',
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={(e) => {
                    if (product.stock_quantity > 0) {
                      e.currentTarget.style.backgroundColor = '#FEF3C7';
                      e.currentTarget.style.borderColor = '#B85C38';
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = '#FAF7F2';
                    e.currentTarget.style.borderColor = '#EADBCE';
                  }}
                >
                  <ShoppingBag size={18} />
                  <span>{t('addToCart') || 'Add to Cart'}</span>
                </button>
              </>
            ) : !isAuthenticated ? (
              <button
                type="button"
                onClick={() => navigate(`/login?redirect=/products/${product.id}`)}
                style={{
                  flex: 1,
                  minWidth: '220px',
                  backgroundColor: '#B85C38',
                  color: '#FFFFFF',
                  padding: '0.85rem 1.25rem',
                  borderRadius: '12px',
                  border: 'none',
                  fontSize: '0.92rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                }}
              >
                <ShoppingBag size={17} />
                <span>Log in as Buyer to Purchase</span>
              </button>
            ) : (
              <div
                style={{
                  flex: 1,
                  minWidth: '240px',
                  padding: '0.65rem 1rem',
                  backgroundColor: '#F1F5F9',
                  border: '1px solid #CBD5E1',
                  borderRadius: '10px',
                  fontSize: '0.82rem',
                  color: '#475569',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                }}
              >
                <ShieldCheck size={16} color="#64748B" />
                <span>
                  {role === 'artisan'
                    ? 'Artisan View: Cart and checkout are available exclusively to buyers.'
                    : 'Admin View: Cart and purchasing are restricted to buyer accounts.'}
                </span>
              </div>
            )}

            <a
              href="#enquiry-section"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                padding: '0.85rem 1.25rem',
                backgroundColor: '#ffffff',
                border: '2px solid #b45309',
                color: '#b45309',
                borderRadius: '12px',
                fontSize: '0.95rem',
                fontWeight: 700,
                textDecoration: 'none',
                transition: 'all 0.2s',
              }}
            >
              <Send size={16} />
              <span>{t('enquireNow')}</span>
            </a>
          </div>

          {/* Cultural Heritage Story Section */}
          {storyText && (
            <div style={{ marginBottom: '1.75rem' }}>
              <h3
                style={{
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  color: '#1e293b',
                  margin: '0 0 0.6rem 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                }}
              >
                <Sparkles size={17} color="#b45309" />
                <span>{t('craftStory')}</span>
              </h3>
              <div
                style={{
                  backgroundColor: '#ffffff',
                  padding: '1.25rem',
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  color: '#334155',
                  fontSize: '0.92rem',
                  lineHeight: 1.6,
                  fontStyle: 'italic',
                }}
              >
                "{storyText}"
              </div>
            </div>
          )}

          {/* Product Description */}
          {descriptionText && (
            <div style={{ marginBottom: '1.75rem' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#1e293b', margin: '0 0 0.6rem 0' }}>
                Description
              </h3>
              <p style={{ color: '#475569', fontSize: '0.92rem', lineHeight: 1.6, margin: 0 }}>
                {descriptionText}
              </p>
            </div>
          )}

          {/* Safe Artisan Maker Card */}
          {product.artisan && (
            <div
              style={{
                backgroundColor: '#f8fafc',
                borderRadius: '14px',
                border: '1px solid #e2e8f0',
                padding: '1.25rem',
                marginBottom: '2rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <div
                    style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '50%',
                      backgroundColor: '#fef3c7',
                      color: '#b45309',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <User size={20} />
                  </div>
                  <div>
                    <span style={{ display: 'block', fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                      {t('artisanMaker')}
                    </span>
                    <strong style={{ fontSize: '1.05rem', color: '#1e293b' }}>
                      {product.artisan.full_name}
                    </strong>
                  </div>
                </div>

                <Link
                  to={`/artisans/${product.artisan.id}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    backgroundColor: '#ffffff',
                    border: '1px solid #cbd5e1',
                    color: '#334155',
                    padding: '0.4rem 0.85rem',
                    borderRadius: '8px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  <Store size={14} color="#b45309" />
                  <span>{t('viewArtisanProfile')}</span>
                </Link>
              </div>

              {locationString && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.84rem', color: '#64748b', marginBottom: '0.5rem' }}>
                  <MapPin size={14} color="#94a3b8" />
                  <span>{locationString}</span>
                </div>
              )}

              {product.artisan.bio && (
                <p style={{ fontSize: '0.85rem', color: '#475569', margin: '0.5rem 0 0', lineHeight: 1.45 }}>
                  {product.artisan.bio}
                </p>
              )}
            </div>
          )}

          {/* Direct Buyer Enquiry Section */}
          <div
            id="enquiry-section"
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              border: '2px solid #fde68a',
              padding: '1.5rem',
              boxShadow: '0 4px 12px rgba(180, 83, 9, 0.08)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
              <Send size={18} color="#b45309" />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#78350f', margin: 0 }}>
                {t('enquireNow')}
              </h3>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#64748b', margin: '0 0 1.25rem 0' }}>
              {t('enquireSubtitle')}
            </p>

            {enquirySuccess ? (
              <div
                style={{
                  backgroundColor: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '10px',
                  padding: '1.25rem',
                  color: '#15803d',
                  textAlign: 'center',
                }}
              >
                <CheckCircle size={32} style={{ margin: '0 auto 0.5rem' }} />
                <strong style={{ display: 'block', fontSize: '0.98rem', marginBottom: '0.25rem' }}>
                  {t('enquirySentSuccess')}
                </strong>
                <p style={{ fontSize: '0.85rem', margin: 0, color: '#166534' }}>
                  {t('enquirySentSuccessDesc')}
                </p>
                <button
                  type="button"
                  onClick={() => setEnquirySuccess(false)}
                  style={{
                    marginTop: '1rem',
                    backgroundColor: '#ffffff',
                    border: '1px solid #86efac',
                    color: '#15803d',
                    padding: '0.4rem 0.85rem',
                    borderRadius: '6px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleEnquirySubmit}>
                {enquiryError && (
                  <div
                    style={{
                      backgroundColor: '#fef2f2',
                      color: '#991b1b',
                      padding: '0.75rem',
                      borderRadius: '6px',
                      fontSize: '0.85rem',
                      marginBottom: '1rem',
                      border: '1px solid #fecaca',
                    }}
                  >
                    {enquiryError}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
                  <div>
                    <label style={labelStyle}>{t('buyerName')} *</label>
                    <input
                      type="text"
                      required
                      value={enquiryName}
                      onChange={(e) => setEnquiryName(e.target.value)}
                      placeholder="e.g. Ramesh Chandra"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>{t('buyerEmail')} *</label>
                    <input
                      type="email"
                      required
                      value={enquiryEmail}
                      onChange={(e) => setEnquiryEmail(e.target.value)}
                      placeholder="e.g. patron@example.com"
                      style={inputStyle}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: '0.75rem' }}>
                  <label style={labelStyle}>{t('buyerPhone')}</label>
                  <input
                    type="tel"
                    value={enquiryPhone}
                    onChange={(e) => setEnquiryPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    style={inputStyle}
                  />
                </div>

                <div style={{ marginBottom: '1.25rem' }}>
                  <label style={labelStyle}>{t('enquiryMessage')} *</label>
                  <textarea
                    required
                    rows={4}
                    value={enquiryMessage}
                    onChange={(e) => setEnquiryMessage(e.target.value)}
                    placeholder={t('enquiryMessagePlaceholder')}
                    style={{ ...inputStyle, resize: 'vertical' }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingEnquiry}
                  style={{
                    width: '100%',
                    backgroundColor: '#b45309',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.75rem',
                    fontSize: '0.95rem',
                    fontWeight: 700,
                    cursor: isSubmittingEnquiry ? 'not-allowed' : 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 2px 6px rgba(180, 83, 9, 0.25)',
                  }}
                >
                  <Send size={16} />
                  <span>{isSubmittingEnquiry ? t('sendingEnquiry') : t('sendEnquiry')}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Order Confirmation Modal */}
      {product && (
        <OrderConfirmationModal
          product={product}
          isOpen={isOrderModalOpen}
          onClose={() => setIsOrderModalOpen(false)}
          onOrderSuccess={(order) => {
            // Decrement local stock count immediately
            setProduct((prev) => ({
              ...prev,
              stock_quantity: Math.max(0, (prev.stock_quantity || 0) - order.quantity),
            }));
          }}
        />
      )}
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '0.78rem',
  fontWeight: 600,
  color: '#475569',
  marginBottom: '0.25rem',
};

const inputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '0.6rem 0.75rem',
  borderRadius: '6px',
  border: '1px solid #cbd5e1',
  fontSize: '0.88rem',
  color: '#1e293b',
  outline: 'none',
  backgroundColor: '#f8fafc',
};
