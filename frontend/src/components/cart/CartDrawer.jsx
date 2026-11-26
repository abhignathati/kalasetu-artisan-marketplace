import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { getProductImageUrl, createOrder } from '../../services/api';
import {
  X,
  ShoppingBag,
  Trash2,
  Plus,
  Minus,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Package,
} from 'lucide-react';

export default function CartDrawer() {
  const {
    cartItems,
    cartCount,
    cartSubtotal,
    isCartOpen,
    closeCart,
    removeFromCart,
    updateQuantity,
    clearCart,
  } = useCart();
  const { t } = useLanguage();
  const { isAuthenticated, user, role } = useAuth();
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

  if (!isCartOpen || role !== 'buyer') return null;

  const handleCheckoutClick = () => {
    if (!isAuthenticated) {
      closeCart();
      navigate('/login?redirect=/marketplace');
      return;
    }
    setShippingAddress((prev) => ({
      ...prev,
      full_name: prev.full_name || user?.full_name || '',
      phone: prev.phone || user?.phone_number || '',
    }));
    setCheckoutStep('checkout');
  };

  const handlePlaceOrders = async (e) => {
    e.preventDefault();
    if (!shippingAddress.street || !shippingAddress.city || !shippingAddress.state || !shippingAddress.postal_code) {
      setOrderError(t('valAddressRequired') || 'Please fill in all shipping address fields.');
      return;
    }

    setSubmitting(true);
    setOrderError(null);

    try {
      // Place orders sequentially for each cart item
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
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.45)',
        zIndex: 100,
        display: 'flex',
        justifyContent: 'flex-end',
        backdropFilter: 'blur(3px)',
      }}
      onClick={closeCart}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '440px',
          backgroundColor: '#FFFFFF',
          height: '100%',
          boxShadow: '-4px 0 24px rgba(0, 0, 0, 0.15)',
          display: 'flex',
          flexDirection: 'column',
          boxSizing: 'border-box',
          overflow: 'hidden',
          animation: 'slideInRight 0.25s ease-out',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.25rem 1.5rem',
            borderBottom: '1px solid #EADBCE',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#FAF7F2',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                backgroundColor: '#FEF3C7',
                color: '#B85C38',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ShoppingBag size={18} />
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 800, color: '#1B2A4A', margin: 0 }}>
                {t('cartTitle') || 'Shopping Cart'}
              </h3>
              <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                {cartCount} {cartCount === 1 ? t('item') || 'item' : t('items') || 'items'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={closeCart}
            style={{
              background: 'none',
              border: 'none',
              color: '#64748B',
              cursor: 'pointer',
              padding: '0.4rem',
              borderRadius: '8px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'background-color 0.15s ease',
            }}
            aria-label="Close cart"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.25rem 1.5rem' }}>
          {checkoutStep === 'cart' && (
            <>
              {cartItems.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3.5rem 1rem' }}>
                  <div
                    style={{
                      width: '64px',
                      height: '64px',
                      borderRadius: '50%',
                      backgroundColor: '#FEF3C7',
                      color: '#B85C38',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 1.25rem',
                    }}
                  >
                    <ShoppingBag size={30} />
                  </div>
                  <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1B2A4A', margin: '0 0 0.4rem 0' }}>
                    {t('cartEmptyTitle') || 'Your Cart is Empty'}
                  </h4>
                  <p style={{ fontSize: '0.85rem', color: '#64748B', margin: '0 0 1.5rem 0', lineHeight: 1.5 }}>
                    {t('cartEmptyDesc') || 'Explore our authentic handcrafted collection and support master Indian artisans.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      closeCart();
                      navigate('/marketplace');
                    }}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      backgroundColor: '#B85C38',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '0.7rem 1.4rem',
                      fontWeight: 700,
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(184, 92, 56, 0.25)',
                    }}
                  >
                    <span>{t('exploreMarketplaceBtn') || 'Explore Marketplace'}</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {cartItems.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        gap: '0.85rem',
                        padding: '0.85rem',
                        borderRadius: '12px',
                        border: '1px solid #EADBCE',
                        backgroundColor: '#FFFFFF',
                        alignItems: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: '62px',
                          height: '62px',
                          borderRadius: '8px',
                          backgroundColor: '#F8F5F0',
                          border: '1px solid #EADBCE',
                          overflow: 'hidden',
                          flexShrink: 0,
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
                            <Package size={22} />
                          </div>
                        )}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <Link
                          to={`/products/${item.id}`}
                          onClick={closeCart}
                          style={{
                            fontSize: '0.88rem',
                            fontWeight: 700,
                            color: '#1B2A4A',
                            textDecoration: 'none',
                            display: 'block',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {item.title}
                        </Link>
                        <span style={{ fontSize: '0.75rem', color: '#64748B', display: 'block', marginTop: '2px' }}>
                          {item.artisan_name}
                        </span>
                        <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#B85C38', marginTop: '4px' }}>
                          ₹{Number(item.price).toLocaleString('en-IN')}
                        </div>
                      </div>

                      {/* Quantity Controls */}
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.id)}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#94A3B8',
                            cursor: 'pointer',
                            padding: '3px',
                          }}
                          title="Remove item"
                        >
                          <Trash2 size={15} />
                        </button>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            border: '1px solid #CBD5E1',
                            borderRadius: '6px',
                            backgroundColor: '#F8FAFC',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: '2px 6px',
                              cursor: 'pointer',
                              color: '#475569',
                            }}
                          >
                            <Minus size={12} />
                          </button>
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, padding: '0 6px', minWidth: '18px', textAlign: 'center' }}>
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            style={{
                              background: 'none',
                              border: 'none',
                              padding: '2px 6px',
                              cursor: 'pointer',
                              color: '#475569',
                            }}
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {checkoutStep === 'checkout' && (
            <form onSubmit={handlePlaceOrders} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <h4 style={{ fontSize: '0.95rem', fontWeight: 800, color: '#1B2A4A', margin: '0 0 0.5rem 0' }}>
                  {t('shippingDetails') || 'Delivery Address'}
                </h4>
                <p style={{ fontSize: '0.78rem', color: '#64748B', margin: 0 }}>
                  {t('deliveryNotice') || 'Orders are fulfilled directly by master artisan cooperatives.'}
                </p>
              </div>

              {orderError && (
                <div
                  style={{
                    padding: '0.75rem',
                    borderRadius: '8px',
                    backgroundColor: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#991B1B',
                    fontSize: '0.8rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{orderError}</span>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                    {t('fullName') || 'Recipient Name'} *
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingAddress.full_name}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, full_name: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.55rem 0.75rem',
                      border: '1px solid #CBD5E1',
                      borderRadius: '8px',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                    {t('phone') || 'Contact Phone Number'} *
                  </label>
                  <input
                    type="tel"
                    required
                    value={shippingAddress.phone}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, phone: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.55rem 0.75rem',
                      border: '1px solid #CBD5E1',
                      borderRadius: '8px',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                    {t('street') || 'Street Address / Door No.'} *
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingAddress.street}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, street: e.target.value })}
                    placeholder="e.g. 42 Craft Cluster Road"
                    style={{
                      width: '100%',
                      padding: '0.55rem 0.75rem',
                      border: '1px solid #CBD5E1',
                      borderRadius: '8px',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                      {t('city') || 'City / District'} *
                    </label>
                    <input
                      type="text"
                      required
                      value={shippingAddress.city}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.55rem 0.75rem',
                        border: '1px solid #CBD5E1',
                        borderRadius: '8px',
                        fontSize: '0.85rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                      {t('state') || 'State'} *
                    </label>
                    <input
                      type="text"
                      required
                      value={shippingAddress.state}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })}
                      style={{
                        width: '100%',
                        padding: '0.55rem 0.75rem',
                        border: '1px solid #CBD5E1',
                        borderRadius: '8px',
                        fontSize: '0.85rem',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                    {t('postalCode') || 'PIN Code / Postal Code'} *
                  </label>
                  <input
                    type="text"
                    required
                    value={shippingAddress.postal_code}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, postal_code: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.55rem 0.75rem',
                      border: '1px solid #CBD5E1',
                      borderRadius: '8px',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: '#334155', marginBottom: '3px' }}>
                    {t('orderNotes') || 'Delivery Instructions (Optional)'}
                  </label>
                  <textarea
                    rows={2}
                    value={buyerNotes}
                    onChange={(e) => setBuyerNotes(e.target.value)}
                    placeholder="e.g. Ring bell or leave at front desk"
                    style={{
                      width: '100%',
                      padding: '0.55rem 0.75rem',
                      border: '1px solid #CBD5E1',
                      borderRadius: '8px',
                      fontSize: '0.85rem',
                      boxSizing: 'border-box',
                      resize: 'none',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.65rem', marginTop: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setCheckoutStep('cart')}
                  style={{
                    flex: 1,
                    padding: '0.65rem',
                    border: '1px solid #CBD5E1',
                    borderRadius: '8px',
                    backgroundColor: '#FFFFFF',
                    color: '#475569',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {t('backToCart') || 'Back'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    flex: 2,
                    padding: '0.65rem',
                    border: 'none',
                    borderRadius: '8px',
                    backgroundColor: '#B85C38',
                    color: '#FFFFFF',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                    cursor: submitting ? 'not-allowed' : 'pointer',
                    opacity: submitting ? 0.7 : 1,
                  }}
                >
                  {submitting ? t('processing') || 'Placing Orders...' : t('confirmPurchase') || 'Confirm Purchase'}
                </button>
              </div>
            </form>
          )}

          {checkoutStep === 'success' && (
            <div style={{ textAlign: 'center', padding: '2.5rem 1rem' }}>
              <div
                style={{
                  width: '60px',
                  height: '60px',
                  borderRadius: '50%',
                  backgroundColor: '#DCFCE7',
                  color: '#15803D',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1.25rem',
                }}
              >
                <CheckCircle2 size={32} />
              </div>
              <h4 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#1B2A4A', margin: '0 0 0.5rem 0' }}>
                {t('orderSuccessTitle') || 'Purchase Successful!'}
              </h4>
              <p style={{ fontSize: '0.85rem', color: '#64748B', margin: '0 0 1.5rem 0', lineHeight: 1.5 }}>
                {t('orderSuccessDesc', { count: placedOrdersCount }) ||
                  `Your purchase of ${placedOrdersCount} artisan items has been confirmed and communicated directly to the master makers.`}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                <button
                  type="button"
                  onClick={() => {
                    closeCart();
                    navigate('/buyer/orders');
                  }}
                  style={{
                    backgroundColor: '#B85C38',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '8px',
                    padding: '0.7rem',
                    fontSize: '0.88rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {t('viewMyOrders') || 'View My Orders'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeCart();
                    setCheckoutStep('cart');
                  }}
                  style={{
                    backgroundColor: 'transparent',
                    border: '1px solid #EADBCE',
                    borderRadius: '8px',
                    padding: '0.65rem',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    color: '#475569',
                    cursor: 'pointer',
                  }}
                >
                  {t('continueShopping') || 'Continue Shopping'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer with Subtotal & Action */}
        {cartItems.length > 0 && checkoutStep === 'cart' && (
          <div
            style={{
              padding: '1.25rem 1.5rem',
              borderTop: '1px solid #EADBCE',
              backgroundColor: '#FAF7F2',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <span style={{ fontSize: '0.88rem', color: '#64748B', fontWeight: 600 }}>
                {t('subtotal') || 'Total (Taxes Incl.)'}
              </span>
              <span style={{ fontSize: '1.25rem', fontWeight: 800, color: '#1B2A4A' }}>
                ₹{cartSubtotal.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCheckoutClick}
              style={{
                width: '100%',
                padding: '0.8rem',
                backgroundColor: '#B85C38',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '10px',
                fontSize: '0.92rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                boxShadow: '0 4px 12px rgba(184, 92, 56, 0.25)',
                transition: 'background-color 0.15s ease',
              }}
            >
              <span>{t('proceedToCheckout') || 'Proceed to Checkout'}</span>
              <ArrowRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
