const orderRepository = require('../repositories/order.repository');
const { AppError } = require('../utils/response');

function generateTrackingNumber(courierName, orderId) {
  const stamp = String(Date.now()).slice(-7);
  const padId = String(orderId).padStart(3, '0');
  const lower = String(courierName || '').toLowerCase();

  if (lower.includes('jne')) return `JNE-${stamp}${padId}ID`;
  if (lower.includes('sicepat')) return `SCP-${stamp}${padId}`;
  if (lower.includes('gosend')) return `GSD-INST-${stamp}${padId}`;
  return `PICKUP-KNA-${padId}`;
}

/**
 * Defines realistic step-by-step courier checkpoints for Delivery vs Boutique Pickup.
 */
function getNextSimulationCheckpoint(order, existingEvents) {
  const stagesDone = new Set(existingEvents.map((e) => e.stageCode));
  const destCity = order.shippingCity || 'Kota Tujuan Penerima';
  const isPickup = order.deliveryMethod === 'Pickup';

  if (isPickup) {
    if (!stagesDone.has('PAYMENT_CONFIRMED')) {
      return {
        stageCode: 'PAYMENT_CONFIRMED',
        title: 'Pembayaran Diterima & Disiapkan di Butik',
        description: 'Staf butik sedang menyiapkan pesanan Anda di KAINÈA Atelier Kemang.',
        location: 'KAINÈA Atelier, Kemang - Jakarta Selatan',
        nextPaymentStatus: 'Paid',
        nextShippingStatus: 'Processing',
      };
    }
    if (!stagesDone.has('READY_FOR_PICKUP')) {
      return {
        stageCode: 'READY_FOR_PICKUP',
        title: 'Pesanan Siap Diambil di Butik',
        description:
          'Pesanan Anda sudah siap di meja layanan pelanggan KAINÈA Atelier. Tunjukkan nomor pesanan saat pengambilan.',
        location: 'KAINÈA Atelier, Jl. Kemang Raya No. 18, Jakarta Selatan',
        courierNote: 'Kode Pengambilan: ' + (order.trackingNumber || generateTrackingNumber('Pickup', order.id)),
        nextShippingStatus: 'Shipped',
      };
    }
    if (!stagesDone.has('DELIVERED')) {
      return {
        stageCode: 'DELIVERED',
        title: 'Pesanan Telah Diambil Pelanggan',
        description: `Pesanan diserahkan langsung kepada ${order.recipientName} di butik KAINÈA.`,
        location: 'KAINÈA Atelier, Jakarta Selatan',
        nextShippingStatus: 'Delivered',
      };
    }
    return null;
  }

  // Home Delivery Flow
  if (!stagesDone.has('PAYMENT_CONFIRMED')) {
    return {
      stageCode: 'PAYMENT_CONFIRMED',
      title: 'Pembayaran Terverifikasi & Dikemas',
      description:
        'Pembayaran terkonfirmasi lunas. Tim KAINÈA sedang melakukan pemeriksaan kualitas (QC) dan pengemasan.',
      location: 'KAINÈA Atelier, Kemang - Jakarta Selatan',
      nextPaymentStatus: 'Paid',
      nextShippingStatus: 'Processing',
    };
  }

  if (!stagesDone.has('MANIFESTED')) {
    const resi = order.trackingNumber || generateTrackingNumber(order.courier, order.id);
    return {
      stageCode: 'MANIFESTED',
      title: `Diserahkan ke Kurir ${order.courier}`,
      description: `Paket telah dijemput oleh kurir dan terdaftar dengan nomor resi ${resi}.`,
      location: 'Gerai Pengiriman Kemang, Jakarta Selatan',
      courierNote: `No. Resi: ${resi}`,
      assignTrackingNumber: resi,
      nextShippingStatus: 'Shipped',
    };
  }

  if (!stagesDone.has('IN_TRANSIT')) {
    return {
      stageCode: 'IN_TRANSIT',
      title: 'Dalam Perjalanan Antar Gudang Sortir',
      description: `Paket telah diberangkatkan dari gudang sortir utama Jakarta menuju fasilitas distribusi ${destCity}.`,
      location: 'Sorting Center Utama Jakarta',
      courierNote: 'Status: Jalur Utama (On-Schedule)',
      nextShippingStatus: 'Shipped',
    };
  }

  if (!stagesDone.has('OUT_FOR_DELIVERY')) {
    return {
      stageCode: 'OUT_FOR_DELIVERY',
      title: 'Kurir Sedang Mengantar ke Alamat Anda',
      description: `Paket sedang dibawa oleh kurir pengantar menuju alamat ${order.shippingAddress || destCity}. Mohon pastikan nomor telepon penerima aktif.`,
      location: `Hub Pengantaran ${destCity}`,
      courierNote: 'Kurir: Bpk. Hendra Kusuma (0812-8890-4412)',
      nextShippingStatus: 'Shipped',
    };
  }

  if (!stagesDone.has('DELIVERED')) {
    return {
      stageCode: 'DELIVERED',
      title: 'Paket Telah Tiba & Diterima',
      description: `Paket telah berhasil diterima dengan baik oleh ${order.recipientName}. Terima kasih telah berbelanja di KAINÈA.`,
      location: `${destCity} (Alamat Penerima)`,
      courierNote: `Penerima: ${order.recipientName} (Selesai)`,
      nextShippingStatus: 'Delivered',
    };
  }

  return null;
}

