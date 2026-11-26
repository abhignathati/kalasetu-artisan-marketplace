import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getProductImageUrl, createOrder } from '../../services/api';
import BuyerLayout from '../../components/buyer/BuyerLayout';
import {
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Package,
  ArrowLeft,
  Truck,
  Sparkles,
} from 'lucide-react';

export default function CartPage() {
  const { cartItems, cartCount, cartSubtotal, removeFromCart, updateQuantity, clearCart } = useCart();
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [checkoutStep, setCheckoutStep] = useState('cart'); // 'cart' | 'checkout' | 'success'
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
  const [orderError, setOrderError] = useState(null);
  const [placedOrdersCount, setPlacedOrdersCount] = useState(0);

  const handlePlaceOrders = async (e) => {
    e.preventDefault();
    if (!shippingAddress.street || !shippingAddress.city || !shippingAddress.state || !shippingAddress.postal_code) {
      setOrderError(t('valAddressRequired') || 'Please fill in all shipping address fields.');
      return;
    }

    setSubmitting(true);
    setOrderError(null);

    try {
      let successCount = 0;
      for (const item of cartItems) {
        await createOrder({
          product_id: item.id,
          quantity: item.quantity,
          shipping_address: shippingAddress,
          buyer_notes: buyerNotes,
        });
        successCount++;
      }
      setPlacedOrdersCount(successCount);
      clearCart();
      setCheckoutStep('success');
    } catch (err) {
      setOrderError(err.response?.data?.message || err.message || 'Failed to place orders. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BuyerLayout activeTab="cart">
      <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '1rem 0' }}>
        {/* Breadcrumb Navigation */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            fontSize: '0.85rem',
            color: '#64748B',
            marginBottom: '1.25rem',
          }}
        >
          <Link to="/" style={{ color: '#64748B', textDecoration: 'none' }}>
            {t('home')}
          </Link>
          <span>/</span>
          <Link to="/buyer/dashboard" style={{ color: '#64748B', textDecoration: 'none' }}>
            {t('dashboard')}
          </Link>
          <span>/</span>
          <span style={{ fontWeight: 700, color: '#1B2A4A' }}>{t('cartTitle') || 'Shopping Cart'}</span>
        </div>

        {/* Page Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '1.75rem',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                backgroundColor: '#FEF3C7',
                color: '#B85C38',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingBag size={22} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.65rem', fontWeight: 800, color: '#1B2A4A', margin: 0 }}>
                {t('cartTitle') || 'Your Shopping Cart'}
              </h1>
              <p style={{ fontSize: '0.88rem', color: '#64748B', margin: '2px 0 0 0' }}>
                {cartCount > 0
                  ? `${cartCount} ${cartCount === 1 ? 'handcrafted item' : 'handcrafted items'} reserved for you`
                  : 'Your cart is currently empty'}
              </p>
            </div>
          </div>

          {cartCount > 0 && checkoutStep === 'cart' && (
            <button
              type="button"
              onClick={clearCart}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                background: 'none',
                border: '1px solid #E2E8F0',
                backgroundColor: '#FFFFFF',
                color: '#64748B',
                padding: '0.45rem 0.85rem',
                borderRadius: '8px',
                fontSize: '0.82rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Trash2 size={14} />
              <span>{t('cartClear') || 'Clear Cart'}</span>
            </button>
          )}
        </div>

        {/* Success View */}
        {checkoutStep === 'success' ? (
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              border: '1px solid #BBF7D0',
              padding: '3rem 2rem',
              textAlign: 'center',
              boxShadow: '0 4px 16px rgba(22, 101, 52, 0.08)',
            }}
          >
            <div
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                backgroundColor: '#DCFCE7',
                color: '#15803D',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1.25rem auto',
              }}
            >
              <CheckCircle2 size={40} />
            </div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#14532D', margin: '0 0 0.5rem 0' }}>
              Order Placed Successfully!
            </h2>
            <p style={{ fontSize: '0.95rem', color: '#475569', maxWidth: '480px', margin: '0 auto 1.75rem auto' }}>
              {placedOrdersCount === 1
                ? 'Your order has been transmitted directly to the master artisan. Track fulfillment in real time.'
                : `${placedOrdersCount} direct orders were successfully created with respective artisans.`}
            </p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link
                to="/buyer/orders"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  backgroundColor: '#B85C38',
                  color: '#FFFFFF',
                  textDecoration: 'none',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  padding: '0.75rem 1.5rem',
                  borderRadius: '10px',
                }}
              >
                <span>View My Orders</span>
                <ArrowRight size={16} />
              </Link>
              <Link
                to="/marketplace"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  backgroundColor: '#FAF7F2',
                  border: '1px solid #EADBCE',
                  color: '#1B2A4A',
                  textDecoration: 'none',
                  fontWeight: 700,
                  fontSize: '0.92rem',
                  padding: '0.75rem 1.5rem',
                  borderRadius: '10px',
                }}
              >
                <span>Continue Shopping</span>
              </Link>
            </div>
          </div>
        ) : cartItems.length === 0 ? (
          /* Empty Cart State */
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: '20px',
              border: '1px solid #EADBCE',
              padding: '3.5rem 2rem',
              textAlign: 'center',
            }}
          >
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: '#FAF7F2',
                color: '#94A3B8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 1rem auto',
              }}
            >
              <ShoppingBag size={32} />
            </div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B2A4A', margin: '0 0 0.5rem 0' }}>
              {t('cartEmpty') || 'Your shopping cart is empty'}
            </h3>
            <p style={{ fontSize: '0.92rem', color: '#64748B', maxWidth: '420px', margin: '0 auto 1.5rem auto' }}>
              Discover genuine handcrafted pottery, textiles, jewellery, and wooden crafts directly from verified Indian master artisans.
            </p>
            <Link
              to="/marketplace"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: '#B85C38',
                color: '#FFFFFF',
                textDecoration: 'none',
                fontWeight: 700,
                fontSize: '0.92rem',
                padding: '0.75rem 1.5rem',
                borderRadius: '10px',
                boxShadow: '0 4px 12px rgba(184, 92, 56, 0.25)',
              }}
            >
              <Sparkles size={16} />
              <span>Explore Marketplace</span>
            </Link>
          </div>
        ) : (
          /* Cart Content & Checkout */
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1.5rem' }}>
            {checkoutStep === 'cart' ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', alignItems: 'start' }}>
                {/* Items List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {cartItems.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        backgroundColor: '#FFFFFF',
                        borderRadius: '16px',
                        border: '1px solid #EADBCE',
                        padding: '1.25rem',
                        display: 'flex',
                        gap: '1rem',
                        alignItems: 'center',
                      }}
                    >
                      {/* Product Image */}
                      <div
                        style={{
                          width: '80px',
                          height: '80px',
                          borderRadius: '12px',
                          backgroundColor: '#FAF7F2',
                          overflow: 'hidden',
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {item.image_url ? (
                          <img
                            src={getProductImageUrl(item.image_url)}
                            alt={item.title}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : (
                          <Package size={28} color="#94A3B8" />
                        )}
                      </div>

                      {/* Item Info */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#B85C38', textTransform: 'uppercase' }}>
                          {item.category}
                        </span>
                        <h4
                          style={{
                            fontSize: '0.95rem',
                            fontWeight: 700,
                            color: '#1B2A4A',
                            margin: '2px 0 4px 0',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          <Link to={`/products/${item.id}`} style={{ color: '#1B2A4A', textDecoration: 'none' }}>
                            {item.title}
                          </Link>
                        </h4>
                        <span style={{ fontSize: '0.78rem', color: '#64748B', display: 'block', marginBottom: '6px' }}>
                          By {item.artisan_name}
                        </span>
                        <div style={{ fontSize: '1rem', fontWeight: 800, color: '#B85C38' }}>
                          ₹{Number(item.price).toLocaleString('en-IN')}
                        </div>
                      </div>

                      {/* Quantity & Delete Controls */}
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.65rem' }}>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#94A3B8',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'flex',
                            alignItems: 'center',
                          }}
                          title="Remove item"
                        >
                          <Trash2 size={16} />
                        </button>

                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            border: '1px solid #E2E8F0',
                            borderRadius: '8px',
                            backgroundColor: '#F8FAFC',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            style={{
                              border: 'none',
                              background: 'none',
                              padding: '4px 8px',
                              cursor: 'pointer',
                              color: '#475569',
                            }}
                          >
                            <Minus size={13} />
                          </button>
                          <span style={{ fontSize: '0.85rem', fontWeight: 700, minWidth: '24px', textAlign: 'center' }}>
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            style={{
                              border: 'none',
                              background: 'none',
                              padding: '4px 8px',
                              cursor: 'pointer',
                              color: '#475569',
                            }}
                          >
                            <Plus size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Order Summary Card */}
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '20px',
                    border: '1px solid #EADBCE',
                    padding: '1.5rem',
                    boxShadow: '0 4px 14px rgba(27, 42, 74, 0.04)',
                  }}
                >
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#1B2A4A', margin: '0 0 1rem 0' }}>
                    {t('cartSummary') || 'Order Summary'}
                  </h3>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#475569', marginBottom: '0.65rem' }}>
                    <span>Items Total ({cartCount})</span>
                    <span style={{ fontWeight: 700 }}>₹{cartSubtotal.toLocaleString('en-IN')}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#475569', marginBottom: '0.65rem' }}>
                    <span>Artisan Living Wage</span>
                    <span style={{ fontWeight: 700, color: '#15803D' }}>100% Direct</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#475569', marginBottom: '1rem' }}>
                    <span>Platform Middleman Fee</span>
                    <span style={{ fontWeight: 700, color: '#15803D' }}>₹0 (Zero)</span>
                  </div>

                  <div
                    style={{
                      borderTop: '1px solid #E2E8F0',
                      paddingTop: '0.85rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      marginBottom: '1.25rem',
                    }}
                  >
                    <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#1B2A4A' }}>Total</span>
                    <span style={{ fontSize: '1.45rem', fontWeight: 800, color: '#B85C38' }}>
                      ₹{cartSubtotal.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCheckoutStep('checkout')}
                    style={{
                      width: '100%',
                      backgroundColor: '#B85C38',
                      color: '#FFFFFF',
                      border: 'none',
                      padding: '0.85rem 1.25rem',
                      borderRadius: '12px',
                      fontSize: '0.98rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      boxShadow: '0 4px 12px rgba(184, 92, 56, 0.3)',
                    }}
                  >
                    <span>Proceed to Delivery & Checkout</span>
                    <ArrowRight size={16} />
                  </button>

                  <div
                    style={{
                      marginTop: '1rem',
                      padding: '0.75rem',
                      borderRadius: '10px',
                      backgroundColor: '#FAF7F2',
                      border: '1px solid #EADBCE',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      fontSize: '0.78rem',
                      color: '#64748B',
                    }}
                  >
                    <ShieldCheck size={16} color="#15803D" />
                    <span>Certified master artisan direct dispatch with tracking</span>
                  </div>
                </div>
              </div>
            ) : (
              /* Checkout Shipping Step */
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: '20px',
                  border: '1px solid #EADBCE',
                  padding: '2rem',
                  maxWidth: '680px',
                  margin: '0 auto',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                  <button
                    type="button"
                    onClick={() => setCheckoutStep('cart')}
                    style={{ background: 'none', border: 'none', color: '#64748B', cursor: 'pointer', padding: 0 }}
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B2A4A', margin: 0 }}>
                    Delivery & Shipping Details
                  </h3>
                </div>

                {orderError && (
                  <div
                    style={{
                      backgroundColor: '#FEF2F2',
                      border: '1px solid #FCA5A5',
                      color: '#991B1B',
                      borderRadius: '10px',
                      padding: '0.75rem 1rem',
                      fontSize: '0.88rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      marginBottom: '1.25rem',
                    }}
                  >
                    <AlertCircle size={16} />
                    <span>{orderError}</span>
                  </div>
                )}

                <form onSubmit={handlePlaceOrders} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    <div>
                      <label style={labelStyle}>Full Name *</label>
                      <input
                        type="text"
                        value={shippingAddress.full_name}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, full_name: e.target.value })}
                        required
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Phone Number *</label>
                      <input
                        type="tel"
                        value={shippingAddress.phone}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, phone: e.target.value })}
                        required
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle}>Street Address *</label>
                    <input
                      type="text"
                      placeholder="House / Flat / Street / Landmark"
                      value={shippingAddress.street}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, street: e.target.value })}
                      required
                      style={inputStyle}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                    <div>
                      <label style={labelStyle}>City *</label>
                      <input
                        type="text"
                        value={shippingAddress.city}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                        required
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>State *</label>
                      <input
                        type="text"
                        value={shippingAddress.state}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })}
                        required
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>Postal Code *</label>
                      <input
                        type="text"
                        value={shippingAddress.postal_code}
                        onChange={(e) => setShippingAddress({ ...shippingAddress, postal_code: e.target.value })}
                        required
                        style={inputStyle}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle}>Special Instructions for Artisan (Optional)</label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Gift wrapping requested, delivery timing notes..."
                      value={buyerNotes}
                      onChange={(e) => setBuyerNotes(e.target.value)}
                      style={{ ...inputStyle, resize: 'vertical' }}
                    />
                  </div>

                  <div
                    style={{
                      borderTop: '1px solid #E2E8F0',
                      paddingTop: '1rem',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <span style={{ fontSize: '0.82rem', color: '#64748B', display: 'block' }}>Order Amount</span>
                      <strong style={{ fontSize: '1.25rem', color: '#B85C38' }}>₹{cartSubtotal.toLocaleString('en-IN')}</strong>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      style={{
                        backgroundColor: '#B85C38',
                        color: '#FFFFFF',
                        border: 'none',
                        padding: '0.75rem 1.5rem',
                        borderRadius: '10px',
                        fontSize: '0.95rem',
                        fontWeight: 700,
                        cursor: submitting ? 'not-allowed' : 'pointer',
                        opacity: submitting ? 0.7 : 1,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                      }}
                    >
                      <span>{submitting ? 'Placing Order...' : 'Confirm & Place Order'}</span>
                      <CheckCircle2 size={16} />
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </BuyerLayout>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: '0.82rem',
  fontWeight: 700,
  color: '#334155',
  marginBottom: '4px',
};

const inputStyle = {
  width: '100%',
  padding: '0.65rem 0.85rem',
  borderRadius: '8px',
  border: '1px solid #CBD5E1',
  fontSize: '0.9rem',
  boxSizing: 'border-box',
};
