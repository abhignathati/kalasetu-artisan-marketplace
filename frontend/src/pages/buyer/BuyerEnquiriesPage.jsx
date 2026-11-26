import { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import BuyerLayout from '../../components/buyer/BuyerLayout';
import { getBuyerEnquiries, getEnquiryDetails, getProductImageUrl } from '../../services/api';
import EnquiryStatusBadge from '../../components/enquiry/EnquiryStatusBadge';
import EnquiryConversation from '../../components/enquiry/EnquiryConversation';
import {
  MessageSquare,
  Search,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  ShoppingBag,
  ArrowRight,
  RefreshCw,
  Clock,
  Package,
} from 'lucide-react';

export default function BuyerEnquiriesPage() {
  const { t, getLocalizedCategory } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [enquiries, setEnquiries] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, per_page: 10, total_pages: 1 });
  const [selectedEnquiry, setSelectedEnquiry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(parseInt(searchParams.get('page') || '1', 10));

  const urlEnquiryId = searchParams.get('enquiry_id');

  // Fetch enquiries list
  const fetchEnquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getBuyerEnquiries({
        status: statusFilter || undefined,
        sort: sortBy,
        page,
        per_page: 10,
      });

      if (res.status === 'success') {
        const list = res.enquiries || [];
        setEnquiries(list);
        setPagination(res.pagination || { total: list.length, page: 1, per_page: 10, total_pages: 1 });

        // If URL has enquiry_id, select it
        if (urlEnquiryId) {
          const match = list.find((e) => e.id === urlEnquiryId);
          if (match) {
            loadEnquiryDetail(match.id);
          } else {
            loadEnquiryDetail(urlEnquiryId);
          }
        } else if (list.length > 0 && !selectedEnquiry) {
          loadEnquiryDetail(list[0].id);
        }
      } else {
        setError(res.message || 'Failed to load enquiries');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Error loading enquiries');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, sortBy, page, urlEnquiryId]);

  useEffect(() => {
    fetchEnquiries();
  }, [fetchEnquiries]);

  // Load single enquiry details (with messages)
  const loadEnquiryDetail = async (id) => {
    setDetailLoading(true);
    try {
      const res = await getEnquiryDetails(id);
      if (res.status === 'success') {
        setSelectedEnquiry(res.enquiry);
        // Mark as read in list view
        setEnquiries((prev) =>
          prev.map((e) => (e.id === id ? { ...e, unread_messages_count: 0 } : e))
        );
      }
    } catch (err) {
      console.error('Failed to load enquiry detail:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSelectEnquiry = (enquiry) => {
    loadEnquiryDetail(enquiry.id);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('enquiry_id', enquiry.id);
      return next;
    });
  };

  const handleStatusChange = (updatedEnquiry) => {
    setSelectedEnquiry(updatedEnquiry);
    setEnquiries((prev) =>
      prev.map((e) => (e.id === updatedEnquiry.id ? { ...e, status: updatedEnquiry.status } : e))
    );
  };

  const handleNewMessage = (newMsg, newStatus) => {
    setSelectedEnquiry((prev) => {
      if (!prev) return prev;
      const updatedMsgs = [...(prev.messages || []), newMsg];
      return {
        ...prev,
        status: newStatus || prev.status,
        messages: updatedMsgs,
      };
    });

    setEnquiries((prev) =>
      prev.map((e) =>
        e.id === selectedEnquiry?.id
          ? {
              ...e,
              status: newStatus || e.status,
              latest_message: newMsg,
            }
          : e
      )
    );
  };

  return (
    <BuyerLayout activeTab="enquiries">
      <div style={{ width: '100%', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.9rem', fontWeight: 800, color: '#1e293b', margin: '0 0 0.4rem 0' }}>
          {t('buyerEnquiriesTitle')}
        </h1>
        <p style={{ color: '#64748b', fontSize: '0.95rem', margin: 0 }}>
          {t('buyerEnquiriesSub')}
        </p>
      </div>

      {/* Main Split Layout */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(320px, 400px) 1fr',
          gap: '1.5rem',
          alignItems: 'stretch',
        }}
      >
        {/* Left Column: Filter Bar & Enquiries List */}
        <div
          style={{
            height: 'calc(100vh - 200px)',
            minHeight: '520px',
            maxHeight: '750px',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Filter Bar */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: '1px solid #e2e8f0',
              padding: '0.85rem 1rem',
              marginBottom: '1rem',
              display: 'flex',
              gap: '0.5rem',
              justifyContent: 'space-between',
              alignItems: 'center',
              boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
              flexShrink: 0,
            }}
          >
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              style={selectStyle}
            >
              <option value="">{t('filterAllStatuses')}</option>
              <option value="pending">{t('enquiryStatus_pending')}</option>
              <option value="responded">{t('enquiryStatus_responded')}</option>
              <option value="in_discussion">{t('enquiryStatus_in_discussion')}</option>
              <option value="accepted">{t('enquiryStatus_accepted')}</option>
              <option value="rejected">{t('enquiryStatus_rejected')}</option>
              <option value="closed">{t('enquiryStatus_closed')}</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              style={selectStyle}
            >
              <option value="newest">{t('sortByNewest')}</option>
              <option value="oldest">{t('sortByOldest')}</option>
            </select>
          </div>

          {/* Enquiries List */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              paddingRight: '0.25rem',
            }}
          >
            {loading ? (
              <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#b45309' }}>
                <RefreshCw size={24} className="spin-animate" style={{ margin: '0 auto 0.5rem' }} />
                <p style={{ margin: 0, fontWeight: 600 }}>{t('loading')}</p>
              </div>
            ) : enquiries.length === 0 ? (
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '12px',
                border: '1px dashed #cbd5e1',
                padding: '2.5rem 1.5rem',
                textAlign: 'center',
              }}
            >
              <ShoppingBag size={36} color="#b45309" style={{ margin: '0 auto 0.75rem' }} />
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: '#1e293b', margin: '0 0 0.35rem 0' }}>
                {t('noEnquiriesFound')}
              </h3>
              <p style={{ fontSize: '0.82rem', color: '#64748b', margin: '0 0 1.25rem 0' }}>
                {t('noBuyerEnquiriesDesc')}
              </p>
              <Link
                to="/marketplace"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  backgroundColor: '#b45309',
                  color: '#ffffff',
                  padding: '0.55rem 1rem',
                  borderRadius: '6px',
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                <span>Browse Crafts</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {enquiries.map((enq) => {
                const isSelected = selectedEnquiry?.id === enq.id;
                const prodImg = enq.product?.image_url ? getProductImageUrl(enq.product.image_url) : null;
                const dateStr = enq.created_at
                  ? new Date(enq.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })
                  : '';

                return (
                  <div
                    key={enq.id}
                    onClick={() => handleSelectEnquiry(enq)}
                    style={{
                      backgroundColor: isSelected ? '#fffbeb' : '#ffffff',
                      border: isSelected ? '2px solid #fde68a' : '1px solid #e2e8f0',
                      borderRadius: '12px',
                      padding: '1rem',
                      cursor: 'pointer',
                      boxShadow: isSelected ? '0 4px 10px rgba(180, 83, 9, 0.08)' : '0 2px 4px rgba(0,0,0,0.02)',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {prodImg ? (
                          <img
                            src={prodImg}
                            alt=""
                            style={{ width: '36px', height: '36px', borderRadius: '6px', objectFit: 'cover' }}
                          />
                        ) : (
                          <div
                            style={{
                              width: '36px',
                              height: '36px',
                              borderRadius: '6px',
                              backgroundColor: '#fef3c7',
                              color: '#b45309',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Package size={16} />
                          </div>
                        )}
                        <div>
                          <strong style={{ display: 'block', fontSize: '0.88rem', color: '#1e293b', lineHeight: 1.3 }}>
                            {enq.product?.title || enq.subject || 'Craft Inquiry'}
                          </strong>
                          <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                            {enq.artisan?.full_name ? `Artisan: ${enq.artisan.full_name}` : ''}
                          </span>
                        </div>
                      </div>

                      <EnquiryStatusBadge status={enq.status} />
                    </div>

                    {/* Preview snippet */}
                    <p
                      style={{
                        fontSize: '0.82rem',
                        color: '#475569',
                        margin: '0.4rem 0',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {enq.latest_message ? enq.latest_message.message : enq.message}
                    </p>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.4rem', borderTop: '1px solid #f8fafc', fontSize: '0.72rem', color: '#94a3b8' }}>
                      <span>{dateStr}</span>
                      {enq.unread_messages_count > 0 && (
                        <span
                          style={{
                            backgroundColor: '#b45309',
                            color: '#ffffff',
                            padding: '0.1rem 0.5rem',
                            borderRadius: '10px',
                            fontWeight: 700,
                          }}
                        >
                          {t('unreadMessagesBadge', { count: enq.unread_messages_count })}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          </div>

          {/* Pagination */}
          {pagination.total_pages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1rem', flexShrink: 0 }}>
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                style={pageBtnStyle(page <= 1)}
              >
                <ChevronLeft size={14} />
              </button>
              <span style={{ fontSize: '0.82rem', color: '#64748b', alignSelf: 'center' }}>
                {page} / {pagination.total_pages}
              </span>
              <button
                type="button"
                disabled={page >= pagination.total_pages}
                onClick={() => setPage((p) => Math.min(pagination.total_pages, p + 1))}
                style={pageBtnStyle(page >= pagination.total_pages)}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Active Conversation */}
        <div
          style={{
            height: 'calc(100vh - 200px)',
            minHeight: '520px',
            maxHeight: '750px',
          }}
        >
          {detailLoading ? (
            <div style={{ textAlign: 'center', padding: '4rem 1rem', backgroundColor: '#ffffff', borderRadius: '16px', border: '1px solid #e2e8f0', color: '#b45309' }}>
              <RefreshCw size={24} className="spin-animate" style={{ margin: '0 auto 0.5rem' }} />
              <p style={{ margin: 0, fontWeight: 600 }}>{t('loading')}</p>
            </div>
          ) : selectedEnquiry ? (
            <EnquiryConversation
              enquiry={selectedEnquiry}
              onStatusChange={handleStatusChange}
              onNewMessage={handleNewMessage}
            />
          ) : (
            <div
              style={{
                backgroundColor: '#ffffff',
                borderRadius: '16px',
                border: '1px dashed #cbd5e1',
                padding: '4rem 2rem',
                textAlign: 'center',
                color: '#94a3b8',
              }}
            >
              <MessageSquare size={44} style={{ margin: '0 auto 0.75rem', opacity: 0.6 }} />
              <h3 style={{ fontSize: '1.1rem', color: '#64748b', fontWeight: 600, margin: '0 0 0.25rem 0' }}>
                Select an enquiry
              </h3>
              <p style={{ fontSize: '0.85rem', margin: 0 }}>
                Choose an enquiry from the list to view the full conversation history and communicate with the artisan.
              </p>
            </div>
          )}
        </div>
      </div>
      </div>
    </BuyerLayout>
  );
}

const selectStyle = {
  backgroundColor: '#f8fafc',
  border: '1px solid #cbd5e1',
  borderRadius: '6px',
  padding: '0.4rem 0.65rem',
  fontSize: '0.82rem',
  color: '#334155',
  outline: 'none',
};

const pageBtnStyle = (disabled) => ({
  backgroundColor: disabled ? '#f1f5f9' : '#ffffff',
  color: disabled ? '#94a3b8' : '#334155',
  border: '1px solid #cbd5e1',
  borderRadius: '6px',
  padding: '0.35rem 0.65rem',
  cursor: disabled ? 'not-allowed' : 'pointer',
});
