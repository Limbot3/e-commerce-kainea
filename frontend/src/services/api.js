import {
  API_BASE_URL,
  STORAGE_KEYS,
  FALLBACK_CATEGORIES,
  FALLBACK_PRODUCTS,
} from '../config/constants';

let usingFallbackCatalog = false;
let onUnauthorizedCallback = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorizedCallback = fn;
}

/**
 * Generates a unique RFC-4122 v4 UUID key for `Idempotency-Key` headers.
 */
export function createIdempotencyKey(prefix = 'kna') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 12);
  return `${prefix}-${Date.now()}-${rand}`;
}

async function request(endpoint, options = {}) {
  const lang = localStorage.getItem(STORAGE_KEYS.LANG) || 'id';
  const method = (options.method || 'GET').toUpperCase();

  const headers = {
    'Content-Type': 'application/json',
    'Accept-Language': lang,
    ...(options.headers || {}),
  };

  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  } else if (method === 'POST' && options.autoIdempotent !== false) {
    headers['Idempotency-Key'] = createIdempotencyKey('req');
  }

  const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const fetchOptions = {
    method,
    headers,
    ...(options.body !== undefined ? { body: options.body } : {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, fetchOptions);
  } catch (netErr) {
    // Safe automatic network retry when protected by Idempotency-Key or GET
    if (headers['Idempotency-Key'] || method === 'GET') {
      response = await fetch(`${API_BASE_URL}${endpoint}`, fetchOptions);
    } else {
      throw netErr;
    }
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 401 && token && !endpoint.startsWith('/auth/login')) {
      onUnauthorizedCallback?.();
    }
    const fallbackErr = lang === 'en' ? `Request failed (${response.status})` : `Request gagal (${response.status})`;
    const error = new Error(payload.message || fallbackErr);
    error.status = response.status;
    error.code = payload.code || 'API_ERROR';
    throw error;
  }

  return payload.data !== undefined ? payload.data : payload;
}

function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '' && val !== 'all') {
      searchParams.set(key, String(val));
    }
  });
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

function filterFallbackProducts(params = {}) {
  let list = [...FALLBACK_PRODUCTS];
  if (params.category && params.category !== 'all') {
    const cat = String(params.category).toLowerCase();
    list = list.filter(
      (p) => p.categorySlug.toLowerCase() === cat || p.category.toLowerCase() === cat
    );
  }
  if (params.search) {
    const q = String(params.search).toLowerCase().trim();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.originRegion.toLowerCase().includes(q) ||
        p.weavingType.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }
  if (params.sort === 'price_asc') list.sort((a, b) => a.price - b.price);
  else if (params.sort === 'price_desc') list.sort((a, b) => b.price - a.price);
  else if (params.sort === 'name_asc') list.sort((a, b) => a.name.localeCompare(b.name));
  else if (params.sort === 'newest') list.sort((a, b) => b.id - a.id);
  return list;
}

