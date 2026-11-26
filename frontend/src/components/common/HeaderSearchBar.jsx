import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { getMarketplaceProducts, getProductImageUrl } from '../../services/api';
import { Search, X, Loader2, ArrowRight, Tag, User, Package } from 'lucide-react';

export default function HeaderSearchBar() {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchTerm, setSearchTerm] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const containerRef = useRef(null);
  const debounceTimerRef = useRef(null);

  // Sync with URL query parameter when on /marketplace
  useEffect(() => {
    if (location.pathname === '/marketplace') {
      const params = new URLSearchParams(location.search);
      const q = params.get('q') || '';
      setSearchTerm(q);
    }
  }, [location.pathname, location.search]);

  // Handle outside click to dismiss dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Debounced API search suggestions
  const fetchSuggestions = (query) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    const trimmed = query.trim();
    if (!trimmed) {
      setSuggestions([]);
      setLoading(false);
      setShowDropdown(false);
      setHasSearched(false);
      return;
    }

    setLoading(true);
    setShowDropdown(true);

    debounceTimerRef.current = setTimeout(async () => {
      try {
        const res = await getMarketplaceProducts({
          q: trimmed,
          per_page: 5,
        });

        if (res.status === 'success') {
          const items = res.products || res.data || [];
          setSuggestions(items);
        } else {
          setSuggestions([]);
        }
      } catch (err) {
        console.error('Failed to fetch search suggestions:', err);
        setSuggestions([]);
      } finally {
        setLoading(false);
        setHasSearched(true);
      }
    }, 300);
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    setSearchTerm(value);
    fetchSuggestions(value);
  };

  const handleClear = () => {
    setSearchTerm('');
    setSuggestions([]);
    setShowDropdown(false);
    setHasSearched(false);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    // If currently on marketplace page with a query, clear it
    if (location.pathname === '/marketplace') {
      const params = new URLSearchParams(location.search);
      if (params.has('q')) {
        params.delete('q');
        params.delete('page');
        const nextSearch = params.toString();
        navigate(`/marketplace${nextSearch ? `?${nextSearch}` : ''}`);
      }
    }
  };

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    const trimmed = searchTerm.trim();
    setShowDropdown(false);

    if (location.pathname === '/marketplace') {
      const params = new URLSearchParams(location.search);
      if (trimmed) {
        params.set('q', trimmed);
      } else {
        params.delete('q');
      }
      params.delete('page'); // Reset pagination to first page
      const nextSearch = params.toString();
      navigate(`/marketplace${nextSearch ? `?${nextSearch}` : ''}`);
    } else {
      if (trimmed) {
        navigate(`/marketplace?q=${encodeURIComponent(trimmed)}`);
      } else {
        navigate('/marketplace');
      }
    }
  };

  const handleSelectProduct = (productId) => {
    setShowDropdown(false);
    navigate(`/products/${productId}`);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleSubmit(e);
    } else if (e.key === 'Escape') {
      setShowDropdown(false);
    }
  };

  const localizedPlaceholder =
    language === 'te'
      ? 'చేతితో చేసిన వస్తువులు, కళలు లేదా కళాకారులను శోధించండి...'
      : language === 'hi'
      ? 'हस्तनिर्मित उत्पाद, शिल्प या कारीगर खोजें...'
      : 'Search handmade products, crafts, or artisans...';

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        flex: 1,
        maxWidth: '520px',
        margin: '0 0.75rem',
      }}
      className="kalasetu-header-search"
    >
      <form
        onSubmit={handleSubmit}
        style={{
          display: 'flex',
          alignItems: 'center',
          backgroundColor: '#FAF7F2',
          border: '1.5px solid #EADBCE',
          borderRadius: '9999px',
          padding: '0.2rem 0.35rem 0.2rem 0.85rem',
          transition: 'all 0.2s ease',
          boxShadow: showDropdown ? '0 4px 14px rgba(184, 92, 56, 0.12)' : 'none',
          borderColor: showDropdown ? '#B85C38' : '#EADBCE',
        }}
      >
        <Search size={17} color="#B85C38" style={{ flexShrink: 0, marginRight: '0.5rem' }} />

        <input
          type="text"
          value={searchTerm}
          onChange={handleInputChange}
          onFocus={() => {
            if (searchTerm.trim()) {
              setShowDropdown(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={localizedPlaceholder}
          style={{
            flex: 1,
            border: 'none',
            outline: 'none',
            backgroundColor: 'transparent',
            fontSize: '0.88rem',
            color: '#1B2A4A',
            minWidth: 0,
            padding: '0.35rem 0',
          }}
          aria-label="Search products, crafts, or artisans"
        />

        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', padding: '0 0.35rem' }}>
            <Loader2 size={16} color="#B85C38" className="animate-spin" />
          </div>
        )}

        {searchTerm && !loading && (
          <button
            type="button"
            onClick={handleClear}
            style={{
              background: 'none',
              border: 'none',
              color: '#94A3B8',
              cursor: 'pointer',
              padding: '0.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: '50%',
            }}
            title={t('clear') || 'Clear'}
            aria-label="Clear search input"
          >
            <X size={15} />
          </button>
        )}

        <button
          type="submit"
          style={{
            backgroundColor: '#B85C38',
            color: '#FFFFFF',
            border: 'none',
            borderRadius: '9999px',
            padding: '0.42rem 0.95rem',
            marginLeft: '0.35rem',
            fontSize: '0.82rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.3rem',
            transition: 'background-color 0.15s ease',
            whiteSpace: 'nowrap',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#9F4B2B';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#B85C38';
          }}
        >
          <span>{t('search') || 'Search'}</span>
        </button>
      </form>

      {/* Dynamic Suggestions Dropdown */}
      {showDropdown && searchTerm.trim() && (
        <div
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            backgroundColor: '#FFFFFF',
            borderRadius: '16px',
            boxShadow: '0 10px 30px rgba(27, 42, 74, 0.15)',
            border: '1px solid #EADBCE',
            zIndex: 90,
            overflow: 'hidden',
            maxHeight: '380px',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {loading ? (
            <div style={{ padding: '1.25rem', textAlign: 'center', color: '#64748B', fontSize: '0.85rem' }}>
              <Loader2 size={18} color="#B85C38" className="animate-spin" style={{ margin: '0 auto 0.35rem' }} />
              <span>{t('searching') || 'Searching crafts and artisans...'}</span>
            </div>
          ) : suggestions.length > 0 ? (
            <div style={{ overflowY: 'auto', flex: 1 }}>
              <div
                style={{
                  padding: '0.55rem 0.95rem',
                  backgroundColor: '#FAF7F2',
                  borderBottom: '1px solid #F1EDE8',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: '#64748B',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>{t('matchingProducts') || 'Matching Handcrafted Treasures'}</span>
                <span>{suggestions.length} {t('results') || 'found'}</span>
              </div>

              {suggestions.map((item) => {
                const artisanName = item.artisan?.full_name || 'Master Artisan';
                const categoryName = item.category?.name || item.craft_type || 'Craft';
                const price = item.base_price || item.confirmed_price || item.price || 0;

                return (
                  <div
                    key={item.id}
                    onClick={() => handleSelectProduct(item.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.65rem 0.95rem',
                      borderBottom: '1px solid #F8F5F0',
                      cursor: 'pointer',
                      transition: 'background-color 0.12s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#FAF7F2';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <div
                      style={{
                        width: '42px',
                        height: '42px',
                        borderRadius: '8px',
                        backgroundColor: '#F1EDE8',
                        overflow: 'hidden',
                        flexShrink: 0,
                        border: '1px solid #EADBCE',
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
                          <Package size={18} />
                        </div>
                      )}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          color: '#1B2A4A',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.title}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '2px', fontSize: '0.72rem', color: '#64748B' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                          <User size={11} color="#B85C38" />
                          <span>{artisanName}</span>
                        </span>
                        <span>•</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                          <Tag size={11} />
                          <span>{categoryName}</span>
                        </span>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#B85C38' }}>
                        ₹{Number(price).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })}

              <div
                onClick={handleSubmit}
                style={{
                  padding: '0.65rem 0.95rem',
                  backgroundColor: '#FAF7F2',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  borderTop: '1px solid #EADBCE',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#F5EFE6';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#FAF7F2';
                }}
              >
                <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#B85C38' }}>
                  {t('viewAllMatching') || 'View all matching results'} "{searchTerm.trim()}"
                </span>
                <ArrowRight size={14} color="#B85C38" />
              </div>
            </div>
          ) : hasSearched ? (
            <div style={{ padding: '1.5rem 1rem', textAlign: 'center' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  backgroundColor: '#FEF3C7',
                  color: '#B85C38',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 0.65rem',
                }}
              >
                <Search size={18} />
              </div>
              <h5 style={{ fontSize: '0.9rem', fontWeight: 800, color: '#1B2A4A', margin: '0 0 0.25rem 0' }}>
                {t('noProductsFound') || 'No handcrafted treasures found'}
              </h5>
              <p style={{ fontSize: '0.78rem', color: '#64748B', margin: '0 0 0.85rem 0', lineHeight: 1.4 }}>
                {t('noProductsFoundSub') || 'Try searching by craft type (e.g. Ikat, Pottery, Brass), artisan name, or category.'}
              </p>
              <button
                type="button"
                onClick={handleSubmit}
                style={{
                  backgroundColor: '#FAF7F2',
                  border: '1px solid #EADBCE',
                  borderRadius: '6px',
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  color: '#B85C38',
                  cursor: 'pointer',
                }}
              >
                {t('browseEntireMarketplace') || 'Browse all crafts in Marketplace'}
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
