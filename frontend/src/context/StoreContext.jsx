import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { STORAGE_KEYS } from '../config/constants';
import { setUnauthorizedHandler } from '../services/api';
import { TRANSLATIONS } from '../i18n/translations';

const StoreContext = createContext(null);

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function StoreProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.LANG);
    return saved === 'en' ? 'en' : 'id';
  });

  const [token, setToken] = useState(() => localStorage.getItem(STORAGE_KEYS.TOKEN) || null);
  const [user, setUser] = useState(() => readJson(STORAGE_KEYS.USER, null));
  const [cart, setCart] = useState(() => readJson(STORAGE_KEYS.CART, []));
  const [voucher, setVoucherState] = useState(() => readJson(STORAGE_KEYS.VOUCHER, null));
  const [wishlist, setWishlist] = useState(() => readJson(STORAGE_KEYS.WISHLIST, []));

  const t = TRANSLATIONS[lang] || TRANSLATIONS.id;

  const setLang = useCallback((nextLang) => {
    const normalized = nextLang === 'en' ? 'en' : 'id';
    localStorage.setItem(STORAGE_KEYS.LANG, normalized);
    document.documentElement.lang = normalized;
    setLangState(normalized);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Global UI Overlays & Modals State
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const [miniCartOpen, setMiniCartOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [authModal, setAuthModal] = useState({ open: false, mode: 'login', redirectTo: null });
  const [retentionModal, setRetentionModal] = useState({
    open: false,
    dismissText: null,
    onDismiss: null,
  });
  const [snapRequest, setSnapRequest] = useState(null);
  const [trackerState, setTrackerState] = useState({ open: false, initialCode: '', onUpdate: null });
  const [cookieConsent, setCookieConsent] = useState(() => readJson(STORAGE_KEYS.COOKIES, null));
  const [cookieModalOpen, setCookieModalOpen] = useState(false);

  const isAuthenticated = Boolean(token && user);
  const isAdmin = Boolean(isAuthenticated && user?.role === 'admin');

  const showToast = useCallback(
    (message, type = 'info', options = {}) => {
      const id = `${Date.now()}-${Math.random()}`;
      const duration = options.duration || 3800;
      const titles = (TRANSLATIONS[lang] || TRANSLATIONS.id).modals.toastTitles;
      const metaMap = {
        success: { icon: '✓', title: options.title || titles.success },
        warning: { icon: '!', title: options.title || titles.warning },
        error: { icon: '✕', title: options.title || titles.error },
        info: { icon: 'i', title: options.title || titles.info },
      };
      const meta = metaMap[type] || metaMap.info;

      setToasts((prev) => [
        ...prev.slice(-2),
        { id, message: String(message || ''), type, meta, duration },
      ]);

      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, duration);
    },
    [lang]
  );

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const confirmDialog = useCallback(
    ({ title, message, confirmText, cancelText } = {}) => {
      const m = (TRANSLATIONS[lang] || TRANSLATIONS.id).modals;
      return new Promise((resolve) => {
        setConfirmState({
          title: title || m.confirmDefaultTitle,
          message: message || m.confirmDefaultMsg,
          confirmText: confirmText || m.confirmDefaultOk,
          cancelText: cancelText || m.confirmDefaultCancel,
          resolve: (result) => {
            setConfirmState(null);
            resolve(result);
          },
        });
      });
    },
    [lang]
  );

  // Session Management
  const setSession = useCallback(({ token: nextToken, user: nextUser }) => {
    localStorage.setItem(STORAGE_KEYS.TOKEN, nextToken);
    writeJson(STORAGE_KEYS.USER, nextUser);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const updateUser = useCallback((nextUser) => {
    writeJson(STORAGE_KEYS.USER, nextUser);
    setUser(nextUser);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
    });
  }, [clearSession]);

  // Voucher Management
  const setVoucher = useCallback((voucherData) => {
    writeJson(STORAGE_KEYS.VOUCHER, voucherData);
    setVoucherState(voucherData);
  }, []);

  const clearVoucher = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.VOUCHER);
    setVoucherState(null);
  }, []);

  // Cart Management
  const persistCart = useCallback(
    (nextItems) => {
      writeJson(STORAGE_KEYS.CART, nextItems);
      setCart(nextItems);
      if (nextItems.length === 0) {
        clearVoucher();
      }
    },
    [clearVoucher]
  );

  const addToCart = useCallback(
    (product, selectedSize = null, quantity = 1) => {
      if (!product) return false;
      const m = (TRANSLATIONS[lang] || TRANSLATIONS.id).modals;
      const maxStock = Number(product.stock ?? 99);
      if (maxStock <= 0) {
        showToast(m.stockOutToast, 'error');
        return false;
      }

      const size =
        selectedSize ||
        (Array.isArray(product.sizes) && product.sizes.length > 0 ? product.sizes[0] : 'All Size');
      const cartKey = `${product.id}__${size}`;
      const qtyToAdd = Math.max(1, Number.parseInt(quantity, 10) || 1);

      const nextItems = cart.map((item) => ({ ...item }));
      const existing = nextItems.find((item) => item.cartKey === cartKey);

      if (existing) {
        if (existing.quantity + qtyToAdd > maxStock) {
          showToast(m.maxStockWarn(maxStock), 'warning');
          return false;
        }
        existing.quantity += qtyToAdd;
        existing.price = Number(product.price);
        existing.maxStock = maxStock;
      } else {
        if (qtyToAdd > maxStock) {
          showToast(m.maxStockWarn(maxStock), 'warning');
          return false;
        }
        nextItems.push({
          cartKey,
          id: product.id,
          productId: product.id,
          slug: product.slug || '',
          sku: product.sku || 'N/A',
          name: product.name,
          category: product.category || '',
          price: Number(product.price),
          image: product.image || 'assets/images/models/1.jpg',
          size,
          quantity: qtyToAdd,
          maxStock,
        });
      }

      persistCart(nextItems);
      showToast(m.addedToCartToast(product.name, size), 'success');
      return true;
    },
    [cart, lang, persistCart, showToast]
  );

  const updateCartQuantity = useCallback(
    (cartKey, nextQuantity) => {
      const m = (TRANSLATIONS[lang] || TRANSLATIONS.id).modals;
      const nextItems = cart.map((item) => ({ ...item }));
      const idx = nextItems.findIndex((item) => item.cartKey === cartKey);
      if (idx === -1) return;

      const parsed = Number.parseInt(nextQuantity, 10);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        nextItems.splice(idx, 1);
      } else {
        const maxStock = Number(nextItems[idx].maxStock || 99);
        nextItems[idx].quantity = Math.min(parsed, maxStock);
        if (parsed > maxStock) {
          showToast(m.qtyAdjustedWarn(maxStock), 'warning');
        }
      }
      persistCart(nextItems);
    },
    [cart, lang, persistCart, showToast]
  );

  const removeFromCart = useCallback(
    (cartKey) => {
      persistCart(cart.filter((item) => item.cartKey !== cartKey));
    },
    [cart, persistCart]
  );

  const clearCart = useCallback(() => {
    localStorage.removeItem(STORAGE_KEYS.CART);
    setCart([]);
    clearVoucher();
  }, [clearVoucher]);

  const cartTotals = useMemo(() => {
    const itemCount = cart.reduce((sum, item) => sum + Number(item.quantity || 1), 0);
    const subtotal = cart.reduce(
      (sum, item) => sum + Number(item.price) * Number(item.quantity || 1),
      0
    );
    let discountAmount = 0;

    if (voucher && subtotal > 0) {
      if (voucher.discountType === 'percentage') {
        discountAmount = Math.round((subtotal * Number(voucher.discountValue)) / 100);
        if (voucher.maxDiscount && discountAmount > Number(voucher.maxDiscount)) {
          discountAmount = Number(voucher.maxDiscount);
        }
      } else {
        discountAmount = Math.min(
          subtotal,
          Number(voucher.discountValue || voucher.discountAmount || 0)
        );
      }
    }

    return {
      items: cart,
      itemCount,
      subtotal,
      voucher,
      discountAmount,
      totalAfterDiscount: Math.max(0, subtotal - discountAmount),
    };
  }, [cart, voucher]);

  // Wishlist Management
  const isWishlisted = useCallback(
    (productId) => wishlist.some((id) => Number(id) === Number(productId)),
    [wishlist]
  );

  const toggleWishlist = useCallback(
    (product) => {
      const m = (TRANSLATIONS[lang] || TRANSLATIONS.id).modals;
      const productId = Number(typeof product === 'object' ? product.id : product);
      const exists = wishlist.some((id) => Number(id) === productId);
      const next = exists
        ? wishlist.filter((id) => Number(id) !== productId)
        : [...wishlist, productId];

      writeJson(STORAGE_KEYS.WISHLIST, next);
      setWishlist(next);

      const label =
        typeof product === 'object' && product.name ? `"${product.name}"` : m.genericProduct;
      showToast(exists ? m.wishRemovedToast(label) : m.wishAddedToast(label), 'info');
      return !exists;
    },
    [wishlist, lang, showToast]
  );

  // Modal Triggers
  const openAuthModal = useCallback((mode = 'login', redirectTo = null) => {
    setAuthModal({ open: true, mode, redirectTo });
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModal((prev) => ({ ...prev, open: false }));
  }, []);

  const triggerRetentionPromo = useCallback(
    (options = {}) => {
      if (window.location.pathname.startsWith('/admin')) return false;
      if (voucher && voucher.code === 'STAY15') return false;

      const alreadyShownSession = sessionStorage.getItem('kainea_retention_shown') === '1';
      if (alreadyShownSession && !options.forceIfNoVoucher) return false;
      if (sessionStorage.getItem('kainea_retention_declined') === '1' && !options.forceExplicit) {
        return false;
      }

      if (authModal.open || wishlistOpen || snapRequest || trackerState.open || retentionModal.open) {
        return false;
      }

      sessionStorage.setItem('kainea_retention_shown', '1');
      setRetentionModal({
        open: true,
        dismissText: options.dismissText || null,
        onDismiss: options.onDismissCallback || null,
      });
      return true;
    },
    [voucher, authModal.open, wishlistOpen, snapRequest, trackerState.open, retentionModal.open]
  );

  const closeRetentionPromo = useCallback((runCallback = true) => {
    setRetentionModal((prev) => {
      if (runCallback && typeof prev.onDismiss === 'function') {
        setTimeout(() => prev.onDismiss(), 0);
      }
      return {
        open: false,
        dismissText: null,
        onDismiss: null,
      };
    });
  }, []);

  const openSnapPayment = useCallback((orderId, callbacks = {}) => {
    setSnapRequest({ orderId, callbacks });
  }, []);

  const closeSnapPayment = useCallback(() => {
    setSnapRequest(null);
  }, []);

  const openTracker = useCallback((initialCode = '', options = {}) => {
    setTrackerState({
      open: true,
      initialCode: initialCode || '',
      onUpdate: options.onUpdate || null,
    });
  }, []);

  const closeTracker = useCallback(() => {
    setTrackerState((prev) => ({ ...prev, open: false }));
  }, []);

  const openCookieModal = useCallback(() => {
    setCookieModalOpen(true);
  }, []);

  const closeCookieModal = useCallback(() => {
    setCookieModalOpen(false);
  }, []);

  const saveCookieConsent = useCallback((prefs) => {
    const payload = {
      necessary: true,
      analytics: Boolean(prefs?.analytics),
      marketing: Boolean(prefs?.marketing),
      updatedAt: new Date().toISOString(),
    };
    writeJson(STORAGE_KEYS.COOKIES, payload);
    setCookieConsent(payload);
    setCookieModalOpen(false);
    return payload;
  }, []);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t,
      token,
      user,
      isAuthenticated,
      isAdmin,
      setSession,
      updateUser,
      clearSession,
      cart,
      cartTotals,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      voucher,
      setVoucher,
      clearVoucher,
      wishlist,
      isWishlisted,
      toggleWishlist,
      toasts,
      showToast,
      dismissToast,
      confirmState,
      confirmDialog,
      miniCartOpen,
      setMiniCartOpen,
      wishlistOpen,
      setWishlistOpen,
      authModal,
      openAuthModal,
      closeAuthModal,
      retentionModal,
      triggerRetentionPromo,
      closeRetentionPromo,
      snapRequest,
      openSnapPayment,
      closeSnapPayment,
      trackerState,
      openTracker,
      closeTracker,
      cookieConsent,
      cookieModalOpen,
      openCookieModal,
      closeCookieModal,
      saveCookieConsent,
    }),
    [
      lang,
      setLang,
      t,
      token,
      user,
      isAuthenticated,
      isAdmin,
      setSession,
      updateUser,
      clearSession,
      cart,
      cartTotals,
      addToCart,
      updateCartQuantity,
      removeFromCart,
      clearCart,
      voucher,
      setVoucher,
      clearVoucher,
      wishlist,
      isWishlisted,
      toggleWishlist,
      toasts,
      showToast,
      dismissToast,
      confirmState,
      confirmDialog,
      miniCartOpen,
      wishlistOpen,
      authModal,
      openAuthModal,
      closeAuthModal,
      retentionModal,
      triggerRetentionPromo,
      closeRetentionPromo,
      snapRequest,
      openSnapPayment,
      closeSnapPayment,
      trackerState,
      openTracker,
      closeTracker,
      cookieConsent,
      cookieModalOpen,
      openCookieModal,
      closeCookieModal,
      saveCookieConsent,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within a StoreProvider');
  return ctx;
}
