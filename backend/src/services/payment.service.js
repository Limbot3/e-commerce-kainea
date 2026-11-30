const crypto = require('node:crypto');
const QRCode = require('qrcode');
const env = require('../config/env');
const orderRepository = require('../repositories/order.repository');
const orderService = require('./order.service');
const { signJwt } = require('../utils/crypto');
const { AppError } = require('../utils/response');

/**
 * Computes Midtrans-compatible SHA-512 webhook signature:
 * SHA512(order_id + status_code + gross_amount + server_key)
 */
function computeWebhookSignature(orderNumber, statusCode, grossAmount) {
  const raw = `${orderNumber}${statusCode}${grossAmount}${env.jwtSecret}`;
  return crypto.createHash('sha512').update(raw).digest('hex');
}

function buildEmvQrisPayload(orderNumber, amount) {
  const amtStr = String(Math.round(amount));
  return `00020101021226580016ID.CO.KAINEA.WWW01189360091430008891230215${orderNumber}52045691530336054${String(
    amtStr.length
  ).padStart(2, '0')}${amtStr}5802ID5917KAINEA NUSANTARA6007JAKARTA6304A1B2`;
}

function formatVirtualAccount(prefix, orderId, phone) {
  const cleanPhone = String(phone || '0812345678')
    .replace(/\D/g, '')
    .slice(-8)
    .padStart(8, '0');
  const orderSuffix = String(orderId).padStart(3, '0').slice(-3);
  return `${prefix} ${cleanPhone.slice(0, 4)} ${cleanPhone.slice(4)}${orderSuffix}`;
}

const paymentService = {
  computeWebhookSignature,

  async createSnapSession(orderId, requester) {
    const order = await orderService.getOrderDetail(orderId, requester);
    if (order.shippingStatus === 'Cancelled') {
      throw new AppError('Pesanan yang telah dibatalkan tidak dapat diproses.', 400, 'ORDER_CANCELLED');
    }

    const qrisString = buildEmvQrisPayload(order.orderNumber, order.grandTotal);
    const qrisDataUrl = await QRCode.toDataURL(qrisString, {
      errorCorrectionLevel: 'M',
      margin: 1,
      width: 240,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    });

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const snapToken = signJwt(
      {
        type: 'snap_payment',
        orderId: order.id,
        orderNumber: order.orderNumber,
        grossAmount: order.grandTotal,
      },
      1
    );

    return {
      snapToken,
      merchantName: 'PT KAINÈA NUSANTARA',
      environment: 'SANDBOX SIMULATOR',
      expiresAt,
      order: {
        id: order.id,
        orderNumber: order.orderNumber,
        grandTotal: order.grandTotal,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        shippingStatus: order.shippingStatus,
        recipientName: order.recipientName,
        recipientEmail: order.recipientEmail,
      },
      channels: {
        qris: {
          nmid: 'ID1026008899123',
          qrDataUrl: qrisDataUrl,
          rawPayload: qrisString,
        },
        virtualAccounts: {
          BCA: formatVirtualAccount('88012', order.id, order.phone),
          Mandiri: formatVirtualAccount('89022', order.id, order.phone),
          BNI: formatVirtualAccount('82770', order.id, order.phone),
          BRI: formatVirtualAccount('91088', order.id, order.phone),
        },
      },
    };
  },

  /**
   * Processes a simulated payment action from the Snap UI by generating a signed
   * gateway notification and routing it through the webhook handler.
   */
  async simulatePaymentAction(orderId, payload, requester) {
    const order = await orderService.getOrderDetail(orderId, requester);
    const action = String(payload.action || 'settlement').toLowerCase();
    const channelLabel = String(payload.channel || order.paymentMethod || 'QRIS').trim();

    if (action === 'cancel') {
      return orderService.cancelOrder(order.id, requester);
    }

    const statusCodeMap = {
      settlement: '200',
      capture: '200',
      pending: '201',
      deny: '202',
      expire: '407',
    };
    const statusCode = statusCodeMap[action] || '200';
    const grossAmount = String(order.grandTotal);
    const signatureKey = computeWebhookSignature(order.orderNumber, statusCode, grossAmount);

    return this.handleWebhookNotification({
      order_id: order.orderNumber,
      status_code: statusCode,
      gross_amount: grossAmount,
      transaction_status: action,
      payment_type: channelLabel,
      signature_key: signatureKey,
    });
  },

  /**
   * Verifies SHA-512 webhook signature (Midtrans standard) and updates order payment lifecycle.
   */
  async handleWebhookNotification(body) {
    const orderNumber = String(body.order_id || '');
    const statusCode = String(body.status_code || '');
    const grossAmount = String(body.gross_amount || '');
    const transactionStatus = String(body.transaction_status || '').toLowerCase();
    const providedSig = String(body.signature_key || '');

    if (!orderNumber || !statusCode || !grossAmount || !providedSig) {
      throw new AppError('Payload webhook tidak lengkap.', 400, 'INVALID_WEBHOOK_PAYLOAD');
    }

    const expectedSig = computeWebhookSignature(orderNumber, statusCode, grossAmount);
    const aBuf = Buffer.from(providedSig);
    const bBuf = Buffer.from(expectedSig);
    if (aBuf.length !== bBuf.length || !crypto.timingSafeEqual(aBuf, bBuf)) {
      throw new AppError('Signature webhook tidak valid.', 403, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const order = await orderRepository.findById(orderNumber);
    if (!order) {
      throw new AppError('Pesanan pada webhook tidak ditemukan.', 404, 'ORDER_NOT_FOUND');
    }

    if (transactionStatus === 'settlement' || transactionStatus === 'capture') {
      // Domain-level webhook idempotency: repeated settlement notifications never duplicate events or overwrite paidAt
      if (order.paymentStatus === 'Paid') {
        return order;
      }
      const existingEvents = await orderRepository.findEventsByOrderId(order.id);
      if (!existingEvents.some((ev) => ev.stageCode === 'PAYMENT_CONFIRMED')) {
        await orderRepository.addShipmentEvent({
          orderId: order.id,
          stageCode: 'PAYMENT_CONFIRMED',
          title: 'Pembayaran Diterima & Sedang Dikemas',
          description:
            'Pembayaran telah terverifikasi lunas. Tim KAINÈA Atelier sedang memeriksa kualitas (QC) dan mengemas pesanan Anda.',
          location: 'KAINÈA Atelier, Kemang - Jakarta Selatan',
        });
      }
      return orderRepository.updateStatuses(order.id, {
        paymentStatus: 'Paid',
        shippingStatus: order.shippingStatus === 'Pending' ? 'Processing' : order.shippingStatus,
        paidAt: 'NOW',
      });
    }

    if (transactionStatus === 'pending') {
      // Never downgrade an already settled or cancelled order on out-of-order webhook delivery
      if (order.paymentStatus === 'Paid' || order.shippingStatus === 'Cancelled') {
        return order;
      }
      return orderRepository.updateStatuses(order.id, {
        paymentStatus: 'Pending',
      });
    }

    if (transactionStatus === 'deny' || transactionStatus === 'expire') {
      if (order.paymentStatus === 'Paid' || order.shippingStatus === 'Cancelled') {
        return order;
      }
      return orderRepository.updateStatuses(order.id, {
        paymentStatus: 'Failed',
      });
    }

    return order;
  },
};

module.exports = paymentService;
