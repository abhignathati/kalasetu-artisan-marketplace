import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import {
  getCart,
  addToCartApi,
  updateCartItemApi,
  removeCartItemApi,
  clearCartApi,
} from '../services/api';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user, role, isAuthenticated } = useAuth();
  const isBuyer = isAuthenticated && role === 'buyer';

  const [cartItems, setCartItems] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Sync / fetch cart from backend whenever authenticated as buyer
  const refreshCart = useCallback(async () => {
    if (!isBuyer) {
      setCartItems([]);
      return;
    }
    try {
      setLoading(true);
      const res = await getCart();
      if (res && res.status === 'success' && Array.isArray(res.items)) {
        // Map backend CartItem structure to unified frontend shape
        const mapped = res.items.map((it) => {
          const prod = it.product || {};
          return {
            id: it.product_id,
            cart_item_id: it.id,
            title: prod.title || 'Handcrafted Item',
            price: Number(prod.base_price || it.unit_price || 0),
            image_url: prod.image_url || null,
            artisan_name: prod.artisan?.full_name || 'Master Artisan',
            category: prod.category_name || 'Craft',
            quantity: it.quantity,
          };
        });
        setCartItems(mapped);
      }
    } catch (err) {
      // Fall back to local storage if offline or during transition
      try {
        const saved = localStorage.getItem(`kalasetu_cart_${user?.id}`);
        if (saved) setCartItems(JSON.parse(saved));
      } catch {
        setCartItems([]);
      }
    } finally {
      setLoading(false);
    }
  }, [isBuyer, user?.id]);

  useEffect(() => {
    if (isBuyer) {
      refreshCart();
    } else {
      setCartItems([]);
      setIsCartOpen(false);
    }
  }, [isBuyer, refreshCart]);

  // Persist local cache for current buyer
  useEffect(() => {
    if (isBuyer && user?.id) {
      try {
        localStorage.setItem(`kalasetu_cart_${user.id}`, JSON.stringify(cartItems));
      } catch (e) {
        console.error('Failed to cache cart items', e);
      }
    }
  }, [cartItems, isBuyer, user?.id]);

  const addToCart = async (product, quantity = 1) => {
    if (!isBuyer || !product || !product.id) return;

    // Optimistic local update
    const unitPrice = Number(product.base_price || product.confirmed_price || product.price || 0);
    const artisanName = product.artisan?.full_name || product.artisan_name || 'Master Artisan';
    const imageUrl = product.image_url || product.enhanced_image_url || null;

    setCartItems((prev) => {
      const idx = prev.findIndex((item) => item.id === product.id);
      if (idx > -1) {
        const updated = [...prev];
        updated[idx] = {
          ...updated[idx],
          quantity: updated[idx].quantity + quantity,
        };
        return updated;
      }
      return [
        ...prev,
        {
          id: product.id,
          title: product.title || 'Handcrafted Item',
          price: unitPrice,
          image_url: imageUrl,
          artisan_name: artisanName,
          category: product.category?.name || product.category_name || 'Craft',
          quantity: Math.max(1, quantity),
        },
      ];
    });

    // Sync with backend API
    try {
      await addToCartApi(product.id, quantity);
    } catch (err) {
      console.error('Failed to sync add to cart with backend:', err);
      refreshCart();
    }
  };

  const removeFromCart = async (productIdOrItemId) => {
    if (!isBuyer) return;

    const item = cartItems.find(
      (it) => it.id === productIdOrItemId || it.cart_item_id === productIdOrItemId
    );
    const identifier = item?.cart_item_id || item?.id || productIdOrItemId;

    setCartItems((prev) =>
      prev.filter((it) => it.id !== productIdOrItemId && it.cart_item_id !== productIdOrItemId)
    );

    try {
      await removeCartItemApi(identifier);
    } catch (err) {
      console.error('Failed to remove cart item from backend:', err);
      refreshCart();
    }
  };

  const updateQuantity = async (productIdOrItemId, newQuantity) => {
    if (!isBuyer) return;

    if (newQuantity <= 0) {
      await removeFromCart(productIdOrItemId);
      return;
    }

    const item = cartItems.find(
      (it) => it.id === productIdOrItemId || it.cart_item_id === productIdOrItemId
    );
    const identifier = item?.cart_item_id || item?.id || productIdOrItemId;

    setCartItems((prev) =>
      prev.map((it) =>
        it.id === productIdOrItemId || it.cart_item_id === productIdOrItemId
          ? { ...it, quantity: newQuantity }
          : it
      )
    );

    try {
      await updateCartItemApi(identifier, newQuantity);
    } catch (err) {
      console.error('Failed to update cart item quantity on backend:', err);
      refreshCart();
    }
  };

  const clearCart = async () => {
    if (!isBuyer) return;

    setCartItems([]);
    if (user?.id) {
      try {
        localStorage.removeItem(`kalasetu_cart_${user.id}`);
      } catch {}
    }

    try {
      await clearCartApi();
    } catch (err) {
      console.error('Failed to clear cart on backend:', err);
    }
  };

  const cartCount = isBuyer
    ? cartItems.reduce((sum, item) => sum + (item.quantity || 1), 0)
    : 0;

  const cartSubtotal = isBuyer
    ? cartItems.reduce(
        (sum, item) => sum + (Number(item.price) || 0) * (item.quantity || 1),
        0
      )
    : 0;

  return (
    <CartContext.Provider
      value={{
        cartItems: isBuyer ? cartItems : [],
        cartCount,
        cartSubtotal,
        isCartOpen: isBuyer && isCartOpen,
        setIsCartOpen: (open) => {
          if (isBuyer) setIsCartOpen(open);
        },
        openCart: () => {
          if (isBuyer) setIsCartOpen(true);
        },
        closeCart: () => setIsCartOpen(false),
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        refreshCart,
        loading,
        isBuyer,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