const shippingService = {
  /**
   * Public tracking lookup by Order Number (`KNA-...`), Tracking Resi (`JNE-...` / `SCP-...`), or numeric ID.
   * Masks sensitive full street address/email on public lookup while exposing full courier progress.
   */
  async trackByCode(code) {
    const cleaned = String(code || '').trim();
    if (!cleaned) {
      throw new AppError('Masukkan Nomor Pesanan atau Nomor Resi untuk melacak paket.', 400, 'CODE_REQUIRED');
    }

    const order = await orderRepository.findById(cleaned);
    if (!order) {
      throw new AppError(
        `Nomor Pesanan atau Resi "${cleaned}" tidak ditemukan. Pastikan kode ditulis dengan benar.`,
        404,
        'TRACKING_NOT_FOUND'
      );
    }

    let events = order.trackingEvents || [];
    if (events.length === 0) {
      events = [
        {
          id: 0,
          stageCode: 'ORDER_CREATED',
          title: 'Pesanan Tercatat',
          description: 'Pesanan telah masuk ke sistem KAINÈA.',
          location: 'Sistem KAINÈA',
          createdAt: order.createdAt,
        },
      ];
    }

    const nextPreview =
      order.shippingStatus === 'Cancelled' ? null : getNextSimulationCheckpoint(order, events);

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      trackingNumber: order.trackingNumber,
      courier: order.courier,
      deliveryMethod: order.deliveryMethod,
      recipientName: order.recipientName,
      destinationCity:
        order.deliveryMethod === 'Pickup'
          ? 'Butik KAINÈA Kemang, Jakarta Selatan'
          : order.shippingCity || 'Alamat Penerima',
      paymentStatus: order.paymentStatus,
      shippingStatus: order.shippingStatus,
      canSimulateNext: Boolean(nextPreview) && order.shippingStatus !== 'Cancelled',
      nextStageTitle: nextPreview ? nextPreview.title : null,
      items: order.items.map((i) => ({
        name: i.name,
        size: i.size,
        quantity: i.quantity,
        image: i.image,
      })),
      events,
    };
  },

  /**
   * Advances the shipment simulation by one realistic logistics checkpoint.
   */
  async simulateNextStep(orderIdOrCode, requester) {
    const order = await orderRepository.findById(orderIdOrCode);
    if (!order) {
      throw new AppError('Pesanan tidak ditemukan.', 404, 'ORDER_NOT_FOUND');
    }

    if (requester && requester.role !== 'admin' && order.userId !== requester.id) {
      throw new AppError('Anda tidak memiliki akses ke pesanan ini.', 403, 'FORBIDDEN');
    }

    if (order.shippingStatus === 'Cancelled') {
      throw new AppError('Pesanan yang dibatalkan tidak dapat disimulasikan pengirimannya.', 400, 'ORDER_CANCELLED');
    }

    const events = order.trackingEvents || [];
    const nextStep = getNextSimulationCheckpoint(order, events);
    if (!nextStep) {
      return this.trackByCode(order.orderNumber);
    }

    await orderRepository.addShipmentEvent({
      orderId: order.id,
      stageCode: nextStep.stageCode,
      title: nextStep.title,
      description: nextStep.description,
      location: nextStep.location,
      courierNote: nextStep.courierNote || null,
    });

    await orderRepository.updateStatuses(order.id, {
      paymentStatus: nextStep.nextPaymentStatus || undefined,
      shippingStatus: nextStep.nextShippingStatus || undefined,
      trackingNumber: nextStep.assignTrackingNumber || undefined,
      paidAt: nextStep.nextPaymentStatus === 'Paid' && order.paymentStatus !== 'Paid' ? 'NOW' : undefined,
    });

    return this.trackByCode(order.orderNumber);
  },
};

module.exports = shippingService;
