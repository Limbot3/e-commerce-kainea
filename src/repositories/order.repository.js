const db = require('../config/database');

function hydrateOrderRow(row, items = []) {
  if (!row) return null;
  return {
    id: Number(row.id),
    orderNumber: row.order_number,
    userId: Number(row.user_id),
    fullname: row.recipient_name,
    recipientName: row.recipient_name,
    email: row.recipient_email,
    recipientEmail: row.recipient_email,
    phone: row.recipient_phone || '',
    deliveryMethod: row.delivery_method,
    shippingAddress: row.shipping_address || '',
    shippingCity: row.shipping_city || '',
    shippingPostalCode: row.shipping_postal_code || '',
    courier: row.courier_name || 'Pickup',
    trackingNumber: row.tracking_number || null,
    shippingCost: Number(row.shipping_cost || 0),
    subtotal: Number(row.subtotal),
    discountAmount: Number(row.discount_amount || 0),
    voucherCode: row.voucher_code || null,
    totalSummary: Number(row.grand_total),
    grandTotal: Number(row.grand_total),
    paymentMethod: row.payment_method,
    paymentStatus: row.payment_status,
    shippingStatus: row.shipping_status,
    notes: row.notes || '',
    paidAt: row.paid_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: items.map((item) => ({
      id: Number(item.id),
      productId: item.product_id ? Number(item.product_id) : null,
      name: item.product_name,
      sku: item.product_sku,
      image: item.product_image || 'assets/images/models/1.jpg',
      size: item.selected_size || 'All Size',
      unitPrice: Number(item.unit_price),
      quantity: Number(item.quantity),
      lineTotal: Number(item.line_total),
    })),
  };
}

