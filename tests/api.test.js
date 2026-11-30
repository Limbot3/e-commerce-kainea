process.env.DB_DRIVER = 'sqlite';
process.env.SQLITE_DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { Duplex } = require('node:stream');

const db = require('../src/config/database');
const createApp = require('../src/app');

let app;

/**
 * Dispatches an in-memory HTTP request through the full Express middleware & router stack
 * without requiring network socket binding.
 */
function injectRequest(expressApp, { method = 'GET', url = '/', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const mockSocket = new Duplex({
      read() {},
      write(_chunk, _enc, cb) {
        cb();
      },
    });
    mockSocket.remoteAddress = '127.0.0.1';

    const req = new http.IncomingMessage(mockSocket);
    req.method = method.toUpperCase();
    req.url = url;
    req.headers = { host: 'localhost:8080', ...headers };

    const bodyString = body !== null ? JSON.stringify(body) : null;
    if (bodyString !== null) {
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = String(Buffer.byteLength(bodyString));
    }

    const res = new http.ServerResponse(req);
    const chunks = [];

    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return origWrite(chunk, encoding, cb);
    };

    res.end = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      origEnd(chunk, encoding, cb);

      const rawText = Buffer.concat(chunks).toString('utf8');
      let json = null;
      try {
        json = JSON.parse(rawText);
      } catch {
        json = null;
      }

      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        text: rawText,
        body: json,
      });
    };

    expressApp.handle(req, res, reject);

    process.nextTick(() => {
      if (bodyString !== null) {
        req.push(bodyString);
      }
      req.push(null);
    });
  });
}

test.before(async () => {
  await db.init();
  app = createApp();
});

test.after(async () => {
  await db.close();
});

test('1. Health & Seeded Catalog Endpoints return normalized categories and 14 curated products', async () => {
  const health = await injectRequest(app, { url: '/api/health' });
  assert.equal(health.status, 200);
  assert.equal(health.body.success, true);
  assert.equal(health.body.databaseDriver, 'sqlite');

  const cats = await injectRequest(app, { url: '/api/categories' });
  assert.equal(cats.status, 200);
  assert.equal(cats.body.data.length, 3);

  const prods = await injectRequest(app, { url: '/api/products' });
  assert.equal(prods.status, 200);
  assert.equal(prods.body.data.length, 14);

  const menProds = await injectRequest(app, { url: '/api/products?category=men&sort=price_asc' });
  assert.equal(menProds.status, 200);
  assert.equal(menProds.body.data.length, 5);
  assert.ok(menProds.body.data[0].price <= menProds.body.data[1].price);

  const detail = await injectRequest(app, { url: '/api/products/helong-bustier-gown' });
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.product.sku, 'KNA-WMN-001');
  assert.ok(detail.body.data.relatedProducts.length > 0);
});

test('2. Authentication & RBAC enforce role separation between Customer and Admin', async () => {
  // Register new customer
  const reg = await injectRequest(app, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Raka Pratama',
      email: 'raka@example.com',
      phone: '081122334455',
      password: 'Password123!',
    },
  });
  assert.equal(reg.status, 201);
  assert.ok(reg.body.token);
  assert.equal(reg.body.user.role, 'customer');

  const customerToken = reg.body.token;

  // Duplicate email rejected with 409
  const dup = await injectRequest(app, {
    method: 'POST',
    url: '/api/auth/register',
    body: {
      name: 'Raka Dup',
      email: 'raka@example.com',
      password: 'Password123!',
    },
  });
  assert.equal(dup.status, 409);

  // Customer blocked from Admin Overview (403 Forbidden)
  const forbidden = await injectRequest(app, {
    url: '/api/admin/overview',
    headers: { authorization: `Bearer ${customerToken}` },
  });
  assert.equal(forbidden.status, 403);

  // Admin login succeeds and accesses Admin Overview
  const adminLogin = await injectRequest(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'admin@kainea.id', password: 'Admin123!' },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.body.user.role, 'admin');

  const overview = await injectRequest(app, {
    url: '/api/admin/overview',
    headers: { authorization: `Bearer ${adminLogin.body.token}` },
  });
  assert.equal(overview.status, 200);
  assert.ok(overview.body.data.metrics.totalProducts >= 14);
});

