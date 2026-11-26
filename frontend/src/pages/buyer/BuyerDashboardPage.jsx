import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../context/LanguageContext';
import { useCart } from '../../context/CartContext';
import BuyerLayout from '../../components/buyer/BuyerLayout';
import {
  getRecommendedProducts,
  getFeaturedProducts,
  getBuyerOrders,
  getBuyerEnquiries,
  getBuyerFavourites,
  getRecommendedArtisans,
  recordRecommendationFeedback,
  getProductImageUrl,
} from '../../services/api';
import RecommendedProductCard from '../../components/recommendations/RecommendedProductCard';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import EnquiryStatusBadge from '../../components/enquiry/EnquiryStatusBadge';
import {
  ShoppingBag,
  Sparkles,
  User,
  ArrowRight,
  MessageSquare,
  Bookmark,
  Package,
  ChevronRight,
  Palette,
  Scissors,
  Gem,
  TreePine,
  Trees,
  Home,
  CheckCircle2,
  Heart,
  Store,
  Layers,
  MapPin,
  Clock,
  ShieldCheck,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';

export default function BuyerDashboardPage() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const { addToCart, openCart } = useCart();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);
  const [topRecs, setTopRecs] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [ordersCount, setOrdersCount] = useState(0);
  const [recentEnquiries, setRecentEnquiries] = useState([]);
  const [enquiriesCount, setEnquiriesCount] = useState(0);
  const [favouritesCount, setFavouritesCount] = useState(0);
  const [favouritesMap, setFavouritesMap] = useState({});
  const [artisanStories, setArtisanStories] = useState([]);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [error, setError] = useState(null);

  // Fetch Dashboard data on mount
  useEffect(() => {
    let isMounted = true;

    // Load recently viewed from localStorage
    try {
      const raw = localStorage.getItem('kalasetu_recently_viewed');
      if (raw) {
        setRecentlyViewed(JSON.parse(raw));
      }
    } catch (e) {
      console.error('Failed to parse recently viewed items', e);
    }

    async function fetchDashboardData() {
      setLoading(true);
      setError(null);

      try {
        const [recsRes, featRes, ordersRes, enqRes, favRes, artisansRes] = await Promise.allSettled([
          getRecommendedProducts({ per_page: 3 }),
          getFeaturedProducts(4),
          getBuyerOrders({ per_page: 3 }),
          getBuyerEnquiries({ per_page: 3 }),
          getBuyerFavourites(),
          getRecommendedArtisans({ per_page: 3 }),
        ]);

        if (isMounted) {
          // Recommendations
          if (recsRes.status === 'fulfilled' && recsRes.value?.status === 'success') {
            setTopRecs(recsRes.value.recommendations || []);
          }

          // Featured Products
          if (featRes.status === 'fulfilled' && featRes.value?.status === 'success') {
            setFeaturedProducts(featRes.value.featured_products || featRes.value.data || []);
          }

          // Orders
          if (ordersRes.status === 'fulfilled' && ordersRes.value?.status === 'success') {
            setRecentOrders(ordersRes.value.orders || []);
            setOrdersCount(ordersRes.value.pagination?.total || ordersRes.value.orders?.length || 0);
          }

          // Enquiries
          if (enqRes.status === 'fulfilled' && enqRes.value?.status === 'success') {
            setRecentEnquiries(enqRes.value.enquiries || []);
            setEnquiriesCount(enqRes.value.pagination?.total || enqRes.value.enquiries?.length || 0);
          }

          // Favourites
          if (favRes.status === 'fulfilled' && favRes.value?.status === 'success') {
            const favList = favRes.value.favourites || [];
            setFavouritesCount(favList.length);
            const map = {};
            favList.forEach((fav) => {
              if (fav.product_id) map[fav.product_id] = true;
            });
            setFavouritesMap(map);
          }

          // Artisan Stories
          if (artisansRes.status === 'fulfilled' && artisansRes.value?.status === 'success') {
            setArtisanStories(artisansRes.value.artisans || artisansRes.value.data || []);
          }
        }
      } catch (err) {
        if (isMounted) setError(err.message || 'Failed to load dashboard data');
      } finally {
        if (isMounted) {
          setLoading(false);
          setLoadingFeatured(false);
        }
      }
    }

    fetchDashboardData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Toggle Save / Wishlist for a product
  const handleToggleWishlist = async (product, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    const isCurrentlySaved = Boolean(favouritesMap[product.id]);
    const nextState = !isCurrentlySaved;

    setFavouritesMap((prev) => ({ ...prev, [product.id]: nextState }));
    setFavouritesCount((prev) => Math.max(0, prev + (nextState ? 1 : -1)));

    try {
      await recordRecommendationFeedback({
        product_id: product.id,
        feedback_type: nextState ? 'favourite' : 'dismissed',
      });
    } catch (err) {
      console.error('Failed to toggle favourite feedback:', err);
      // Revert on error
      setFavouritesMap((prev) => ({ ...prev, [product.id]: isCurrentlySaved }));
      setFavouritesCount((prev) => Math.max(0, prev + (isCurrentlySaved ? 1 : -1)));
    }
  };

  // 6 Primary Craft Categories
  const categories = [
    {
      id: 'pottery',
      name: t('categoryPottery') || 'Pottery',
      query: 'Pottery',
      icon: <Palette size={22} color="#B85C38" />,
      bg: '#FEF3C7',
      desc: 'Terracotta, clay pots & glazed ceramics',
    },
    {
      id: 'handloom',
      name: t('categoryHandloom') || 'Handloom & Textiles',
      query: 'Handloom & Textiles',
      icon: <Scissors size={22} color="#B85C38" />,
      bg: '#FDF4EB',
      desc: 'Ikat, khadi, silk & traditional weaves',
    },
    {
      id: 'jewellery',
      name: t('categoryJewellery') || 'Jewellery',
      query: 'Jewellery',
      icon: <Gem size={22} color="#B85C38" />,
      bg: '#FCE7F3',
      desc: 'Dokra brass, filigree & terracotta',
    },
    {
      id: 'woodcraft',
      name: t('categoryWoodcraft') || 'Woodcraft',
      query: 'Woodcraft',
      icon: <TreePine size={22} color="#B85C38" />,
      bg: '#FEF3C7',
      desc: 'Hand-carved panels & lacquered toys',
    },
    {
      id: 'bamboo',
      name: t('categoryBamboo') || 'Bamboo & Jute',
      query: 'Bamboo & Jute',
      icon: <Trees size={22} color="#B85C38" />,
      bg: '#DCFCE7',
      desc: 'Eco-friendly weaves & lifestyle crafts',
    },
    {
      id: 'homedecor',
      name: t('categoryHomeDecor') || 'Home Decor',
      query: 'Home Decor',
      icon: <Home size={22} color="#B85C38" />,
      bg: '#E0E7FF',
      desc: 'Brass artifacts, wall art & living decor',
    },
  ];

  return (
    <BuyerLayout activeTab="dashboard">
      <div style={{ width: '100%', margin: '0 auto' }}>
        {/* Breadcrumb Navigation */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.82rem',
            color: '#64748B',
            marginBottom: '1rem',
          }}
        >
          <Link to="/" style={{ color: '#64748B', textDecoration: 'none' }}>
            {t('home')}
          </Link>
          <span>/</span>
          <span style={{ fontWeight: 700, color: '#1B2A4A' }}>{t('buyerDashboardTitle')}</span>
        </div>

        {/* 1. Welcome Banner (Reduced Height, Exact Prompt Copy, kalaSetu Palette) */}
        <div
          style={{
            background: 'linear-gradient(135deg, #1B2A4A 0%, #24364B 60%, #B85C38 100%)',
            borderRadius: '18px',
            padding: '1.65rem 2rem',
            color: '#FFFFFF',
            boxShadow: '0 6px 20px rgba(27, 42, 74, 0.14)',
            marginBottom: '1.75rem',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ maxWidth: '820px' }}>
            {/* Patron Welcome Tag */}
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.25rem 0.75rem',
                borderRadius: '9999px',
                backgroundColor: 'rgba(255, 255, 255, 0.15)',
                color: '#FEF3C7',
                fontSize: '0.75rem',
                fontWeight: 700,
                backdropFilter: 'blur(4px)',
                marginBottom: '0.65rem',
              }}
            >
              <Sparkles size={13} color="#FBBF24" />
              <span>{user?.full_name ? t('buyerWelcomeTitle', { name: user.full_name }) : t('buyerPortalBadge')}</span>
            </div>

            {/* Main Headline */}
            <h1
              style={{
                fontSize: '1.85rem',
                fontWeight: 800,
                color: '#FFFFFF',
                margin: '0 0 0.45rem 0',
                letterSpacing: '-0.02em',
                lineHeight: 1.25,
              }}
            >
              {t('buyerBannerTitle') || 'Discover Handmade Treasures'}
            </h1>

            {/* Subtitle */}
            <p
              style={{
                fontSize: '0.92rem',
                color: '#E2E8F0',
                margin: '0 0 1.25rem 0',
                lineHeight: 1.5,
                opacity: 0.95,
              }}
            >
              {t('buyerBannerSubtitle') ||
                'Explore unique handcrafted products and connect directly with the artisans who create them.'}
            </p>

            {/* Shortcuts: Marketplace, Recommendations, Enquiries, Orders */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              <Link
                to="/marketplace"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  backgroundColor: '#B85C38',
                  color: '#FFFFFF',
                  padding: '0.55rem 1.15rem',
                  borderRadius: '10px',
                  textDecoration: 'none',
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  boxShadow: '0 3px 10px rgba(184, 92, 56, 0.35)',
                  transition: 'background-color 0.15s ease',
                }}
              >
                <ShoppingBag size={15} />
                <span>{t('exploreCraftsMarketplace')}</span>
                <ArrowRight size={13} />
              </Link>

              <Link
                to="/buyer/recommendations"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.15)',
                  color: '#FFFFFF',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  padding: '0.55rem 1.15rem',
                  borderRadius: '10px',
                  textDecoration: 'none',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  backdropFilter: 'blur(4px)',
                }}
              >
                <Sparkles size={15} color="#FBBF24" />
                <span>{t('recommendationsNav')}</span>
              </Link>

              <Link
                to="/buyer/enquiries"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  color: '#FFFFFF',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  padding: '0.55rem 1.15rem',
                  borderRadius: '10px',
                  textDecoration: 'none',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  backdropFilter: 'blur(4px)',
                }}
              >
                <MessageSquare size={15} />
                <span>{t('artisanInquiriesBtn')}</span>
              </Link>

              <Link
                to="/buyer/orders"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  color: '#FFFFFF',
                  border: '1px solid rgba(255, 255, 255, 0.2)',
                  padding: '0.55rem 1.15rem',
                  borderRadius: '10px',
                  textDecoration: 'none',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  backdropFilter: 'blur(4px)',
                }}
              >
                <Package size={15} />
                <span>{t('myOrdersBtn')}</span>
              </Link>
            </div>
          </div>
        </div>

        {/* 2. Product Categories Section (Pottery, Handloom, Jewellery, Woodcraft, Bamboo & Jute, Home Decor) */}
        <div style={{ marginBottom: '2rem' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-end',
              marginBottom: '1rem',
            }}
          >
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B2A4A', margin: '0 0 0.25rem 0' }}>
                {t('browseByCategories') || 'Explore Handcrafted Categories'}
              </h2>
              <p style={{ fontSize: '0.82rem', color: '#64748B', margin: 0 }}>
                {t('browseByCategoriesSub') ||
                  'Discover genuine GI heritage crafts preserved across Indian artisan clusters'}
              </p>
            </div>
            <Link
              to="/marketplace"
              style={{
                color: '#B85C38',
                fontSize: '0.82rem',
                fontWeight: 700,
                textDecoration: 'none',
                display: 'flex',
                alignItems: 'center',
                gap: '3px',
              }}
            >
              <span>{t('viewAll')}</span>
              <ChevronRight size={14} />
            </Link>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: '1rem',
            }}
          >
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/marketplace?category=${encodeURIComponent(cat.query)}`}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '14px',
                  border: '1.5px solid #EADBCE',
                  padding: '1.15rem 1rem',
                  textDecoration: 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  boxShadow: '0 2px 8px rgba(27, 42, 74, 0.03)',
                  transition: 'all 0.18s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-3px)';
                  e.currentTarget.style.borderColor = '#B85C38';
                  e.currentTarget.style.boxShadow = '0 6px 16px rgba(184, 92, 56, 0.12)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.borderColor = '#EADBCE';
                  e.currentTarget.style.boxShadow = '0 2px 8px rgba(27, 42, 74, 0.03)';
                }}
              >
                <div
                  style={{
                    width: '48px',
                    height: '48px',
                    borderRadius: '12px',
                    backgroundColor: cat.bg,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: '0.75rem',
                  }}
                >
                  {cat.icon}
                </div>
                <h3
                  style={{
                    fontSize: '0.92rem',
                    fontWeight: 700,
                    color: '#1B2A4A',
                    margin: '0 0 0.25rem 0',
                    lineHeight: 1.3,
                  }}
                >
                  {cat.name}
                </h3>
                <span style={{ fontSize: '0.72rem', color: '#64748B', lineHeight: 1.35 }}>{cat.desc}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* 3. 4 Stat Metric Cards (Updated with Verified Claims) */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
            gap: '1rem',
            marginBottom: '2rem',
          }}
        >
          {/* Stat 1: Orders */}
          <Link
            to="/buyer/orders"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              border: '1px solid #EADBCE',
              padding: '1.15rem 1.35rem',
              boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
              textDecoration: 'none',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.borderColor = '#B85C38';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'none';
              e.currentTarget.style.borderColor = '#EADBCE';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  backgroundColor: '#FEF3C7',
                  color: '#B85C38',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShoppingBag size={20} />
              </div>
              <span style={{ fontSize: '0.75rem', color: '#B85C38', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '2px' }}>
                <span>{t('trackOrder')}</span>
                <ChevronRight size={13} />
              </span>
            </div>
            <div>
              <span style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1B2A4A', lineHeight: 1.1, display: 'block' }}>
                {ordersCount}
              </span>
              <strong style={{ fontSize: '0.85rem', color: '#334155', fontWeight: 700, display: 'block', marginTop: '0.15rem' }}>
                {t('purchaseOrdersStat')}
              </strong>
              <span style={{ fontSize: '0.74rem', color: '#64748B' }}>{t('ordersStatSub')}</span>
            </div>
          </Link>

          {/* Stat 2: Active Enquiries */}
          <Link
            to="/buyer/enquiries"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              border: '1px solid #EADBCE',
              padding: '1.15rem 1.35rem',
              boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
              textDecoration: 'none',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.borderColor = '#B85C38';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'none';
              e.currentTarget.style.borderColor = '#EADBCE';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  backgroundColor: '#E0E7FF',
                  color: '#3730A3',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MessageSquare size={20} />
              </div>
              <span style={{ fontSize: '0.75rem', color: '#3730A3', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '2px' }}>
                <span>{t('chatWithArtisan')}</span>
                <ChevronRight size={13} />
              </span>
            </div>
            <div>
              <span style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1B2A4A', lineHeight: 1.1, display: 'block' }}>
                {enquiriesCount}
              </span>
              <strong style={{ fontSize: '0.85rem', color: '#334155', fontWeight: 700, display: 'block', marginTop: '0.15rem' }}>
                {t('artisanConversationsStat')}
              </strong>
              <span style={{ fontSize: '0.74rem', color: '#64748B' }}>{t('enquiriesStatSub')}</span>
            </div>
          </Link>

          {/* Stat 3: Favourites */}
          <Link
            to="/buyer/recommendations?tab=favourites"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              border: '1px solid #EADBCE',
              padding: '1.15rem 1.35rem',
              boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
              textDecoration: 'none',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.borderColor = '#B85C38';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'none';
              e.currentTarget.style.borderColor = '#EADBCE';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  backgroundColor: '#FCE7F3',
                  color: '#BE185D',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Bookmark size={20} />
              </div>
              <span style={{ fontSize: '0.75rem', color: '#BE185D', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '2px' }}>
                <span>{t('wishlistLink')}</span>
                <ChevronRight size={13} />
              </span>
            </div>
            <div>
              <span style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1B2A4A', lineHeight: 1.1, display: 'block' }}>
                {favouritesCount}
              </span>
              <strong style={{ fontSize: '0.85rem', color: '#334155', fontWeight: 700, display: 'block', marginTop: '0.15rem' }}>
                {t('savedCraftsStat')}
              </strong>
              <span style={{ fontSize: '0.74rem', color: '#64748B' }}>{t('favouritesStatSub')}</span>
            </div>
          </Link>

          {/* Stat 4: Verified Artisans & Clusters */}
          <Link
            to="/marketplace"
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '16px',
              border: '1px solid #EADBCE',
              padding: '1.15rem 1.35rem',
              boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
              textDecoration: 'none',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              transition: 'all 0.15s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.borderColor = '#B85C38';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'none';
              e.currentTarget.style.borderColor = '#EADBCE';
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '10px',
                  backgroundColor: '#DCFCE7',
                  color: '#15803D',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShieldCheck size={20} />
              </div>
              <span style={{ fontSize: '0.72rem', backgroundColor: '#ECFDF5', color: '#15803D', padding: '2px 8px', borderRadius: '9999px', fontWeight: 700, border: '1px solid #BBF7D0' }}>
                {t('verifiedBadge')}
              </span>
            </div>
            <div>
              <span style={{ fontSize: '1.75rem', fontWeight: 800, color: '#15803D', lineHeight: 1.1, display: 'block' }}>
                100%
              </span>
              <strong style={{ fontSize: '0.85rem', color: '#334155', fontWeight: 700, display: 'block', marginTop: '0.15rem' }}>
                {t('verifiedArtisansStat') || 'Verified Artisans'}
              </strong>
              <span style={{ fontSize: '0.74rem', color: '#64748B' }}>
                {t('verifiedClustersSub') || 'Indigenous craft clusters across India'}
              </span>
            </div>
          </Link>
        </div>

        {/* 4. Featured Products (Real API Products, View Details, Wishlist, Add to Cart) */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '20px',
            border: '1px solid #EADBCE',
            padding: '1.75rem',
            boxShadow: '0 4px 14px rgba(27, 42, 74, 0.04)',
            marginBottom: '2rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '1.25rem',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                <Sparkles size={18} color="#B85C38" />
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B2A4A', margin: 0 }}>
                  {t('featuredProductsTitle') || 'Featured Masterpieces'}
                </h2>
              </div>
              <p style={{ fontSize: '0.82rem', color: '#64748B', margin: 0 }}>
                {t('featuredProductsSub') || 'Directly from the hands of certified Indian master artisans'}
              </p>
            </div>

            <Link
              to="/marketplace"
              style={{
                color: '#B85C38',
                fontSize: '0.82rem',
                fontWeight: 700,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem',
                padding: '0.45rem 0.85rem',
                borderRadius: '8px',
                backgroundColor: '#FAF7F2',
                border: '1px solid #EADBCE',
                transition: 'background-color 0.15s ease',
              }}
            >
              <span>{t('landingViewAllProducts') || 'Explore Marketplace'}</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {loadingFeatured ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', color: '#64748B', fontSize: '0.88rem' }}>
              <RefreshCw size={24} color="#B85C38" className="animate-spin" style={{ margin: '0 auto 0.5rem' }} />
              <span>{t('loading')}</span>
            </div>
          ) : featuredProducts.length > 0 ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
                gap: '1.25rem',
              }}
            >
              {featuredProducts.map((product) => {
                const artisanName = product.artisan?.full_name || 'Master Artisan';
                const isSaved = Boolean(favouritesMap[product.id]);
                const price = Number(product.base_price || product.confirmed_price || product.price || 0);
                const isAvailable = product.stock_quantity !== 0 && product.status !== 'out_of_stock';

                return (
                  <div
                    key={product.id}
                    style={{
                      borderRadius: '16px',
                      border: '1.5px solid #EADBCE',
                      backgroundColor: '#FFFFFF',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      transition: 'all 0.18s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-3px)';
                      e.currentTarget.style.borderColor = '#B85C38';
                      e.currentTarget.style.boxShadow = '0 8px 20px rgba(184, 92, 56, 0.12)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'none';
                      e.currentTarget.style.borderColor = '#EADBCE';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                    {/* Image Area with Availability Badge & Wishlist Button */}
                    <div
                      style={{
                        position: 'relative',
                        width: '100%',
                        height: '180px',
                        backgroundColor: '#FAF7F2',
                        overflow: 'hidden',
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
                            transition: 'transform 0.3s ease',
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
                            color: '#94A3B8',
                          }}
                        >
                          <Package size={36} />
                        </div>
                      )}

                      {/* Availability Tag */}
                      <div
                        style={{
                          position: 'absolute',
                          top: '10px',
                          left: '10px',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          backgroundColor: isAvailable ? 'rgba(22, 101, 52, 0.88)' : 'rgba(100, 116, 139, 0.88)',
                          color: '#FFFFFF',
                          backdropFilter: 'blur(4px)',
                        }}
                      >
                        {isAvailable ? t('inStock') || 'In Stock' : t('outOfStock') || 'Out of Stock'}
                      </div>

                      {/* Wishlist Toggle Button */}
                      <button
                        type="button"
                        onClick={(e) => handleToggleWishlist(product, e)}
                        style={{
                          position: 'absolute',
                          top: '10px',
                          right: '10px',
                          width: '32px',
                          height: '32px',
                          borderRadius: '50%',
                          backgroundColor: 'rgba(255, 255, 255, 0.92)',
                          border: 'none',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.1)',
                          transition: 'transform 0.12s ease',
                        }}
                        title={isSaved ? 'Remove from Wishlist' : 'Save to Wishlist'}
                      >
                        <Heart
                          size={16}
                          color={isSaved ? '#BE185D' : '#64748B'}
                          fill={isSaved ? '#BE185D' : 'none'}
                        />
                      </button>
                    </div>

                    {/* Card Body */}
                    <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between' }}>
                      <div>
                        {/* Craft Category */}
                        <span
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            color: '#B85C38',
                            textTransform: 'uppercase',
                            letterSpacing: '0.04em',
                            display: 'block',
                            marginBottom: '4px',
                          }}
                        >
                          {product.category?.name || product.craft_type || 'Heritage Craft'}
                        </span>

                        {/* Title */}
                        <Link
                          to={`/products/${product.id}`}
                          style={{
                            fontSize: '0.96rem',
                            fontWeight: 800,
                            color: '#1B2A4A',
                            textDecoration: 'none',
                            lineHeight: 1.3,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                            marginBottom: '6px',
                          }}
                        >
                          {product.title}
                        </Link>

                        {/* Artisan Name */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', color: '#64748B', marginBottom: '0.85rem' }}>
                          <User size={13} color="#B85C38" />
                          <span>{artisanName}</span>
                        </div>
                      </div>

                      {/* Price & Action Buttons */}
                      <div>
                        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                          <span style={{ fontSize: '1.18rem', fontWeight: 800, color: '#B85C38' }}>
                            ₹{price.toLocaleString('en-IN')}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: '#64748B' }}>
                            Direct Artisan Price
                          </span>
                        </div>

                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <Link
                            to={`/products/${product.id}`}
                            style={{
                              flex: 1,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px',
                              backgroundColor: '#B85C38',
                              color: '#FFFFFF',
                              textDecoration: 'none',
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              padding: '0.5rem',
                              borderRadius: '8px',
                              transition: 'background-color 0.15s ease',
                            }}
                          >
                            <span>{t('viewDetails')}</span>
                            <ArrowRight size={13} />
                          </Link>

                          <button
                            type="button"
                            onClick={() => {
                              addToCart(product, 1);
                              openCart();
                            }}
                            style={{
                              padding: '0.5rem 0.65rem',
                              borderRadius: '8px',
                              backgroundColor: '#FEF3C7',
                              border: '1px solid #FDE68A',
                              color: '#B85C38',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.15s ease',
                            }}
                            title={t('addToCart') || 'Add to Cart'}
                          >
                            <ShoppingBag size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '2.5rem 1rem', backgroundColor: '#F8FAFC', borderRadius: '12px', border: '1px dashed #CBD5E1' }}>
              <Package size={36} color="#94A3B8" style={{ margin: '0 auto 0.5rem' }} />
              <h4 style={{ color: '#1B2A4A', fontSize: '0.95rem', fontWeight: 700, margin: '0 0 0.25rem 0' }}>{t('noProductsAvailable')}</h4>
              <p style={{ color: '#64748B', fontSize: '0.85rem', margin: 0 }}>{t('noProductsAvailableDesc')}</p>
            </div>
          )}
        </div>

        {/* 5. Recommended Products (Milestone 13 Matching API with Match Score Badge) */}
        {topRecs.length > 0 && (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              border: '1px solid #EADBCE',
              padding: '1.75rem',
              boxShadow: '0 4px 14px rgba(27, 42, 74, 0.04)',
              marginBottom: '2rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.25rem',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.2rem' }}>
                  <Sparkles size={18} color="#B85C38" />
                  <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B2A4A', margin: 0 }}>
                    {t('topMatchesForYou')}
                  </h2>
                </div>
                <p style={{ fontSize: '0.82rem', color: '#64748B', margin: 0 }}>
                  {t('topMatchesSubtitle')}
                </p>
              </div>

              <Link
                to="/buyer/recommendations"
                style={{
                  color: '#B85C38',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.45rem 0.85rem',
                  borderRadius: '8px',
                  backgroundColor: '#FAF7F2',
                  border: '1px solid #EADBCE',
                }}
              >
                <span>{t('viewAllRecommendations')}</span>
                <ArrowRight size={14} />
              </Link>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '1.25rem',
              }}
            >
              {topRecs.map((item) => (
                <RecommendedProductCard key={item.product.id} item={item} />
              ))}
            </div>
          </div>
        )}

        {/* 6. Recently Viewed Crafts Section */}
        {recentlyViewed.length > 0 && (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              border: '1px solid #EADBCE',
              padding: '1.75rem',
              boxShadow: '0 4px 14px rgba(27, 42, 74, 0.04)',
              marginBottom: '2rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B2A4A', margin: '0 0 0.25rem 0' }}>
                  {t('recentlyViewedTitle') || 'Recently Viewed Crafts'}
                </h2>
                <p style={{ fontSize: '0.82rem', color: '#64748B', margin: 0 }}>
                  {t('recentlyViewedSub') || 'Pick up where you left off exploring handmade heritage creations'}
                </p>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                gap: '1rem',
              }}
            >
              {recentlyViewed.map((item) => (
                <Link
                  key={item.id}
                  to={`/products/${item.id}`}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    padding: '0.75rem',
                    borderRadius: '12px',
                    border: '1px solid #EADBCE',
                    backgroundColor: '#FAF7F2',
                    textDecoration: 'none',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#B85C38';
                    e.currentTarget.style.backgroundColor = '#FFFFFF';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#EADBCE';
                    e.currentTarget.style.backgroundColor = '#FAF7F2';
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: '130px',
                      borderRadius: '8px',
                      backgroundColor: '#FFFFFF',
                      overflow: 'hidden',
                      marginBottom: '0.65rem',
                    }}
                  >
                    {item.image_url ? (
                      <img
                        src={getProductImageUrl(item.image_url)}
                        alt={item.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          height: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#94A3B8',
                        }}
                      >
                        <Package size={26} />
                      </div>
                    )}
                  </div>
                  <h4
                    style={{
                      fontSize: '0.88rem',
                      fontWeight: 700,
                      color: '#1B2A4A',
                      margin: '0 0 3px 0',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.title}
                  </h4>
                  <span style={{ fontSize: '0.75rem', color: '#64748B', marginBottom: '4px' }}>
                    {item.artisan_name || 'Master Artisan'}
                  </span>
                  <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#B85C38' }}>
                    ₹{Number(item.price || item.base_price || 0).toLocaleString('en-IN')}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* 7. Artisan Stories & Living Heritage Section */}
        {artisanStories.length > 0 && (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              border: '1px solid #EADBCE',
              padding: '1.75rem',
              boxShadow: '0 4px 14px rgba(27, 42, 74, 0.04)',
              marginBottom: '2rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B2A4A', margin: '0 0 0.25rem 0' }}>
                  {t('artisanStoriesTitle') || 'Master Artisan Stories'}
                </h2>
                <p style={{ fontSize: '0.82rem', color: '#64748B', margin: 0 }}>
                  {t('artisanStoriesSub') || 'Meet the craftspeople preserving centuries-old living heritage'}
                </p>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                gap: '1.25rem',
              }}
            >
              {artisanStories.map((story) => {
                const artisan = story.artisan || story;
                const artisanName = artisan.full_name || 'Traditional Artisan';
                const craftType = artisan.craft_type || story.matched_craft || 'Heritage Craft';
                const region = [artisan.district, artisan.state].filter(Boolean).join(', ') || 'India';

                return (
                  <div
                    key={artisan.id || Math.random()}
                    style={{
                      borderRadius: '14px',
                      border: '1px solid #EADBCE',
                      backgroundColor: '#FAF7F2',
                      padding: '1.25rem',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.borderColor = '#B85C38';
                      e.currentTarget.style.backgroundColor = '#FFFFFF';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.borderColor = '#EADBCE';
                      e.currentTarget.style.backgroundColor = '#FAF7F2';
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.85rem' }}>
                        <div
                          style={{
                            width: '46px',
                            height: '46px',
                            borderRadius: '50%',
                            backgroundColor: '#FEF3C7',
                            color: '#B85C38',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 800,
                            fontSize: '1.1rem',
                            flexShrink: 0,
                            border: '1px solid #FDE68A',
                          }}
                        >
                          {artisanName.charAt(0)}
                        </div>
                        <div>
                          <h4 style={{ fontSize: '0.98rem', fontWeight: 800, color: '#1B2A4A', margin: '0 0 2px 0' }}>
                            {artisanName}
                          </h4>
                          <span style={{ fontSize: '0.78rem', color: '#B85C38', fontWeight: 700 }}>
                            {craftType}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.75rem', color: '#64748B', marginBottom: '0.75rem' }}>
                        <MapPin size={13} color="#64748B" />
                        <span>{region}</span>
                      </div>

                      <p style={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.5, margin: '0 0 1rem 0' }}>
                        {artisan.bio ||
                          `Master artisan practicing authentic traditional ${craftType}. Dedicated to ancestral hand-crafting techniques passed down across generations.`}
                      </p>
                    </div>

                    <Link
                      to={`/artisans/${artisan.id || artisan.user_id}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '0.45rem',
                        padding: '0.55rem',
                        borderRadius: '8px',
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #EADBCE',
                        color: '#B85C38',
                        textDecoration: 'none',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                      }}
                    >
                      <Store size={14} />
                      <span>{t('viewArtisanStorefront') || 'Visit Storefront'}</span>
                      <ArrowRight size={13} />
                    </Link>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 8. Recent Orders & My Enquiries Activity Sections */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
            gap: '1.5rem',
            marginBottom: '2rem',
          }}
        >
          {/* Recent Orders Card */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              border: '1px solid #EADBCE',
              padding: '1.75rem',
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '1.25rem',
                  borderBottom: '1px solid #F1EDE8',
                  paddingBottom: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ShoppingBag size={18} color="#B85C38" />
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1B2A4A', margin: 0 }}>
                    {t('recentOrdersTitle')}
                  </h3>
                </div>
                <Link
                  to="/buyer/orders"
                  style={{
                    color: '#B85C38',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '2px',
                  }}
                >
                  <span>{t('allOrdersCount', { count: ordersCount })}</span>
                  <ChevronRight size={14} />
                </Link>
              </div>

              {recentOrders.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {recentOrders.map((order) => {
                    const product = order.product || {};
                    const orderDate = order.created_at ? new Date(order.created_at) : null;
                    const formattedDate = orderDate
                      ? orderDate.toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : '';

                    return (
                      <div
                        key={order.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.85rem',
                          padding: '0.85rem 1rem',
                          backgroundColor: '#FAF7F2',
                          borderRadius: '12px',
                          border: '1px solid #F0EAE1',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: '46px',
                              height: '46px',
                              borderRadius: '8px',
                              backgroundColor: '#FFFFFF',
                              border: '1px solid #EADBCE',
                              overflow: 'hidden',
                              flexShrink: 0,
                            }}
                          >
                            {product.image_url ? (
                              <img
                                src={getProductImageUrl(product.image_url)}
                                alt={product.title}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            ) : (
                              <div
                                style={{
                                  width: '100%',
                                  height: '100%',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#CBD5E1',
                                }}
                              >
                                <Package size={20} />
                              </div>
                            )}
                          </div>
                          <div style={{ overflow: 'hidden' }}>
                            <h4
                              style={{
                                fontSize: '0.88rem',
                                fontWeight: 700,
                                color: '#1B2A4A',
                                margin: 0,
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {product.title || 'Handcrafted Item'}
                            </h4>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.72rem', color: '#64748B', marginTop: '2px' }}>
                              <span>#{order.id.slice(0, 8)}</span>
                              <span>•</span>
                              <span>{formattedDate}</span>
                            </div>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#1B2A4A', display: 'block' }}>
                            ₹{Number(order.total_amount || 0).toLocaleString('en-IN')}
                          </span>
                          <div style={{ marginTop: '2px' }}>
                            <OrderStatusBadge status={order.status} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '50%',
                      backgroundColor: '#FEF3C7',
                      color: '#B85C38',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 0.75rem',
                    }}
                  >
                    <ShoppingBag size={22} />
                  </div>
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1B2A4A', margin: '0 0 0.25rem 0' }}>
                    {t('noOrdersTitle')}
                  </h4>
                  <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '0 0 1rem 0' }}>
                    {t('noOrdersDesc')}
                  </p>
                  <Link
                    to="/marketplace"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      backgroundColor: '#B85C38',
                      color: '#FFFFFF',
                      textDecoration: 'none',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      padding: '0.45rem 1rem',
                      borderRadius: '8px',
                    }}
                  >
                    <span>{t('browseMarketplaceBtn')}</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              )}
            </div>

            <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #F1EDE8', textAlign: 'right' }}>
              <Link
                to="/buyer/orders"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: '#B85C38',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                <span>{t('manageAllOrders')}</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          {/* Recent Inquiries Card */}
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              border: '1px solid #EADBCE',
              padding: '1.75rem',
              boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '1.25rem',
                  borderBottom: '1px solid #F1EDE8',
                  paddingBottom: '0.75rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <MessageSquare size={18} color="#3730A3" />
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1B2A4A', margin: 0 }}>
                    {t('artisanConversationsTitle')}
                  </h3>
                </div>
                <Link
                  to="/buyer/enquiries"
                  style={{
                    color: '#3730A3',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '2px',
                  }}
                >
                  <span>{t('allInquiriesCount', { count: enquiriesCount })}</span>
                  <ChevronRight size={14} />
                </Link>
              </div>

              {recentEnquiries.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                  {recentEnquiries.map((enq) => {
                    return (
                      <Link
                        key={enq.id}
                        to={`/buyer/enquiries?enquiry_id=${enq.id}`}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.85rem',
                          padding: '0.85rem 1rem',
                          backgroundColor: '#FAF7F2',
                          borderRadius: '12px',
                          border: '1px solid #F0EAE1',
                          textDecoration: 'none',
                          transition: 'border-color 0.15s ease',
                        }}
                      >
                        <div style={{ overflow: 'hidden' }}>
                          <h4
                            style={{
                              fontSize: '0.88rem',
                              fontWeight: 700,
                              color: '#1B2A4A',
                              margin: 0,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {enq.artisan_name ? `${t('roleArtisan').split(' ')[0]} ${enq.artisan_name}` : t('roleArtisan')}
                          </h4>
                          <p
                            style={{
                              fontSize: '0.75rem',
                              color: '#64748B',
                              margin: '2px 0 0 0',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {enq.product_title ? `${t('aboutUs') || 'About'}: ${enq.product_title}` : t('customCraftDiscussion')}
                          </p>
                        </div>

                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <EnquiryStatusBadge status={enq.status} />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '2rem 1rem' }}>
                  <div
                    style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '50%',
                      backgroundColor: '#E0E7FF',
                      color: '#3730A3',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 0.75rem',
                    }}
                  >
                    <MessageSquare size={22} />
                  </div>
                  <h4 style={{ fontSize: '0.95rem', fontWeight: 700, color: '#1B2A4A', margin: '0 0 0.25rem 0' }}>
                    {t('noActiveInquiries')}
                  </h4>
                  <p style={{ fontSize: '0.8rem', color: '#64748B', margin: '0 0 1rem 0' }}>
                    {t('noInquiriesDesc')}
                  </p>
                </div>
              )}
            </div>

            <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid #F1EDE8', textAlign: 'right' }}>
              <Link
                to="/buyer/enquiries"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: '#3730A3',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                <span>{t('openInquiryInbox')}</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </BuyerLayout>
  );
}
