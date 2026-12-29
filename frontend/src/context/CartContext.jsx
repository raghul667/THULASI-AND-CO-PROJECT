import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { customerAPI } from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const CartContext = createContext(null);

const EMPTY_CART = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  applicableCharges: 0,
  grandTotal: 0,
};

export function CartProvider({ children }) {
  const { isAuthenticated, isCustomer } = useAuth();
  const toast = useToast();

  const [cart, setCart] = useState(EMPTY_CART);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [cartLoading, setCartLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!isAuthenticated || !isCustomer) {
      setCart(EMPTY_CART);
      setUnreadNotifications(0);
      return;
    }

    setCartLoading(true);
    try {
      const [cartRes, notifRes] = await Promise.all([
        customerAPI.getCart(),
        customerAPI.getNotifications(),
      ]);
      setCart(cartRes.data || EMPTY_CART);
      setUnreadNotifications(notifRes.data?.unreadCount || 0);
    } catch {
      // ignore transient fetch issues on mount
    } finally {
      setCartLoading(false);
    }
  }, [isAuthenticated, isCustomer]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = useCallback(
    async (productId, quantity = 1) => {
      try {
        const res = await customerAPI.addToCart({ productId, quantity });
        setCart(res.data || EMPTY_CART);
        toast.success(res.message, 'Added to Cart');
        return res;
      } catch (err) {
        toast.error(err.message, 'Cart Notice');
        throw err;
      }
    },
    [toast]
  );

  const updateQuantity = useCallback(
    async (productId, quantity) => {
      try {
        const res = await customerAPI.updateCartItem(productId, quantity);
        setCart(res.data || EMPTY_CART);
        return res;
      } catch (err) {
        toast.error(err.message, 'Quantity Update Error');
        throw err;
      }
    },
    [toast]
  );

  const removeItem = useCallback(
    async (productId) => {
      try {
        const res = await customerAPI.removeCartItem(productId);
        setCart(res.data || EMPTY_CART);
        toast.info(res.message, 'Cart Updated');
        return res;
      } catch (err) {
        toast.error(err.message, 'Remove Error');
        throw err;
      }
    },
    [toast]
  );

  const checkout = useCallback(
    async (payload) => {
      const res = await customerAPI.checkoutCart(payload);
      await refreshCart();
      return res;
    },
    [refreshCart]
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        cartLoading,
        itemCount: cart.itemCount || 0,
        unreadNotifications,
        setUnreadNotifications,
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
        checkout,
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