test('3. Admin Product CRUD creates, updates, and removes catalog items', async () => {
  const adminLogin = await injectRequest(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'admin@kainea.id', password: 'Admin123!' },
  });
  const adminToken = adminLogin.body.token;

  const created = await injectRequest(app, {
    method: 'POST',
    url: '/api/products',
    headers: { authorization: `Bearer ${adminToken}` },
    body: {
      name: 'Manggarai Songket Scarf',
      category: 'accessories',
      price: 780000,
      stock: 10,
      originRegion: 'Manggarai, NTT',
      weavingType: 'Tenun Songket Manggarai',
      sizes: ['All Size'],
      description: 'Selendang tenun songket hitam berbenang emas.',
    },
  });
  assert.equal(created.status, 201);
  const newId = created.body.data.id;

  const updated = await injectRequest(app, {
    method: 'PUT',
    url: `/api/products/${newId}`,
    headers: { authorization: `Bearer ${adminToken}` },
    body: { price: 820000, stock: 12 },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.price, 820000);
  assert.equal(updated.body.data.stock, 12);

  const deleted = await injectRequest(app, {
    method: 'DELETE',
    url: `/api/products/${newId}`,
    headers: { authorization: `Bearer ${adminToken}` },
  });
  assert.equal(deleted.status, 200);
});

test('4. Transactional Checkout verifies prices, applies voucher, deducts stock, and restores stock on cancel', async () => {
  const custLogin = await injectRequest(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'customer@kainea.id', password: 'Customer123!' },
  });
  const custToken = custLogin.body.token;

  const adminLogin = await injectRequest(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'admin@kainea.id', password: 'Admin123!' },
  });
  const adminToken = adminLogin.body.token;

  // Check initial stock of product #2 (Lamaholot Open-Back Set, Rp 1,650,000, stock 6)
  const beforeDetail = await injectRequest(app, { url: '/api/products/2' });
  const initialStock = beforeDetail.body.data.product.stock;

  // Place pending order with voucher KAINEA10 (10% of 1,650,000 = 165,000) + JNE Reguler (15,000)
  const checkoutRes = await injectRequest(app, {
    method: 'POST',
    url: '/api/orders/checkout',
    headers: { authorization: `Bearer ${custToken}` },
    body: {
      cartItems: [{ id: 2, quantity: 1, size: 'M', price: 1 }], // Forged client price Rp 1 must be ignored by server!
      recipientName: 'Nadia Larasati',
      phone: '081398765432',
      deliveryMethod: 'Delivery',
      shippingAddress: 'Jl. Senopati No. 42',
      shippingCity: 'Jakarta Selatan',
      shippingPostalCode: '12190',
      courier: 'JNE Reguler',
      voucherCode: 'KAINEA10',
      paymentMethod: 'QRIS',
      simulateInstantPayment: false,
    },
  });

  assert.equal(checkoutRes.status, 201);
  const order = checkoutRes.body.data;
  assert.equal(order.subtotal, 1650000);
  assert.equal(order.discountAmount, 165000);
  assert.equal(order.shippingCost, 15000);
  assert.equal(order.grandTotal, 1500000);
  assert.equal(order.paymentStatus, 'Pending');

  // Verify stock was atomically decremented by 1
  const midDetail = await injectRequest(app, { url: '/api/products/2' });
  assert.equal(midDetail.body.data.product.stock, initialStock - 1);

  // Customer pays -> Admin marks Shipped -> Customer confirms Delivered
  const paidRes = await injectRequest(app, {
    method: 'POST',
    url: `/api/orders/${order.id}/pay`,
    headers: { authorization: `Bearer ${custToken}` },
  });
  assert.equal(paidRes.status, 200);
  assert.equal(paidRes.body.data.paymentStatus, 'Paid');
  assert.equal(paidRes.body.data.shippingStatus, 'Processing');

  const shipRes = await injectRequest(app, {
    method: 'PUT',
    url: `/api/orders/${order.id}/status`,
    headers: { authorization: `Bearer ${adminToken}` },
    body: { shippingStatus: 'Shipped' },
  });
  assert.equal(shipRes.status, 200);
  assert.equal(shipRes.body.data.shippingStatus, 'Shipped');

  const deliveredRes = await injectRequest(app, {
    method: 'POST',
    url: `/api/orders/${order.id}/confirm-delivery`,
    headers: { authorization: `Bearer ${custToken}` },
  });
  assert.equal(deliveredRes.status, 200);
  assert.equal(deliveredRes.body.data.shippingStatus, 'Delivered');

  // Place a second unpaid order and cancel it -> verify stock is restored!
  const secondOrder = await injectRequest(app, {
    method: 'POST',
    url: '/api/orders/checkout',
    headers: { authorization: `Bearer ${custToken}` },
    body: {
      cartItems: [{ id: 2, quantity: 2, size: 'S' }],
      deliveryMethod: 'Pickup',
      paymentMethod: 'BCA Virtual Account',
      simulateInstantPayment: false,
    },
  });
  assert.equal(secondOrder.status, 201);

  const afterSecondStock = await injectRequest(app, { url: '/api/products/2' });
  assert.equal(afterSecondStock.body.data.product.stock, initialStock - 3);

  const cancelRes = await injectRequest(app, {
    method: 'POST',
    url: `/api/orders/${secondOrder.body.data.id}/cancel`,
    headers: { authorization: `Bearer ${custToken}` },
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.body.data.shippingStatus, 'Cancelled');

  const restoredDetail = await injectRequest(app, { url: '/api/products/2' });
  assert.equal(restoredDetail.body.data.product.stock, initialStock - 1);
});

