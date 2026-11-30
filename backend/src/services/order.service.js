const db = require('../config/database');
const orderRepository = require('../repositories/order.repository');
const productRepository = require('../repositories/product.repository');
const userRepository = require('../repositories/user.repository');
const voucherService = require('./voucher.service');
const { AppError } = require('../utils/response');

const COURIER_RATES = {
  'JNE Reguler': 15000,
  'SiCepat BEST': 20000,
  'GoSend Same Day': 40000,
  Pickup: 0,
};

function generateOrderNumber() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `KNA-${y}${m}${d}-${rand}`;
}

const orderService = {
  async checkout(userId, payload) {
    const items = Array.isArray(payload.cartItems || payload.items)
      ? payload.cartItems || payload.items
      : [];

    if (items.length === 0) {
      throw new AppError('Keranjang belanja tidak boleh kosong.', 400, 'EMPTY_CART');
    }

    const deliveryMethod = payload.deliveryMethod === 'Pickup' ? 'Pickup' : 'Delivery';
    const paymentMethod = String(payload.paymentMethod || '').trim();
    if (!paymentMethod) {
      throw new AppError('Metode pembayaran wajib dipilih.', 400, 'PAYMENT_METHOD_REQUIRED');
    }

    let courierName = 'Pickup';
    let shippingCost = 0;
    let shippingAddress = 'KAINÈA Atelier Boutique Pickup - Jakarta Selatan';

    if (deliveryMethod === 'Delivery') {
      shippingAddress = String(payload.shippingAddress || '').trim();
      if (!shippingAddress) {
        throw new AppError('Alamat lengkap pengiriman wajib diisi.', 400, 'ADDRESS_REQUIRED');
      }
      courierName = payload.courier || 'JNE Reguler';
      shippingCost =
        COURIER_RATES[courierName] !== undefined
          ? COURIER_RATES[courierName]
          : Math.max(0, Number(payload.shippingCost || 15000));
    }

    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError('Sesi pengguna tidak valid.', 401, 'USER_NOT_FOUND');
    }

    return db.transaction(async (tx) => {
      let subtotal = 0;
      const verifiedItems = [];

      for (const rawItem of items) {
        const quantity = Number.parseInt(rawItem.quantity, 10);
        if (!Number.isFinite(quantity) || quantity < 1) {
          throw new AppError('Jumlah kuantitas produk tidak valid.', 400, 'INVALID_QUANTITY');
        }

        const product = await productRepository.findByIdOrSlug(rawItem.productId || rawItem.id, tx);
        if (!product || product.status !== 'active') {
          throw new AppError(
            `Produk "${rawItem.name || rawItem.id}" tidak tersedia saat ini.`,
            400,
            'PRODUCT_UNAVAILABLE'
          );
        }

        const deducted = await productRepository.decrementStock(product.id, quantity, tx);
        if (!deducted) {
          throw new AppError(
            `Stok produk "${product.name}" tidak mencukupi (tersisa ${product.stock}).`,
            409,
            'INSUFFICIENT_STOCK'
          );
        }

        const selectedSize = String(rawItem.size || product.sizes[0] || 'All Size');
        const lineTotal = product.price * quantity;
        subtotal += lineTotal;

        verifiedItems.push({
          productId: product.id,
          productName: product.name,
          productSku: product.sku,
          productImage: product.image,
          selectedSize,
          unitPrice: product.price,
          quantity,
          lineTotal,
        });
      }

      let discountAmount = 0;
      let appliedVoucherCode = null;
      if (payload.voucherCode && String(payload.voucherCode).trim()) {
        const voucherResult = await voucherService.validateVoucher(payload.voucherCode, subtotal, tx);
        discountAmount = voucherResult.discountAmount;
        appliedVoucherCode = voucherResult.code;
      }

      const grandTotal = Math.max(0, subtotal - discountAmount + shippingCost);
      let orderNumber = generateOrderNumber();
      while (await orderRepository.findById(orderNumber, tx)) {
        orderNumber = generateOrderNumber();
      }

      const payImmediately = Boolean(payload.simulateInstantPayment);
      const paymentStatus = payImmediately ? 'Paid' : 'Pending';
      const shippingStatus = payImmediately ? 'Processing' : 'Pending';

      const orderId = await orderRepository.createOrderHeader(
        {
          orderNumber,
          userId: user.id,
          recipientName: String(payload.fullname || payload.recipientName || user.name).trim(),
          recipientEmail: String(payload.email || payload.recipientEmail || user.email).trim(),
          recipientPhone: String(payload.phone || user.phone || '').trim() || null,
          deliveryMethod,
          shippingAddress,
          shippingCity: String(payload.shippingCity || user.city || '').trim() || null,
          shippingPostalCode: String(payload.shippingPostalCode || user.postalCode || '').trim() || null,
          courierName,
          shippingCost,
          subtotal,
          discountAmount,
          voucherCode: appliedVoucherCode,
          grandTotal,
          paymentMethod,
          paymentStatus,
          shippingStatus,
          notes: payload.notes ? String(payload.notes).trim() : null,
        },
        tx
      );

      if (payImmediately) {
        await orderRepository.updateStatuses(orderId, { paidAt: 'NOW' }, tx);
      }

      for (const item of verifiedItems) {
        await orderRepository.createOrderItem({ orderId, ...item }, tx);
      }

      await orderRepository.addShipmentEvent(
        {
          orderId,
          stageCode: 'ORDER_CREATED',
          title: 'Pesanan Berhasil Dibuat',
          description: `Pesanan ${orderNumber} telah tercatat. Silakan selesaikan pembayaran agar pesanan segera diproses.`,
          location: 'Sistem Online KAINÈA',
        },
        tx
      );

      if (payImmediately) {
        await orderRepository.addShipmentEvent(
          {
            orderId,
            stageCode: 'PAYMENT_CONFIRMED',
            title: 'Pembayaran Diterima & Sedang Dikemas',
            description:
              'Pembayaran telah terverifikasi lunas. Tim KAINÈA Atelier sedang menyiapkan dan mengemas produk Anda.',
            location: 'KAINÈA Atelier, Kemang - Jakarta Selatan',
          },
          tx
        );
      }

      return orderRepository.findById(orderId, tx);
    });
  },

  async listMyOrders(userId) {
    return orderRepository.findByUserId(userId);
  },

  async getOrderDetail(orderIdOrNumber, requester) {
    const order = await orderRepository.findById(orderIdOrNumber);
    if (!order) {
      throw new AppError('Pesanan tidak ditemukan.', 404, 'ORDER_NOT_FOUND');
    }
    if (requester.role !== 'admin' && order.userId !== requester.id) {
      throw new AppError('Anda tidak memiliki akses ke pesanan ini.', 403, 'FORBIDDEN');
    }
    return order;
  },

  async confirmPayment(orderId, requester) {
    const order = await this.getOrderDetail(orderId, requester);
    if (order.paymentStatus === 'Paid') {
      return order;
    }
    if (order.shippingStatus === 'Cancelled') {
      throw new AppError('Pesanan yang telah dibatalkan tidak dapat dibayar.', 400, 'ORDER_CANCELLED');
    }

    return orderRepository.updateStatuses(order.id, {
      paymentStatus: 'Paid',
      shippingStatus: order.shippingStatus === 'Pending' ? 'Processing' : order.shippingStatus,
      paidAt: 'NOW',
    });
  },

  async confirmDeliveryByCustomer(orderId, requester) {
    const order = await this.getOrderDetail(orderId, requester);
    if (order.shippingStatus !== 'Shipped') {
      throw new AppError(
        'Hanya pesanan berstatus dikirim (Shipped) yang dapat dikonfirmasi selesai.',
        400,
        'INVALID_ORDER_STATE'
      );
    }
    await orderRepository.addShipmentEvent({
      orderId: order.id,
      stageCode: 'DELIVERED',
      title: 'Paket Dikonfirmasi Diterima oleh Pelanggan',
      description: `Pesanan telah diterima dengan baik oleh ${order.recipientName}.`,
      location: order.shippingCity || 'Alamat Penerima',
    });
    return orderRepository.updateStatuses(order.id, { shippingStatus: 'Delivered' });
  },

  async cancelOrder(orderId, requester) {
    const order = await this.getOrderDetail(orderId, requester);
    if (order.shippingStatus === 'Cancelled') {
      return order;
    }
    if (requester.role !== 'admin' && order.paymentStatus === 'Paid') {
      throw new AppError(
        'Pesanan yang sudah dibayar hanya dapat dibatalkan melalui Admin.',
        400,
        'CANNOT_CANCEL_PAID_ORDER'
      );
    }

    return db.transaction(async (tx) => {
      for (const item of order.items) {
        if (item.productId) {
          await productRepository.incrementStock(item.productId, item.quantity, tx);
        }
      }
      return orderRepository.updateStatuses(
        order.id,
        {
          shippingStatus: 'Cancelled',
          paymentStatus: order.paymentStatus === 'Paid' ? 'Refunded' : 'Failed',
        },
        tx
      );
    });
  },

  async listAllOrdersAdmin(filters = {}) {
    return orderRepository.findAll(filters);
  },

  async updateOrderStatusAdmin(orderId, { paymentStatus, shippingStatus }) {
    const existing = await orderRepository.findById(orderId);
    if (!existing) {
      throw new AppError('Pesanan tidak ditemukan.', 404, 'ORDER_NOT_FOUND');
    }

    const validPayment = ['Pending', 'Paid', 'Failed', 'Refunded'];
    const validShipping = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

    if (paymentStatus && !validPayment.includes(paymentStatus)) {
      throw new AppError('Status pembayaran tidak valid.', 400, 'INVALID_PAYMENT_STATUS');
    }
    if (shippingStatus && !validShipping.includes(shippingStatus)) {
      throw new AppError('Status pengiriman tidak valid.', 400, 'INVALID_SHIPPING_STATUS');
    }

    if (shippingStatus === 'Cancelled' && existing.shippingStatus !== 'Cancelled') {
      return db.transaction(async (tx) => {
        for (const item of existing.items) {
          if (item.productId) {
            await productRepository.incrementStock(item.productId, item.quantity, tx);
          }
        }
        return orderRepository.updateStatuses(
          existing.id,
          {
            paymentStatus: paymentStatus || (existing.paymentStatus === 'Paid' ? 'Refunded' : 'Failed'),
            shippingStatus: 'Cancelled',
          },
          tx
        );
      });
    }

    const paidAt =
      paymentStatus === 'Paid' && existing.paymentStatus !== 'Paid' ? 'NOW' : undefined;

    return orderRepository.updateStatuses(existing.id, {
      paymentStatus,
      shippingStatus,
      paidAt,
    });
  },
};

module.exports = orderService;