const orderRepository = {
  async createOrderHeader(orderData, executor = db) {
    const res = await executor.run(
      `INSERT INTO orders (
        order_number, user_id, recipient_name, recipient_email, recipient_phone,
        delivery_method, shipping_address, shipping_city, shipping_postal_code,
        courier_name, shipping_cost, subtotal, discount_amount, voucher_code,
        grand_total, payment_method, payment_status, shipping_status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderData.orderNumber,
        orderData.userId,
        orderData.recipientName,
        orderData.recipientEmail,
        orderData.recipientPhone,
        orderData.deliveryMethod,
        orderData.shippingAddress,
        orderData.shippingCity,
        orderData.shippingPostalCode,
        orderData.courierName,
        orderData.shippingCost,
        orderData.subtotal,
        orderData.discountAmount,
        orderData.voucherCode,
        orderData.grandTotal,
        orderData.paymentMethod,
        orderData.paymentStatus || 'Pending',
        orderData.shippingStatus || 'Pending',
        orderData.notes || null,
      ]
    );
    return res.insertId;
  },

  async createOrderItem(itemData, executor = db) {
    return executor.run(
      `INSERT INTO order_items (
        order_id, product_id, product_name, product_sku, product_image,
        selected_size, unit_price, quantity, line_total
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        itemData.orderId,
        itemData.productId,
        itemData.productName,
        itemData.productSku,
        itemData.productImage,
        itemData.selectedSize,
        itemData.unitPrice,
        itemData.quantity,
        itemData.lineTotal,
      ]
    );
  },

  async findItemsByOrderIds(orderIds, executor = db) {
    if (!orderIds || orderIds.length === 0) return new Map();
    const placeholders = orderIds.map(() => '?').join(', ');
    const rows = await executor.query(
      `SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`,
      orderIds
    );
    const grouped = new Map();
    for (const row of rows) {
      const key = Number(row.order_id);
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(row);
    }
    return grouped;
  },

  async findById(idOrOrderNumber, executor = db) {
    const isNumeric = /^\d+$/.test(String(idOrOrderNumber));
    const row = await executor.get(
      `SELECT * FROM orders WHERE ${isNumeric ? 'id = ?' : '(order_number = ? OR tracking_number = ?)'}`,
      isNumeric ? [Number(idOrOrderNumber)] : [idOrOrderNumber, idOrOrderNumber]
    );
    if (!row) return null;
    const itemsMap = await this.findItemsByOrderIds([Number(row.id)], executor);
    const events = await this.findEventsByOrderId(Number(row.id), executor);
    return {
      ...hydrateOrderRow(row, itemsMap.get(Number(row.id)) || []),
      trackingEvents: events,
    };
  },

  async addShipmentEvent(
    { orderId, stageCode, title, description, location, courierNote = null },
    executor = db
  ) {
    return executor.run(
      `INSERT INTO shipment_events (order_id, stage_code, title, description, location, courier_note)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [orderId, stageCode, title, description, location, courierNote]
    );
  },

  async findEventsByOrderId(orderId, executor = db) {
    const rows = await executor.query(
      'SELECT * FROM shipment_events WHERE order_id = ? ORDER BY id ASC',
      [orderId]
    );
    return rows.map((e) => ({
      id: Number(e.id),
      orderId: Number(e.order_id),
      stageCode: e.stage_code,
      title: e.title,
      description: e.description,
      location: e.location,
      courierNote: e.courier_note || null,
      createdAt: e.created_at,
    }));
  },

  async findByUserId(userId, executor = db) {
    const rows = await executor.query(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC',
      [userId]
    );
    const itemsMap = await this.findItemsByOrderIds(
      rows.map((r) => Number(r.id)),
      executor
    );
    return rows.map((r) => hydrateOrderRow(r, itemsMap.get(Number(r.id)) || []));
  },

  async findAll(filters = {}, executor = db) {
    const conditions = [];
    const params = [];

    if (filters.paymentStatus && filters.paymentStatus !== 'all') {
      conditions.push('payment_status = ?');
      params.push(filters.paymentStatus);
    }
    if (filters.shippingStatus && filters.shippingStatus !== 'all') {
      conditions.push('shipping_status = ?');
      params.push(filters.shippingStatus);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await executor.query(
      `SELECT * FROM orders ${whereClause} ORDER BY id DESC`,
      params
    );
    const itemsMap = await this.findItemsByOrderIds(
      rows.map((r) => Number(r.id)),
      executor
    );
    return rows.map((r) => hydrateOrderRow(r, itemsMap.get(Number(r.id)) || []));
  },

  async updateStatuses(id, { paymentStatus, shippingStatus, paidAt, trackingNumber }, executor = db) {
    const sets = ['updated_at = CURRENT_TIMESTAMP'];
    const params = [];

    if (paymentStatus) {
      sets.push('payment_status = ?');
      params.push(paymentStatus);
    }
    if (shippingStatus) {
      sets.push('shipping_status = ?');
      params.push(shippingStatus);
    }
    if (trackingNumber !== undefined) {
      sets.push('tracking_number = ?');
      params.push(trackingNumber);
    }
    if (paidAt !== undefined) {
      if (paidAt === 'NOW') {
        sets.push('paid_at = CURRENT_TIMESTAMP');
      } else {
        sets.push('paid_at = ?');
        params.push(paidAt);
      }
    }

    params.push(id);
    await executor.run(`UPDATE orders SET ${sets.join(', ')} WHERE id = ?`, params);
    return this.findById(id, executor);
  },

  async getDashboardMetrics(executor = db) {
    const orderStats = await executor.get(
      `SELECT
        COUNT(*) AS totalOrders,
        COALESCE(SUM(CASE WHEN payment_status = 'Paid' THEN grand_total ELSE 0 END), 0) AS totalRevenue,
        COUNT(CASE WHEN payment_status = 'Pending' THEN 1 END) AS pendingPayments,
        COUNT(CASE WHEN shipping_status IN ('Pending', 'Processing') AND payment_status = 'Paid' THEN 1 END) AS ordersToShip
       FROM orders`
    );

    const productStats = await executor.get(
      `SELECT
        COUNT(*) AS totalProducts,
        COUNT(CASE WHEN status = 'active' THEN 1 END) AS activeProducts,
        COUNT(CASE WHEN stock <= 5 AND status = 'active' THEN 1 END) AS lowStockProducts
       FROM products`
    );

    const userStats = await executor.get(
      `SELECT
        COUNT(*) AS totalUsers,
        COUNT(CASE WHEN role = 'customer' THEN 1 END) AS totalCustomers
       FROM users`
    );

    return {
      totalOrders: Number(orderStats?.totalOrders || 0),
      totalRevenue: Number(orderStats?.totalRevenue || 0),
      pendingPayments: Number(orderStats?.pendingPayments || 0),
      ordersToShip: Number(orderStats?.ordersToShip || 0),
      totalProducts: Number(productStats?.totalProducts || 0),
      activeProducts: Number(productStats?.activeProducts || 0),
      lowStockProducts: Number(productStats?.lowStockProducts || 0),
      totalUsers: Number(userStats?.totalUsers || 0),
      totalCustomers: Number(userStats?.totalCustomers || 0),
    };
  },
};

module.exports = orderRepository;