test('5. Snap Payment Gateway Simulator generates real QRIS image and verifies SHA-512 webhook signature', async () => {
  const custLogin = await injectRequest(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'customer@kainea.id', password: 'Customer123!' },
  });
  const custToken = custLogin.body.token;

  // Create order using retention promo code STAY15 (15% off Rp 1,850,000 = Rp 277,500)
  const orderRes = await injectRequest(app, {
    method: 'POST',
    url: '/api/orders/checkout',
    headers: { authorization: `Bearer ${custToken}` },
    body: {
      cartItems: [{ id: 1, quantity: 1, size: 'M' }],
      deliveryMethod: 'Pickup',
      voucherCode: 'STAY15',
      paymentMethod: 'QRIS',
      simulateInstantPayment: false,
    },
  });
  assert.equal(orderRes.status, 201);
  assert.equal(orderRes.body.data.discountAmount, 277500);
  const order = orderRes.body.data;

  // Generate Snap Payment Session (real QRIS DataURL + Virtual Accounts)
  const snapRes = await injectRequest(app, {
    method: 'POST',
    url: `/api/payments/snap/${order.id}`,
    headers: { authorization: `Bearer ${custToken}` },
  });
  assert.equal(snapRes.status, 200);
  assert.ok(snapRes.body.data.snapToken);
  assert.ok(snapRes.body.data.channels.qris.qrDataUrl.startsWith('data:image/png;base64,'));
  assert.ok(snapRes.body.data.channels.virtualAccounts.BCA);

  // Forged webhook signature must be rejected with 403
  const forgedWebhook = await injectRequest(app, {
    method: 'POST',
    url: '/api/payments/webhook',
    body: {
      order_id: order.orderNumber,
      status_code: '200',
      gross_amount: String(order.grandTotal),
      transaction_status: 'settlement',
      signature_key: '0000invalid',
    },
  });
  assert.equal(forgedWebhook.status, 403);

  // Simulator settlement dispatches signed SHA-512 webhook and settles order
  const settled = await injectRequest(app, {
    method: 'POST',
    url: `/api/payments/simulate/${order.id}`,
    headers: { authorization: `Bearer ${custToken}` },
    body: { action: 'settlement', channel: 'QRIS' },
  });
  assert.equal(settled.status, 200);
  assert.equal(settled.body.data.paymentStatus, 'Paid');
  assert.equal(settled.body.data.shippingStatus, 'Processing');
});

