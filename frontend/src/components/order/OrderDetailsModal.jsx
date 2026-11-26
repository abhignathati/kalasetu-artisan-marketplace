import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { getProductImageUrl, updateOrderStatus, cancelOrder } from '../../services/api';
import OrderStatusBadge from './OrderStatusBadge';
import OrderTimeline from './OrderTimeline';
import {
  X,
  Package,
  MapPin,
  Calendar,
  CreditCard,
  User,
  Phone,
  FileText,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Truck,
  Hammer,
  Check,
} from 'lucide-react';

export default function OrderDetailsModal({
  order,
  isOpen,
  onClose,
  onOrderUpdated,
  isArtisanView = false,
}) {
  const { t, getLocalizedStatus } = useLanguage();
  const { user } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [notes, setNotes] = useState('');
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);

  if (!isOpen || !order) return null;

  const currentStatus = order.status || 'placed';
  const isTerminal = ['delivered', 'cancelled', 'rejected'].includes(currentStatus);
  const canBuyerCancel = !isArtisanView && ['placed', 'confirmed'].includes(currentStatus);
  const canBuyerConfirmDelivery = !isArtisanView && currentStatus === 'shipped';

  const handleStatusChange = async (targetStatus) => {
    setLoading(true);
    setError(null);
    try {
      let res;
      if (targetStatus === 'cancelled') {
        res = await cancelOrder(order.id, notes);
      } else {
        res = await updateOrderStatus(order.id, targetStatus, notes);
      }

      if (res.status === 'success' && res.order) {
        if (onOrderUpdated) {
          onOrderUpdated(res.order);
        }
        setShowCancelConfirm(false);
        setNotes('');
      } else {
        setError(res.message || 'Failed to update order status.');
      }
    } catch (err) {
      setError(err.response?.data?.message || err.response?.data?.error || err.message || 'Error updating order.');
    } finally {
      setLoading(false);
    }
  };

  const address = order.shipping_address || {};
  const product = order.product || {};
  const orderDt = order.created_at ? new Date(order.created_at) : null;
  const formattedDate = orderDt
    ? orderDt.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: '680px',
          maxHeight: '90vh',
          backgroundColor: '#FFFFFF',
          borderRadius: '20px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          border: '1px solid #E2E8F0',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'fadeIn 0.2s ease-out',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            backgroundColor: '#1E293B',
            color: '#FFFFFF',
            padding: '1rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#FBBF24', fontWeight: 800 }}>
                {t('orderDetailsTitle') || 'Order Details'}
              </span>
              <span style={{ color: '#94A3B8', fontSize: '0.8rem', fontFamily: 'monospace' }}>
                #{order.id.slice(0, 8)}
              </span>
            </div>
            {formattedDate && (
              <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.76rem', color: '#CBD5E1', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <Calendar size={13} color="#94A3B8" />
                {formattedDate}
              </p>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <OrderStatusBadge status={currentStatus} />
            <button
              onClick={onClose}
              aria-label="Close"
              style={{
                background: 'none',
                border: 'none',
                color: '#CBD5E1',
                cursor: 'pointer',
                padding: '0.35rem',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background-color 0.15s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#334155')}
              onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Modal Body (Scrollable) */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {error && (
            <div
              style={{
                backgroundColor: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#991B1B',
                padding: '0.75rem 1rem',
                borderRadius: '10px',
                fontSize: '0.82rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
              }}
            >
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {/* Product and Price Snapshot Card */}
          <div
            style={{
              padding: '1rem',
              backgroundColor: '#F8FAFC',
              borderRadius: '14px',
              border: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div
                style={{
                  width: '70px',
                  height: '70px',
                  borderRadius: '10px',
                  backgroundColor: '#E2E8F0',
                  overflow: 'hidden',
                  flexShrink: 0,
                  border: '1px solid #CBD5E1',
                }}
              >
                {product.image_url ? (
                  <img
                    src={getProductImageUrl(product.image_url)}
                    alt={product.title || 'Product'}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : (
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>
                    <Package size={28} />
                  </div>
                )}
              </div>

              <div>
                <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#1E293B' }}>
                  {product.title || 'Handcrafted Artisan Craft'}
                </h4>
                <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.82rem', color: '#64748B' }}>
                  {order.quantity} × ₹{Number(order.unit_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </p>
                {isArtisanView && order.buyer && (
                  <p style={{ margin: '0.3rem 0 0 0', fontSize: '0.78rem', color: '#92400E', fontWeight: 600 }}>
                    Buyer: {order.buyer.full_name} ({order.buyer.email})
                  </p>
                )}
              </div>
            </div>

            <div style={{ textAlign: 'right', minWidth: '120px' }}>
              <span style={{ fontSize: '0.74rem', color: '#64748B', display: 'block', textTransform: 'uppercase' }}>
                {t('totalAmountLabel') || 'Total Amount'}
              </span>
              <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#B45309' }}>
                ₹{Number(order.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          {/* Shipping Address & Notes Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            {/* Delivery Address */}
            <div style={{ padding: '1rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: '#334155', fontSize: '0.78rem', textTransform: 'uppercase', marginBottom: '0.6rem' }}>
                <MapPin size={15} color="#B45309" />
                <span>{t('shippingAddressTitle') || 'Shipping Address'}</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.5 }}>
                <p style={{ margin: '0 0 0.2rem 0', fontWeight: 700, color: '#1E293B' }}>{address.full_name || 'N/A'}</p>
                <p style={{ margin: '0 0 0.2rem 0', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Phone size={13} color="#94A3B8" /> {address.phone || 'N/A'}
                </p>
                <p style={{ margin: '0 0 0.2rem 0' }}>{address.street}</p>
                <p style={{ margin: '0 0 0.2rem 0' }}>
                  {address.city}, {address.state} - {address.postal_code}
                </p>
                <p style={{ margin: 0, color: '#94A3B8' }}>{address.country || 'India'}</p>
              </div>
            </div>

            {/* Notes Section */}
            <div style={{ padding: '1rem', borderRadius: '12px', border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, color: '#334155', fontSize: '0.78rem', textTransform: 'uppercase', marginBottom: '0.6rem' }}>
                <FileText size={15} color="#B45309" />
                <span>Notes & Instructions</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.5 }}>
                <div style={{ marginBottom: '0.6rem' }}>
                  <span style={{ fontWeight: 700, color: '#1E293B', display: 'block', fontSize: '0.78rem' }}>Buyer Notes:</span>
                  <p style={{ margin: '0.2rem 0 0 0', fontStyle: 'italic', color: '#334155' }}>
                    {order.buyer_notes || 'No special instructions provided.'}
                  </p>
                </div>
                {order.artisan_notes && (
                  <div>
                    <span style={{ fontWeight: 700, color: '#1E293B', display: 'block', fontSize: '0.78rem' }}>
                      {t('artisanNotesLabel') || 'Artisan Notes'}:
                    </span>
                    <p style={{ margin: '0.2rem 0 0 0', backgroundColor: '#F8FAFC', padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid #E2E8F0', color: '#334155' }}>
                      {order.artisan_notes}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Timeline */}
          <div style={{ border: '1px solid #E2E8F0', borderRadius: '14px', padding: '1rem', backgroundColor: '#FAF9F6' }}>
            <OrderTimeline currentStatus={currentStatus} history={order.status_history || []} />
          </div>

          {/* Fulfillment Actions Section */}
          {!isTerminal && (
            <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <h4 style={{ margin: 0, fontSize: '0.78rem', fontWeight: 800, textTransform: 'uppercase', color: '#475569', letterSpacing: '0.04em' }}>
                Fulfillment Actions
              </h4>

              {/* Status Note Input */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '0.25rem' }}>
                  Update Notes / Courier Tracking Info (Optional):
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    isArtisanView
                      ? 'e.g. Dispatched via India Post Speed Post #IN123456'
                      : 'e.g. Reason for cancellation or delivery note'
                  }
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #CBD5E1',
                    fontSize: '0.85rem',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Artisan Action Buttons */}
              {isArtisanView && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', paddingTop: '0.25rem' }}>
                  {currentStatus === 'placed' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleStatusChange('confirmed')}
                        disabled={loading}
                        style={{
                          backgroundColor: '#15803D',
                          color: '#FFFFFF',
                          border: 'none',
                          padding: '0.55rem 1.1rem',
                          borderRadius: '8px',
                          fontSize: '0.85rem',
                          fontWeight: 700,
                          cursor: loading ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          boxShadow: '0 2px 4px rgba(21, 128, 61, 0.25)',
                        }}
                      >
                        <CheckCircle2 size={16} />
                        <span>Accept Order</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStatusChange('rejected')}
                        disabled={loading}
                        style={{
                          backgroundColor: '#FEE2E2',
                          color: '#DC2626',
                          border: '1px solid #FECACA',
                          padding: '0.55rem 1.1rem',
                          borderRadius: '8px',
                          fontSize: '0.85rem',
                          fontWeight: 700,
                          cursor: loading ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                        }}
                      >
                        <XCircle size={16} />
                        <span>Decline Order</span>
                      </button>
                    </>
                  )}

                  {currentStatus === 'confirmed' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('processing')}
                      disabled={loading}
                      style={{
                        backgroundColor: '#4338CA',
                        color: '#FFFFFF',
                        border: 'none',
                        padding: '0.55rem 1.1rem',
                        borderRadius: '8px',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        cursor: loading ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        boxShadow: '0 2px 4px rgba(67, 56, 202, 0.25)',
                      }}
                    >
                      <Hammer size={16} />
                      <span>Start Crafting / In Production</span>
                    </button>
                  )}

                  {currentStatus === 'processing' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('ready_to_ship')}
                      disabled={loading}
                      style={{
                        backgroundColor: '#7E22CE',
                        color: '#FFFFFF',
                        border: 'none',
                        padding: '0.55rem 1.1rem',
                        borderRadius: '8px',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        cursor: loading ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        boxShadow: '0 2px 4px rgba(126, 34, 206, 0.25)',
                      }}
                    >
                      <Package size={16} />
                      <span>Mark Ready to Ship</span>
                    </button>
                  )}

                  {currentStatus === 'ready_to_ship' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('shipped')}
                      disabled={loading}
                      style={{
                        backgroundColor: '#0284C7',
                        color: '#FFFFFF',
                        border: 'none',
                        padding: '0.55rem 1.1rem',
                        borderRadius: '8px',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        cursor: loading ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        boxShadow: '0 2px 4px rgba(2, 132, 199, 0.25)',
                      }}
                    >
                      <Truck size={16} />
                      <span>Dispatch & Mark as Shipped</span>
                    </button>
                  )}
                </div>
              )}

              {/* Buyer Action Buttons */}
              {!isArtisanView && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', paddingTop: '0.25rem' }}>
                  {canBuyerConfirmDelivery && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('delivered')}
                      disabled={loading}
                      style={{
                        backgroundColor: '#15803D',
                        color: '#FFFFFF',
                        border: 'none',
                        padding: '0.55rem 1.1rem',
                        borderRadius: '8px',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        cursor: loading ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <Check size={16} />
                      <span>Confirm Delivery Received</span>
                    </button>
                  )}

                  {canBuyerCancel && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange('cancelled')}
                      disabled={loading}
                      style={{
                        backgroundColor: '#FEE2E2',
                        color: '#DC2626',
                        border: '1px solid #FECACA',
                        padding: '0.55rem 1.1rem',
                        borderRadius: '8px',
                        fontSize: '0.85rem',
                        fontWeight: 700,
                        cursor: loading ? 'not-allowed' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                      }}
                    >
                      <XCircle size={16} />
                      <span>Cancel Order</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: '0.85rem 1.5rem',
            backgroundColor: '#F8FAFC',
            borderTop: '1px solid #E2E8F0',
            display: 'flex',
            justifyContent: 'flex-end',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '0.5rem 1.25rem',
              borderRadius: '8px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              color: '#334155',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {t('closeModal') || 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
