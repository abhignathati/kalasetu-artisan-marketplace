import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import ArtisanLayout from '../../components/artisan/ArtisanLayout';
import { useLanguage } from '../../context/LanguageContext';
import { getArtisanOrders, getProductImageUrl, updateOrderStatus } from '../../services/api';
import OrderStatusBadge from '../../components/order/OrderStatusBadge';
import OrderDetailsModal from '../../components/order/OrderDetailsModal';
import {
  ShoppingBag,
  Package,
  Calendar,
  MapPin,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  SlidersHorizontal,
  User,
  Phone,
  CheckCircle2,
  XCircle,
  Truck,
  Hammer,
  Eye,
  Loader2,
  AlertCircle,
} from 'lucide-react';

export default function ArtisanOrdersPage() {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, per_page: 10, total_pages: 1 });
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [error, setError] = useState(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'newest');
  const [page, setPage] = useState(parseInt(searchParams.get('page') || '1', 10));

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getArtisanOrders({
        status: statusFilter || undefined,
        sort: sortBy,
        page,
        per_page: 10,
      });

      if (res.status === 'success') {
        const list = res.orders || [];
        setOrders(list);
        setPagination(res.pagination || { total: list.length, page: 1, per_page: 10, total_pages: 1 });
      } else {
        setError(res.message || 'Failed to fetch incoming orders.');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load artisan orders.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, sortBy, page]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleStatusFilterChange = (status) => {
    setStatusFilter(status);
    setPage(1);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (status) next.set('status', status);
      else next.delete('status');
      next.set('page', '1');
      return next;
    });
  };

  const handleSortChange = (e) => {
    const val = e.target.value;
    setSortBy(val);
    setPage(1);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('sort', val);
      next.set('page', '1');
      return next;
    });
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > pagination.total_pages) return;
    setPage(newPage);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('page', String(newPage));
      return next;
    });
  };

  const handleQuickStatus = async (orderId, targetStatus) => {
    setActionLoadingId(orderId);
    try {
      const res = await updateOrderStatus(orderId, targetStatus);
      if (res.status === 'success') {
        const updatedOrder = res.order || { id: orderId, status: targetStatus };
        setOrders((prev) =>
          prev.map((o) => (o.id === orderId ? { ...o, ...updatedOrder } : o))
        );
      } else {
        alert(res.message || 'Failed to update order status');
      }
    } catch (err) {
      const errMsg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to update order status';
      alert(errMsg);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleOpenDetails = (order) => {
    setSelectedOrder(order);
    setIsModalOpen(true);
  };

  const handleOrderUpdated = (updatedOrder) => {
    setSelectedOrder(updatedOrder);
    setOrders((prev) =>
      prev.map((o) => (o.id === updatedOrder.id ? { ...o, ...updatedOrder } : o))
    );
  };

  const STATUS_TABS = [
    { key: '', label: t('filterAllStatuses') || 'All Statuses' },
    { key: 'placed', label: t('orderStatus_placed') || 'Placed' },
    { key: 'confirmed', label: t('orderStatus_confirmed') || 'Confirmed' },
    { key: 'processing', label: t('orderStatus_processing') || 'In Production' },
    { key: 'ready_to_ship', label: t('orderStatus_ready_to_ship') || 'Ready to Ship' },
    { key: 'shipped', label: t('orderStatus_shipped') || 'Shipped' },
    { key: 'delivered', label: t('orderStatus_delivered') || 'Delivered' },
    { key: 'cancelled', label: t('orderStatus_cancelled') || 'Cancelled' },
  ];

  return (
    <ArtisanLayout activeTab="orders">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', maxWidth: '1200px', margin: '0 auto' }}>
        {/* Header Banner */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
            <h1 style={{ fontSize: '1.75rem', color: '#1E293B', margin: '0 0 0.25rem 0', fontWeight: 800 }}>
              {t('artisanOrdersTitle') || 'Customer Orders & Fulfillment'}
            </h1>
            <p style={{ color: '#64748B', fontSize: '0.88rem', margin: 0 }}>
              {t('artisanOrdersSub') || 'Manage incoming purchase orders, update shipping progress, and track deliveries.'}
            </p>
          </div>

          <button
            type="button"
            onClick={fetchOrders}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              padding: '0.55rem 1rem',
              backgroundColor: '#FFFFFF',
              border: '1px solid #CBD5E1',
              borderRadius: '8px',
              color: '#334155',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
              boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            }}
            title="Refresh Orders"
          >
            <RefreshCw size={15} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Filter and Status Toolbar */}
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: '14px',
            border: '1px solid #E2E8F0',
            padding: '1rem 1.25rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            boxShadow: '0 2px 4px rgba(0, 0, 0, 0.02)',
          }}
        >
          {/* Status Pills */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleStatusFilterChange(tab.key)}
                  style={{
                    padding: '0.4rem 0.85rem',
                    borderRadius: '8px',
                    border: 'none',
                    fontSize: '0.82rem',
                    fontWeight: active ? 700 : 500,
                    backgroundColor: active ? '#B45309' : '#F1F5F9',
                    color: active ? '#FFFFFF' : '#475569',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    boxShadow: active ? '0 2px 6px rgba(180, 83, 9, 0.25)' : 'none',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Sort Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <SlidersHorizontal size={15} color="#94A3B8" />
            <select
              value={sortBy}
              onChange={handleSortChange}
              style={{
                fontSize: '0.82rem',
                fontWeight: 600,
                color: '#334155',
                border: '1px solid #CBD5E1',
                borderRadius: '8px',
                padding: '0.45rem 0.85rem',
                backgroundColor: '#FFFFFF',
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="newest">{t('sortByNewest') || 'Newest First'}</option>
              <option value="oldest">{t('sortByOldest') || 'Oldest First'}</option>
            </select>
          </div>
        </div>

        {/* Content Section: Loading, Error, Empty or List */}
        {loading && orders.length === 0 ? (
          <div style={{ padding: '3.5rem 1rem', textAlign: 'center', backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0' }}>
            <Loader2 size={32} style={{ animation: 'spin 1s linear infinite', color: '#B45309', margin: '0 auto 0.75rem' }} />
            <p style={{ color: '#64748B', fontSize: '0.9rem', margin: 0 }}>Loading incoming customer orders...</p>
          </div>
        ) : error ? (
          <div style={{ padding: '1.5rem', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', borderRadius: '12px', color: '#991B1B', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
        ) : orders.length === 0 ? (
          <div style={{ padding: '3.5rem 1.5rem', textAlign: 'center', backgroundColor: '#FFFFFF', borderRadius: '16px', border: '1px solid #E2E8F0' }}>
            <div style={{ width: '60px', height: '60px', borderRadius: '50%', backgroundColor: '#FEF3C7', color: '#B45309', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
              <ShoppingBag size={28} />
            </div>
            <h3 style={{ fontSize: '1.15rem', color: '#1E293B', margin: '0 0 0.4rem 0', fontWeight: 700 }}>
              {t('noOrdersFound') || 'No Orders Found'}
            </h3>
            <p style={{ color: '#64748B', fontSize: '0.88rem', maxWidth: '420px', margin: '0 auto' }}>
              {t('noArtisanOrdersDesc') || 'When patrons and buyers purchase your handmade crafts from the marketplace, their orders will appear here for fulfillment.'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {orders.map((order) => {
              const product = order.product || {};
              const buyer = order.buyer || {};
              const address = order.shipping_address || {};
              const orderDate = order.created_at ? new Date(order.created_at) : null;
              const formattedDate = orderDate
                ? orderDate.toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '';
              const isActionBusy = actionLoadingId === order.id;

              return (
                <div
                  key={order.id}
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '16px',
                    border: '1px solid #E2E8F0',
                    padding: '1.25rem 1.5rem',
                    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.03)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '1.25rem',
                    transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#C85A32';
                    e.currentTarget.style.boxShadow = '0 6px 16px rgba(200, 90, 50, 0.08)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = '#E2E8F0';
                    e.currentTarget.style.boxShadow = '0 2px 6px rgba(0, 0, 0, 0.03)';
                  }}
                >
                  {/* Left Side: Product Thumbnail & Order Info */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flex: 1, minWidth: '300px' }}>
                    {/* Fixed Size Thumbnail Container */}
                    <div
                      style={{
                        width: '88px',
                        height: '88px',
                        borderRadius: '12px',
                        backgroundColor: '#F8FAFC',
                        border: '1px solid #E2E8F0',
                        overflow: 'hidden',
                        flexShrink: 0,
                        position: 'relative',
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
                          }}
                          onError={(e) => {
                            e.target.style.display = 'none';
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
                          <Package size={32} />
                        </div>
                      )}
                    </div>

                    {/* Order Details Column */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                        <span style={{ fontFamily: 'monospace', fontSize: '0.78rem', color: '#64748B', fontWeight: 600 }}>
                          #{order.id.slice(0, 8)}
                        </span>
                        <OrderStatusBadge status={order.status} />
                        {formattedDate && (
                          <span style={{ fontSize: '0.75rem', color: '#94A3B8', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Calendar size={12} /> {formattedDate}
                          </span>
                        )}
                      </div>

                      <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#1E293B', lineHeight: 1.3 }}>
                        {product.title || 'Handcrafted Artisan Craft'}
                      </h3>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.82rem', color: '#64748B', flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: '#475569' }}>
                          <User size={13} color="#94A3B8" /> Buyer: <strong>{buyer.full_name || 'Customer'}</strong>
                        </span>
                        {address.city && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            <MapPin size={13} color="#94A3B8" /> {address.city}, {address.state}
                          </span>
                        )}
                        <span style={{ color: '#92400E', fontWeight: 600 }}>
                          Qty: {order.quantity} item(s)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Side: Total Amount & Action Buttons */}
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-end',
                      gap: '0.75rem',
                      minWidth: '220px',
                    }}
                  >
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontSize: '0.72rem', color: '#94A3B8', textTransform: 'uppercase', display: 'block', fontWeight: 600 }}>
                        {t('totalAmountLabel') || 'Total Amount'}
                      </span>
                      <strong style={{ fontSize: '1.25rem', color: '#B45309', fontWeight: 800 }}>
                        ₹{Number(order.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </strong>
                    </div>

                    {/* Quick Lifecycle Action Buttons */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {order.status === 'placed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleQuickStatus(order.id, 'confirmed')}
                            disabled={isActionBusy}
                            style={{
                              padding: '0.45rem 0.9rem',
                              backgroundColor: '#15803D',
                              color: '#FFFFFF',
                              borderRadius: '8px',
                              border: 'none',
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              cursor: isActionBusy ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              boxShadow: '0 2px 4px rgba(21, 128, 61, 0.2)',
                            }}
                            title="Accept and confirm this order"
                          >
                            <CheckCircle2 size={14} />
                            <span>Accept</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleQuickStatus(order.id, 'rejected')}
                            disabled={isActionBusy}
                            style={{
                              padding: '0.45rem 0.9rem',
                              backgroundColor: '#FEE2E2',
                              color: '#DC2626',
                              borderRadius: '8px',
                              border: '1px solid #FECACA',
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              cursor: isActionBusy ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                            }}
                            title="Decline order and release stock"
                          >
                            <XCircle size={14} />
                            <span>Decline</span>
                          </button>
                        </>
                      )}

                      {order.status === 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatus(order.id, 'processing')}
                          disabled={isActionBusy}
                          style={{
                            padding: '0.45rem 0.9rem',
                            backgroundColor: '#4338CA',
                            color: '#FFFFFF',
                            borderRadius: '8px',
                            border: 'none',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            cursor: isActionBusy ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            boxShadow: '0 2px 4px rgba(67, 56, 202, 0.2)',
                          }}
                          title="Begin handcrafting production"
                        >
                          <Hammer size={14} />
                          <span>Start Crafting</span>
                        </button>
                      )}

                      {order.status === 'processing' && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatus(order.id, 'ready_to_ship')}
                          disabled={isActionBusy}
                          style={{
                            padding: '0.45rem 0.9rem',
                            backgroundColor: '#7E22CE',
                            color: '#FFFFFF',
                            borderRadius: '8px',
                            border: 'none',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            cursor: isActionBusy ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            boxShadow: '0 2px 4px rgba(126, 34, 206, 0.2)',
                          }}
                          title="Item finished and packed, ready to ship"
                        >
                          <Package size={14} />
                          <span>Ready to Ship</span>
                        </button>
                      )}

                      {order.status === 'ready_to_ship' && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatus(order.id, 'shipped')}
                          disabled={isActionBusy}
                          style={{
                            padding: '0.45rem 0.9rem',
                            backgroundColor: '#0284C7',
                            color: '#FFFFFF',
                            borderRadius: '8px',
                            border: 'none',
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            cursor: isActionBusy ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            boxShadow: '0 2px 4px rgba(2, 132, 199, 0.2)',
                          }}
                          title="Dispatch courier package and mark as shipped"
                        >
                          <Truck size={14} />
                          <span>Dispatch & Ship</span>
                        </button>
                      )}

                      {/* View Details Button */}
                      <button
                        type="button"
                        onClick={() => handleOpenDetails(order)}
                        style={{
                          padding: '0.45rem 0.85rem',
                          backgroundColor: '#F8FAFC',
                          color: '#334155',
                          borderRadius: '8px',
                          border: '1px solid #CBD5E1',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          transition: 'background-color 0.15s ease',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#E2E8F0')}
                        onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                      >
                        <Eye size={14} />
                        <span>{t('viewOrderDetails') || 'View Details'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls */}
        {pagination.total_pages > 1 && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '1rem 0',
              borderTop: '1px solid #E2E8F0',
            }}
          >
            <span style={{ fontSize: '0.85rem', color: '#64748B' }}>
              Page {pagination.page} of {pagination.total_pages} ({pagination.total} total orders)
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={pagination.page <= 1}
                style={{
                  padding: '0.45rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: pagination.page <= 1 ? '#F1F5F9' : '#FFFFFF',
                  color: pagination.page <= 1 ? '#94A3B8' : '#334155',
                  cursor: pagination.page <= 1 ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                <ChevronLeft size={15} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={pagination.page >= pagination.total_pages}
                style={{
                  padding: '0.45rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid #CBD5E1',
                  backgroundColor: pagination.page >= pagination.total_pages ? '#F1F5F9' : '#FFFFFF',
                  color: pagination.page >= pagination.total_pages ? '#94A3B8' : '#334155',
                  cursor: pagination.page >= pagination.total_pages ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                }}
              >
                <span>Next</span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Details Modal Popup */}
      {selectedOrder && (
        <OrderDetailsModal
          order={selectedOrder}
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onOrderUpdated={handleOrderUpdated}
          isArtisanView={true}
        />
      )}
    </ArtisanLayout>
  );
}
