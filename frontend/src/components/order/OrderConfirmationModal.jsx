import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { createOrder, getProductImageUrl } from '../../services/api';
import QuantitySelector from './QuantitySelector';
import {
  X,
  ShoppingBag,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Truck,
  MapPin,
  FileText,
} from 'lucide-react';

export default function OrderConfirmationModal({
  product,
  isOpen,
  onClose,
  onOrderSuccess,
}) {
  const { t } = useLanguage();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [quantity, setQuantity] = useState(1);
  const [shippingAddress, setShippingAddress] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone_number || '',
    street: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'India',
  });
  const [buyerNotes, setBuyerNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [placedOrder, setPlacedOrder] = useState(null);

  // Sync authenticated user info when available
  useEffect(() => {
    if (user) {
      setShippingAddress((prev) => ({
        ...prev,
        full_name: prev.full_name || user.full_name || '',
        phone: prev.phone || user.phone_number || '',
      }));
    }
  }, [user]);

  if (!isOpen || !product) return null;

  const unitPrice = Number(product.base_price || product.confirmed_price || product.price || 0);
  const totalAmount = unitPrice * quantity;
  const availableStock =
    product.stock_quantity !== null && product.stock_quantity !== undefined
      ? Number(product.stock_quantity)
      : 10;

  const handleAddressChange = (e) => {
    const { name, value } = e.target;
    setShippingAddress((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate(`/login?redirect=/products/${product.id}`);
      return;
    }

    if (quantity > availableStock) {
      setError(`Only ${availableStock} items available in stock.`);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await createOrder({
        product_id: product.id,
        quantity,
        shipping_address: shippingAddress,
        buyer_notes: buyerNotes,
      });

      if (response.status === 'success' && response.order) {
        setPlacedOrder(response.order);
        if (onOrderSuccess) {
          onOrderSuccess(response.order);
        }
      } else {
        setError(response.message || 'Failed to place order.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to place order.';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDone = () => {
    onClose();
    navigate('/buyer/orders');
  };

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
          maxWidth: '560px',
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
        {/* Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #78350F 0%, #B45309 100%)',
            color: '#FFFFFF',
            padding: '1.25rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                padding: '0.45rem',
                backgroundColor: 'rgba(255, 255, 255, 0.15)',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingBag size={18} color="#FDE68A" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
                {placedOrder ? t('orderPlacedSuccess') || 'Order Placed Successfully!' : t('orderConfirmationTitle') || 'Confirm Your Purchase'}
              </h3>
              <p style={{ margin: '0.15rem 0 0 0', fontSize: '0.76rem', color: '#FEF3C7', opacity: 0.9 }}>
                {t('orderConfirmationSubtitle') || 'Directly supporting traditional Indian craftspeople.'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close modal"
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255, 255, 255, 0.85)',
              cursor: 'pointer',
              padding: '0.35rem',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {placedOrder ? (
          /* Success Screen */
          <div style={{ padding: '2rem 1.5rem', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div
              style={{
                width: '64px',
                height: '64px',
                backgroundColor: '#ECFDF5',
                color: '#059669',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto',
                boxShadow: '0 0 0 8px #F0FDF4',
              }}
            >
              <CheckCircle2 size={36} />
            </div>

            <div>
              <h4 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#1E293B' }}>
                {t('orderPlacedSuccess') || 'Order Placed Successfully!'}
              </h4>
              <p style={{ margin: '0.4rem auto 0 auto', fontSize: '0.85rem', color: '#64748B', maxWidth: '380px' }}>
                Thank you for patronizing authentic Indian artisans. Your order has been registered and the artisan has been notified to begin fulfillment.
              </p>
            </div>

            <div
              style={{
                backgroundColor: '#F8FAFC',
                borderRadius: '12px',
                border: '1px solid #E2E8F0',
                padding: '1rem',
                textAlign: 'left',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.5rem',
                fontSize: '0.82rem',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                <span>{t('orderId') || 'Order ID'}:</span>
                <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#1E293B' }}>{placedOrder.id}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                <span>{t('quantityLabel') || 'Quantity'}:</span>
                <span style={{ fontWeight: 600, color: '#1E293B' }}>{placedOrder.quantity} item(s)</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748B' }}>
                <span>{t('totalAmountLabel') || 'Total Payment'}:</span>
                <span style={{ fontWeight: 800, color: '#B45309', fontSize: '1.05rem' }}>
                  ₹{Number(placedOrder.total_amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                onClick={handleDone}
                style={{
                  padding: '0.65rem 1.4rem',
                  backgroundColor: '#B45309',
                  color: '#FFFFFF',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 2px 6px rgba(180, 83, 9, 0.25)',
                }}
              >
                {t('myOrdersNav') || 'View My Orders'}
              </button>
              <button
                type="button"
                onClick={onClose}
                style={{
                  padding: '0.65rem 1.25rem',
                  backgroundColor: '#FFFFFF',
                  color: '#475569',
                  border: '1px solid #CBD5E1',
                  borderRadius: '10px',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                }}
              >
                {t('closeModal') || 'Close'}
              </button>
            </div>
          </div>
        ) : (
          /* Order Form */
          <form onSubmit={handleSubmit} style={{ padding: '1.25rem 1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            {error && (
              <div
                style={{
                  backgroundColor: '#FEF2F2',
                  border: '1px solid #FECACA',
                  color: '#991B1B',
                  padding: '0.75rem',
                  borderRadius: '8px',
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

            {/* Product Snapshot Card */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '1rem',
                padding: '0.85rem',
                backgroundColor: '#F8FAFC',
                borderRadius: '12px',
                border: '1px solid #E2E8F0',
              }}
            >
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '8px',
                  backgroundColor: '#E2E8F0',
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
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>
                    <ShoppingBag size={24} />
                  </div>
                )}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 700, color: '#1E293B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {product.title}
                </h4>
                <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.8rem', color: '#64748B' }}>
                  ₹{unitPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })} / unit
                </p>
                <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.74rem', color: '#B45309', fontWeight: 600 }}>
                  {availableStock > 0 ? `${availableStock} available in studio stock` : 'Out of stock'}
                </p>
              </div>

              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <span style={{ display: 'block', fontSize: '0.72rem', color: '#64748B', marginBottom: '0.25rem' }}>
                  {t('quantityLabel') || 'Quantity'}
                </span>
                <QuantitySelector
                  value={quantity}
                  onChange={setQuantity}
                  max={Math.min(availableStock, 100)}
                  min={1}
                />
              </div>
            </div>

            {/* Price Summary Banner */}
            <div
              style={{
                backgroundColor: '#FFFDF9',
                border: '1px solid #FDE68A',
                borderRadius: '10px',
                padding: '0.75rem 1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#78350F', fontSize: '0.82rem', fontWeight: 600 }}>
                <ShieldCheck size={16} color="#B45309" />
                <span>Direct Artisan Payment</span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '1.2rem', fontWeight: 800, color: '#78350F' }}>
                  ₹{totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
                <span style={{ display: 'block', fontSize: '0.7rem', color: '#94A3B8' }}>
                  ({quantity} × ₹{unitPrice.toLocaleString('en-IN')})
                </span>
              </div>
            </div>

            {/* Shipping Address Inputs */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.76rem', fontWeight: 800, textTransform: 'uppercase', color: '#334155', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.35rem' }}>
                <MapPin size={14} color="#B45309" />
                <span>{t('shippingAddressTitle') || 'Delivery Address'}</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={modalLabelStyle}>{t('fullNameLabel') || 'Full Name'} *</label>
                  <input
                    type="text"
                    name="full_name"
                    required
                    value={shippingAddress.full_name}
                    onChange={handleAddressChange}
                    placeholder="Recipient name"
                    style={modalInputStyle}
                  />
                </div>
                <div>
                  <label style={modalLabelStyle}>{t('phoneLabel') || 'Mobile Number'} *</label>
                  <input
                    type="tel"
                    name="phone"
                    required
                    value={shippingAddress.phone}
                    onChange={handleAddressChange}
                    placeholder="10-digit mobile"
                    style={modalInputStyle}
                  />
                </div>
              </div>

              <div>
                <label style={modalLabelStyle}>{t('streetAddressLabel') || 'Street Address / Colony'} *</label>
                <input
                  type="text"
                  name="street"
                  required
                  value={shippingAddress.street}
                  onChange={handleAddressChange}
                  placeholder="House No., Building, Street, Landmark"
                  style={modalInputStyle}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.6rem' }}>
                <div>
                  <label style={modalLabelStyle}>{t('cityLabel') || 'City'} *</label>
                  <input
                    type="text"
                    name="city"
                    required
                    value={shippingAddress.city}
                    onChange={handleAddressChange}
                    placeholder="City"
                    style={modalInputStyle}
                  />
                </div>
                <div>
                  <label style={modalLabelStyle}>{t('stateLabel') || 'State'} *</label>
                  <input
                    type="text"
                    name="state"
                    required
                    value={shippingAddress.state}
                    onChange={handleAddressChange}
                    placeholder="State"
                    style={modalInputStyle}
                  />
                </div>
                <div>
                  <label style={modalLabelStyle}>{t('postalCodeLabel') || 'PIN Code'} *</label>
                  <input
                    type="text"
                    name="postal_code"
                    required
                    value={shippingAddress.postal_code}
                    onChange={handleAddressChange}
                    placeholder="PIN Code"
                    style={modalInputStyle}
                  />
                </div>
              </div>
            </div>

            {/* Buyer Notes */}
            <div>
              <label style={modalLabelStyle}>{t('orderNotesLabel') || 'Special Instructions / Notes (Optional)'}</label>
              <textarea
                rows={2}
                value={buyerNotes}
                onChange={(e) => setBuyerNotes(e.target.value)}
                placeholder="Gift packaging request, preferred delivery timing, etc."
                style={{ ...modalInputStyle, resize: 'vertical' }}
              />
            </div>

            {/* Submit Button */}
            <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                style={{
                  flex: 1,
                  padding: '0.75rem',
                  backgroundColor: '#FFFFFF',
                  color: '#475569',
                  border: '1px solid #CBD5E1',
                  borderRadius: '10px',
                  fontWeight: 600,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                }}
              >
                {t('cancel') || 'Cancel'}
              </button>

              <button
                type="submit"
                disabled={submitting || availableStock <= 0}
                style={{
                  flex: 2,
                  padding: '0.75rem',
                  backgroundColor: availableStock > 0 ? '#B45309' : '#CBD5E1',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  cursor: availableStock > 0 && !submitting ? 'pointer' : 'not-allowed',
                  boxShadow: availableStock > 0 ? '0 4px 12px rgba(180, 83, 9, 0.25)' : 'none',
                }}
              >
                {submitting ? 'Processing Order...' : `Confirm & Pay ₹${totalAmount.toLocaleString('en-IN')}`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

const modalLabelStyle = {
  display: 'block',
  fontSize: '0.75rem',
  fontWeight: 600,
  color: '#475569',
  marginBottom: '0.2rem',
};

const modalInputStyle = {
  width: '100%',
  boxSizing: 'border-box',
  padding: '0.5rem 0.65rem',
  borderRadius: '8px',
  border: '1px solid #CBD5E1',
  fontSize: '0.82rem',
  color: '#1E293B',
  outline: 'none',
  backgroundColor: '#FFFFFF',
};