export const API = {
  isFallbackMode() {
    return usingFallbackCatalog;
  },

  auth: {
    login(credentials) {
      return request('/auth/login', {
        method: 'POST',
        autoIdempotent: false,
        body: JSON.stringify(credentials),
      });
    },
    register(userData, idempotencyKey) {
      return request('/auth/register', {
        method: 'POST',
        idempotencyKey,
        body: JSON.stringify(userData),
      });
    },
    me() {
      return request('/auth/me');
    },
    updateProfile(profileData) {
      return request('/auth/me', {
        method: 'PUT',
        body: JSON.stringify(profileData),
      });
    },
  },

  catalog: {
    async getCategories() {
      try {
        const data = await request('/categories');
        usingFallbackCatalog = false;
        return data;
      } catch {
        usingFallbackCatalog = true;
        return FALLBACK_CATEGORIES;
      }
    },
    async getProducts(params = {}) {
      try {
        const data = await request(`/products${buildQueryString(params)}`);
        usingFallbackCatalog = false;
        return data;
      } catch {
        usingFallbackCatalog = true;
        return filterFallbackProducts(params);
      }
    },
    async getProductDetail(identifier) {
      try {
        const data = await request(`/products/${encodeURIComponent(identifier)}`);
        usingFallbackCatalog = false;
        return data;
      } catch {
        usingFallbackCatalog = true;
        const product = FALLBACK_PRODUCTS.find(
          (p) =>
            String(p.id) === String(identifier) ||
            p.slug === identifier ||
            p.sku === identifier
        );
        if (!product) {
          const lang = localStorage.getItem(STORAGE_KEYS.LANG) || 'id';
          throw new Error(lang === 'en' ? 'Product not found.' : 'Produk tidak ditemukan.');
        }
        const relatedProducts = FALLBACK_PRODUCTS.filter(
          (p) => p.categorySlug === product.categorySlug && p.id !== product.id
        ).slice(0, 4);
        return { product, relatedProducts };
      }
    },
    getVouchers() {
      return request('/vouchers');
    },
    validateVoucher(code, subtotal) {
      return request('/vouchers/validate', {
        method: 'POST',
        autoIdempotent: false,
        body: JSON.stringify({ code, subtotal }),
      });
    },
  },

  orders: {
    checkout(payload, idempotencyKey) {
      return request('/orders/checkout', {
        method: 'POST',
        idempotencyKey: idempotencyKey || createIdempotencyKey('checkout'),
        body: JSON.stringify(payload),
      });
    },
    myOrders() {
      return request('/orders/my-orders');
    },
    detail(orderId) {
      return request(`/orders/${encodeURIComponent(orderId)}`);
    },
    pay(orderId, idempotencyKey) {
      return request(`/orders/${encodeURIComponent(orderId)}/pay`, {
        method: 'POST',
        idempotencyKey: idempotencyKey || createIdempotencyKey(`pay-${orderId}`),
      });
    },
    confirmDelivery(orderId, idempotencyKey) {
      return request(`/orders/${encodeURIComponent(orderId)}/confirm-delivery`, {
        method: 'POST',
        idempotencyKey: idempotencyKey || createIdempotencyKey(`deliver-${orderId}`),
      });
    },
    cancel(orderId, idempotencyKey) {
      return request(`/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
        idempotencyKey: idempotencyKey || createIdempotencyKey(`cancel-${orderId}`),
      });
    },
  },

  payments: {
    createSnapSession(orderId, idempotencyKey) {
      return request(`/payments/snap/${encodeURIComponent(orderId)}`, {
        method: 'POST',
        idempotencyKey: idempotencyKey || createIdempotencyKey(`snap-${orderId}`),
      });
    },
    simulate(orderId, payload, idempotencyKey) {
      return request(`/payments/simulate/${encodeURIComponent(orderId)}`, {
        method: 'POST',
        idempotencyKey: idempotencyKey || createIdempotencyKey(`sim-${orderId}-${payload?.action || 'act'}`),
        body: JSON.stringify(payload),
      });
    },
  },

  shipping: {
    track(code) {
      return request(`/shipping/track/${encodeURIComponent(code)}`);
    },
    simulateStep(orderId, idempotencyKey) {
      return request(`/shipping/${encodeURIComponent(orderId)}/simulate-step`, {
        method: 'POST',
        idempotencyKey: idempotencyKey || createIdempotencyKey(`ship-${orderId}`),
      });
    },
  },

  admin: {
    overview() {
      return request('/admin/overview');
    },
    allProducts(params = {}) {
      return request(`/products/all${buildQueryString(params)}`);
    },
    createProduct(data, idempotencyKey) {
      return request('/products', {
        method: 'POST',
        idempotencyKey: idempotencyKey || createIdempotencyKey('admin-prod'),
        body: JSON.stringify(data),
      });
    },
    updateProduct(id, data) {
      return request(`/products/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },
    deleteProduct(id) {
      return request(`/products/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    },
    allOrders(params = {}) {
      return request(`/orders${buildQueryString(params)}`);
    },
    updateOrderStatus(id, data) {
      return request(`/orders/${encodeURIComponent(id)}/status`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },
    users() {
      return request('/admin/users');
    },
  },
};