test('6. Live Shipment & Courier Tracking Simulator generates resi and advances checkpoints to Delivered', async () => {
  const custLogin = await injectRequest(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'customer@kainea.id', password: 'Customer123!' },
  });
  const custToken = custLogin.body.token;

  const checkoutRes = await injectRequest(app, {
    method: 'POST',
    url: '/api/orders/checkout',
    headers: { authorization: `Bearer ${custToken}` },
    body: {
      cartItems: [{ id: 5, quantity: 1, size: 'L' }],
      recipientName: 'Budi Santoso',
      phone: '081199887766',
      deliveryMethod: 'Delivery',
      shippingAddress: 'Jl. Diponegoro No. 10',
      shippingCity: 'Bandung',
      shippingPostalCode: '40115',
      courier: 'JNE Reguler',
      paymentMethod: 'QRIS',
      simulateInstantPayment: true,
    },
  });
  assert.equal(checkoutRes.status, 201);
  const order = checkoutRes.body.data;

  // Step 1: Manifested & Resi Issued (JNE-...)
  const step1 = await injectRequest(app, {
    method: 'POST',
    url: `/api/shipping/${order.id}/simulate-step`,
    headers: { authorization: `Bearer ${custToken}` },
  });
  assert.equal(step1.status, 200);
  assert.ok(step1.body.data.trackingNumber.startsWith('JNE-'));
  assert.equal(step1.body.data.shippingStatus, 'Shipped');

  // Public lookup by generated courier resi works without login
  const byResi = await injectRequest(app, {
    url: `/api/shipping/track/${step1.body.data.trackingNumber}`,
  });
  assert.equal(byResi.status, 200);
  assert.equal(byResi.body.data.orderNumber, order.orderNumber);

  // Advance remaining checkpoints: IN_TRANSIT -> OUT_FOR_DELIVERY -> DELIVERED
  await injectRequest(app, {
    method: 'POST',
    url: `/api/shipping/${order.id}/simulate-step`,
    headers: { authorization: `Bearer ${custToken}` },
  });
  await injectRequest(app, {
    method: 'POST',
    url: `/api/shipping/${order.id}/simulate-step`,
    headers: { authorization: `Bearer ${custToken}` },
  });
  const finalStep = await injectRequest(app, {
    method: 'POST',
    url: `/api/shipping/${order.id}/simulate-step`,
    headers: { authorization: `Bearer ${custToken}` },
  });
  assert.equal(finalStep.status, 200);
  assert.equal(finalStep.body.data.shippingStatus, 'Delivered');
  assert.equal(finalStep.body.data.canSimulateNext, false);
});

test('7. Idempotency-Key deduplicates checkout retries, prevents double stock deduction, and rejects payload conflicts', async () => {
  const custLogin = await injectRequest(app, {
    method: 'POST',
    url: '/api/auth/login',
    body: { email: 'customer@kainea.id', password: 'Customer123!' },
  });
  const custToken = custLogin.body.token;

  const beforeProd = await injectRequest(app, { url: '/api/products/13' });
  const initialStock = beforeProd.body.data.product.stock;

  const idemKey = 'test-checkout-idem-key-001';
  const payload = {
    cartItems: [{ id: 13, quantity: 2, size: 'All Size' }],
    recipientName: 'Nadia Larasati',
    phone: '081398765432',
    deliveryMethod: 'Pickup',
    paymentMethod: 'QRIS',
  };

  // First execution creates order & deducts stock once
  const firstRes = await injectRequest(app, {
    method: 'POST',
    url: '/api/orders/checkout',
    headers: {
      authorization: `Bearer ${custToken}`,
      'idempotency-key': idemKey,
    },
    body: payload,
  });
  assert.equal(firstRes.status, 201);
  assert.equal(firstRes.headers['x-idempotent-replay'], 'false');

  // Second execution with SAME Idempotency-Key & SAME payload replays exact order without deducting stock again
  const replayRes = await injectRequest(app, {
    method: 'POST',
    url: '/api/orders/checkout',
    headers: {
      authorization: `Bearer ${custToken}`,
      'idempotency-key': idemKey,
    },
    body: payload,
  });
  assert.equal(replayRes.status, 201);
  assert.equal(replayRes.headers['x-idempotent-replay'], 'true');
  assert.equal(replayRes.body.data.id, firstRes.body.data.id);
  assert.equal(replayRes.body.data.orderNumber, firstRes.body.data.orderNumber);

  const afterProd = await injectRequest(app, { url: '/api/products/13' });
  assert.equal(afterProd.body.data.product.stock, initialStock - 2);

  // Reusing SAME Idempotency-Key with DIFFERENT payload is rejected with 422
  const conflictRes = await injectRequest(app, {
    method: 'POST',
    url: '/api/orders/checkout',
    headers: {
      authorization: `Bearer ${custToken}`,
      'idempotency-key': idemKey,
    },
    body: {
      ...payload,
      cartItems: [{ id: 13, quantity: 3, size: 'All Size' }],
    },
  });
  assert.equal(conflictRes.status, 422);
  assert.equal(conflictRes.body.code, 'IDEMPOTENCY_KEY_CONFLICT');
});

test('8. Bilingual API Localization returns English messages when Accept-Language: en is provided', async () => {
  const unauthId = await injectRequest(app, {
    method: 'GET',
    url: '/api/orders/my-orders',
    headers: { 'accept-language': 'id' },
  });
  assert.equal(unauthId.status, 401);
  assert.match(unauthId.body.message, /Autentikasi diperlukan/);

  const unauthEn = await injectRequest(app, {
    method: 'GET',
    url: '/api/orders/my-orders',
    headers: { 'accept-language': 'en' },
  });
  assert.equal(unauthEn.status, 401);
  assert.match(unauthEn.body.message, /Authentication required/);
});
