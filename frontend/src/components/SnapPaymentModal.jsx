import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { API, createIdempotencyKey } from '../services/api';
import { formatIDR } from '../config/constants';
import ZaraCloseButton from './ZaraCloseButton';
import BrandText from './BrandText';

function formatFallbackVa(prefix, orderId, phone) {
  const cleanPhone = String(phone || '0812345678')
    .replace(/\D/g, '')
    .slice(-8)
    .padStart(8, '0');
  const orderSuffix = String(orderId).padStart(3, '0').slice(-3);
  return `${prefix} ${cleanPhone.slice(0, 4)} ${cleanPhone.slice(4)}${orderSuffix}`;
}

function buildFallbackQrDataUrl(seedText) {
  const size = 21;
  const cell = 10;
  const pad = 15;
  const total = size * cell + pad * 2;
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const isFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  const finderDark = (r, c, r0, c0) => {
    const lr = r - r0;
    const lc = c - c0;
    return (
      lr === 0 ||
      lr === 6 ||
      lc === 0 ||
      lc === 6 ||
      (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4)
    );
  };

  const rects = [`<rect width="${total}" height="${total}" fill="#ffffff"/>`];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      let dark = false;
      if (r < 7 && c < 7) dark = finderDark(r, c, 0, 0);
      else if (r < 7 && c >= size - 7) dark = finderDark(r, c, 0, size - 7);
      else if (r >= size - 7 && c < 7) dark = finderDark(r, c, size - 7, 0);
      else if (!isFinder(r, c)) {
        hash ^= (r * 31 + c * 17) & 0xff;
        hash = Math.imul(hash, 16777619);
        dark = (hash >>> 0) % 2 === 0;
      }
      if (dark) {
        rects.push(
          `<rect x="${pad + c * cell}" y="${pad + r * cell}" width="${cell}" height="${cell}" fill="#000000"/>`
        );
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${total}" height="${total}" viewBox="0 0 ${total} ${total}">${rects.join('')}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildFallbackSnapSession(order) {
  const orderNumber = order.orderNumber || `ORDER-${order.id}`;
  const rawPayload = `KAINEA-QRIS-${orderNumber}-${order.grandTotal}`;
  return {
    snapToken: `fallback-${order.id}-${Date.now()}`,
    merchantName: 'KAINÈA NUSANTARA',
    environment: 'SANDBOX SIMULATOR',
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    order: {
      id: order.id,
      orderNumber,
      grandTotal: order.grandTotal,
      paymentMethod: order.paymentMethod || 'QRIS',
      paymentStatus: order.paymentStatus || 'Pending',
      shippingStatus: order.shippingStatus || 'Pending',
      recipientName: order.recipientName || order.fullname || '-',
      recipientEmail: order.recipientEmail || order.email || '-',
    },
    channels: {
      qris: {
        nmid: 'ID1026008899123',
        qrDataUrl: buildFallbackQrDataUrl(rawPayload),
        rawPayload,
      },
      virtualAccounts: {
        BCA: formatFallbackVa('88012', order.id, order.phone),
        Mandiri: formatFallbackVa('89022', order.id, order.phone),
        BNI: formatFallbackVa('82770', order.id, order.phone),
        BRI: formatFallbackVa('91088', order.id, order.phone),
      },
    },
  };
}

function mapDefaultTab(paymentMethod = '') {
  const lower = paymentMethod.toLowerCase();
  if (
    lower.includes('bca') ||
    lower.includes('mandiri') ||
    lower.includes('virtual') ||
    lower.includes('transfer')
  ) {
    return { tab: 'va', bank: lower.includes('mandiri') ? 'Mandiri' : 'BCA' };
  }
  if (lower.includes('card') || lower.includes('kartu')) return { tab: 'card', bank: 'BCA' };
  if (lower.includes('wallet') || lower.includes('gopay') || lower.includes('ovo')) {
    return { tab: 'ewallet', bank: 'BCA' };
  }
  return { tab: 'qris', bank: 'BCA' };
}

export default function SnapPaymentModal() {
  const { t, snapRequest, closeSnapPayment, showToast } = useStore();

  const [session, setSession] = useState(null);
  const [selectedTab, setSelectedTab] = useState('qris');
  const [selectedBank, setSelectedBank] = useState('BCA');
  const [selectedWallet, setSelectedWallet] = useState('GoPay');
  const [awaitingOtp, setAwaitingOtp] = useState(false);
  const [awaitingPin, setAwaitingPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [remainingSec, setRemainingSec] = useState(900);
  const [copiedBank, setCopiedBank] = useState('');

  const [walletPhone, setWalletPhone] = useState('081234567890');
  const [walletPin, setWalletPin] = useState('123456');
  const [cardNum, setCardNum] = useState('4111 1111 1111 1111');
  const [cardExp, setCardExp] = useState('12/29');
  const [cardCvv, setCardCvv] = useState('123');
  const [otpInput, setOtpInput] = useState('112233');

  const simIdempotencyKeysRef = useRef({});

  useEffect(() => {
    if (!snapRequest) {
      setSession(null);
      simIdempotencyKeysRef.current = {};
      return;
    }

    let cancelled = false;
    simIdempotencyKeysRef.current = {};
    const sessionKey = createIdempotencyKey(`snap-open-${snapRequest.orderId}`);

    (async () => {
      try {
        let nextSession;
        try {
          nextSession = await API.payments.createSnapSession(snapRequest.orderId, sessionKey);
        } catch (err) {
          if (err && (err.status === 404 || err.code === 'NOT_FOUND')) {
            const order =
              snapRequest.callbacks?.orderSnapshot ||
              (await API.orders.detail(snapRequest.orderId));
            nextSession = buildFallbackSnapSession(order);
          } else {
            throw err;
          }
        }

        if (cancelled) return;
        const { tab, bank } = mapDefaultTab(nextSession.order.paymentMethod);
        setSelectedTab(tab);
        setSelectedBank(bank);
        setAwaitingOtp(false);
        setAwaitingPin(false);
        setCopiedBank('');
        setSession(nextSession);
      } catch (err) {
        if (!cancelled) {
          showToast(err.message || t.snap.errOpenSnap, 'error');
          closeSnapPayment();
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapRequest, closeSnapPayment, showToast]);

  useEffect(() => {
    if (!session?.expiresAt) return undefined;
    const targetMs = new Date(session.expiresAt).getTime();
    const tick = () => {
      setRemainingSec(Math.max(0, Math.floor((targetMs - Date.now()) / 1000)));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [session?.expiresAt]);

  if (!snapRequest || !session) return null;

  const minStr = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secStr = String(remainingSec % 60).padStart(2, '0');
  const countdownText = t.snap.countdownFmt(minStr, secStr);

  const executeSimulation = async (action) => {
    setSubmitting(true);
    const channelMap = {
      qris: 'QRIS',
      va: `${selectedBank} Virtual Account`,
      card: 'Debit / Credit Card',
      ewallet: selectedWallet,
    };
    const channel = channelMap[selectedTab] || 'QRIS';
    const keySlot = `${action}__${channel}`;
    if (!simIdempotencyKeysRef.current[keySlot]) {
      simIdempotencyKeysRef.current[keySlot] = createIdempotencyKey(
        `sim-${session.order.id}-${action}`
      );
    }
    const idemKey = simIdempotencyKeysRef.current[keySlot];

    try {
      await new Promise((r) => setTimeout(r, 550));
      let updatedOrder;
      try {
        updatedOrder = await API.payments.simulate(
          session.order.id,
          { action, channel },
          idemKey
        );
      } catch (simErr) {
        if (simErr && (simErr.status === 404 || simErr.code === 'NOT_FOUND')) {
          if (action === 'settlement') {
            updatedOrder = await API.orders.pay(session.order.id, idemKey);
          } else {
            updatedOrder = {
              ...session.order,
              paymentStatus: action === 'pending' ? 'Pending' : 'Failed',
            };
          }
        } else {
          throw simErr;
        }
      }

      const callbacks = snapRequest.callbacks || {};
      closeSnapPayment();

      if (action === 'settlement') {
        showToast(t.snap.paidToastMsg, 'success', { title: t.snap.paidToastTitle });
        callbacks.onSuccess?.(updatedOrder);
      } else if (action === 'pending') {
        showToast(t.snap.pendingToastMsg, 'info', { title: t.snap.pendingToastTitle });
        callbacks.onPending?.(updatedOrder);
      } else {
        showToast(t.snap.failToastMsg, 'error', { title: t.snap.failToastTitle });
        callbacks.onError?.(updatedOrder);
      }
    } catch (err) {
      showToast(err.message || t.snap.errProcess, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrimaryClick = async () => {
    if (selectedTab === 'card' && !awaitingOtp) {
      if (cardNum.replace(/\s+/g, '').length < 12) {
        showToast(t.snap.errCardLen, 'warning');
        return;
      }
      setAwaitingOtp(true);
      return;
    }
    if (selectedTab === 'card' && awaitingOtp) {
      if (otpInput.trim() !== '112233') {
        showToast(t.snap.errOtp, 'error');
        return;
      }
    }
    if (selectedTab === 'ewallet' && !awaitingPin) {
      if (walletPhone.trim().length < 8) {
        showToast(t.snap.errPhone, 'warning');
        return;
      }
      setAwaitingPin(true);
      return;
    }
    if (selectedTab === 'ewallet' && awaitingPin) {
      if (walletPin.trim() !== '123456') {
        showToast(t.snap.errPin, 'error');
        return;
      }
    }
    await executeSimulation('settlement');
  };

  const getPrimaryLabel = () => {
    if (submitting) return t.snap.btnChecking;
    if (selectedTab === 'card' && !awaitingOtp) return t.snap.btnSendOtp;
    if (selectedTab === 'card' && awaitingOtp) return t.snap.btnConfirmOtp;
    if (selectedTab === 'ewallet' && !awaitingPin) return t.snap.btnNextPin(selectedWallet);
    if (selectedTab === 'ewallet' && awaitingPin) return t.snap.btnConfirmPin;
    return t.snap.btnSettled;
  };

  const handleClose = () => {
    const callbacks = snapRequest.callbacks || {};
    closeSnapPayment();
    callbacks.onClose?.();
  };

  const vaNum = session.channels.virtualAccounts[selectedBank] || '';

  return (
    <div className="snap-overlay active">
      <div
        className="snap-widget"
        role="dialog"
        aria-modal="true"
        aria-label={t.snap.dialogAria}
      >
        <div className="snap-top">
          <div>
            <div className="snap-merchant">
              <BrandText text={t.snap.merchantHeader} />
            </div>
            <div className="snap-amount-label">{t.snap.amountLabel}</div>
            <div className="snap-amount">{formatIDR(session.order.grandTotal)}</div>
            <div className="snap-order-id">
              {t.snap.orderNo} {session.order.orderNumber}
            </div>
          </div>
          <ZaraCloseButton
            size={18}
            variant="light"
            onClick={handleClose}
            ariaLabel={t.snap.closeTitle}
            title={t.snap.closeTitle}
          />
        </div>

        <div className="snap-timer-bar">
          <span>{t.snap.timerLabel}</span>
          <strong>{countdownText}</strong>
        </div>

        <div className="snap-method-prompt">{t.snap.methodPrompt}</div>
        <div className="snap-tabs">
          {['qris', 'va', 'ewallet', 'card'].map((tabId) => (
            <button
              key={tabId}
              type="button"
              className={`snap-tab ${selectedTab === tabId ? 'active' : ''}`}
              onClick={() => {
                setSelectedTab(tabId);
                setAwaitingOtp(false);
                setAwaitingPin(false);
              }}
            >
              {t.snap.tabs[tabId]}
            </button>
          ))}
        </div>

        <div className="snap-body">
          {selectedTab === 'qris' && (
            <div className="snap-qr-wrap">
              <img src={session.channels.qris.qrDataUrl} alt="QRIS KAINÈA" />
              <div style={{ marginBottom: 8 }}>
                <a
                  href={session.channels.qris.qrDataUrl}
                  download={`QRIS-${session.order.orderNumber}.png`}
                  className="snap-link-btn"
                  style={{ fontSize: 12 }}
                >
                  {t.snap.downloadQr}
                </a>
              </div>
              <div className="snap-steps-box">
                <div className="snap-steps-title">{t.snap.qrisTitle}</div>
                <ol className="snap-steps-list">
                  <li>
                    {t.snap.qrisStep1Lead}
                    <strong>
                      BCA Mobile, Livin&apos; Mandiri, BRImo, GoPay, OVO, DANA, ShopeePay
                    </strong>
                    ).
                  </li>
                  <li>
                    {t.snap.qrisStep2Lead} <strong>{t.snap.qrisStep2Strong}</strong>{' '}
                    {t.snap.qrisStep2Tail}
                  </li>
                  <li>
                    {t.snap.qrisStep3Lead} <strong>{t.snap.qrisStep3Strong}</strong>{' '}
                    {t.snap.qrisStep3Tail}
                  </li>
                </ol>
              </div>
            </div>
          )}

          {selectedTab === 'va' && (
            <>
              <div style={{ fontSize: 12.5, color: '#444', marginBottom: 8 }}>
                {t.snap.vaSelectBank}
              </div>
              <div className="snap-pill-row">
                {['BCA', 'Mandiri', 'BNI', 'BRI'].map((b) => (
                  <button
                    key={b}
                    type="button"
                    className={`snap-pill ${selectedBank === b ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedBank(b);
                      setCopiedBank('');
                    }}
                  >
                    {b}
                  </button>
                ))}
              </div>
              <div style={{ fontSize: 12.5, color: '#444', marginBottom: 6 }}>
                {t.snap.vaAccountLabel(selectedBank)}
              </div>
              <div className="snap-va-box">
                <strong className="snap-va-num">{vaNum}</strong>
                <button
                  type="button"
                  className="snap-copy-btn"
                  onClick={() => {
                    navigator.clipboard?.writeText(vaNum.replace(/\s+/g, ''));
                    setCopiedBank(selectedBank);
                    showToast(t.snap.vaCopiedToast(selectedBank), 'success');
                  }}
                >
                  {copiedBank === selectedBank ? t.snap.copied : t.snap.copyBtn}
                </button>
              </div>
              <div className="snap-steps-box">
                <div className="snap-steps-title">{t.snap.vaStepsTitle(selectedBank)}</div>
                <ol className="snap-steps-list">
                  <li>
                    {t.snap.vaStep1Lead} <strong>{selectedBank}</strong>, {t.snap.vaStep1Tail}
                  </li>
                  <li>
                    {t.snap.vaStep2Lead} <strong>{formatIDR(session.order.grandTotal)}</strong>.
                  </li>
                  <li>{t.snap.vaStep3Lead}</li>
                </ol>
              </div>
            </>
          )}

          {selectedTab === 'ewallet' &&
            (awaitingPin ? (
              <div className="snap-steps-box" style={{ marginTop: 0 }}>
                <div className="snap-steps-title">{t.snap.ewPinTitle(selectedWallet)}</div>
                <p style={{ fontSize: 13.5, color: '#333', marginBottom: 14 }}>
                  {t.snap.ewPinCopy} <strong>123456</strong>
                </p>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="snapWalletPin">{t.snap.ewPinLabel(selectedWallet)}</label>
                  <input
                    type="password"
                    id="snapWalletPin"
                    value={walletPin}
                    onChange={(e) => setWalletPin(e.target.value)}
                    maxLength={6}
                    style={{ fontSize: 20, letterSpacing: 8, textAlign: 'center' }}
                  />
                </div>
              </div>
            ) : (
              <>
                <div style={{ fontSize: 12.5, color: '#444', marginBottom: 8 }}>
                  {t.snap.ewSelectApp}
                </div>
                <div className="snap-pill-row">
                  {['GoPay', 'ShopeePay', 'OVO', 'DANA'].map((w) => (
                    <button
                      key={w}
                      type="button"
                      className={`snap-pill ${selectedWallet === w ? 'active' : ''}`}
                      onClick={() => setSelectedWallet(w)}
                    >
                      {w}
                    </button>
                  ))}
                </div>
                <div className="form-group" style={{ marginBottom: 12 }}>
                  <label htmlFor="snapWalletPhone">{t.snap.ewPhoneLabel(selectedWallet)}</label>
                  <input
                    type="tel"
                    id="snapWalletPhone"
                    value={walletPhone}
                    onChange={(e) => setWalletPhone(e.target.value)}
                    style={{ fontSize: 15 }}
                  />
                </div>
                <div className="snap-steps-box">
                  <div className="snap-steps-title">{t.snap.ewHowTitle}</div>
                  <ol className="snap-steps-list">
                    <li>{t.snap.ewStep1}</li>
                    <li>{t.snap.ewStep2(selectedWallet)}</li>
                  </ol>
                </div>
              </>
            ))}

          {selectedTab === 'card' &&
            (awaitingOtp ? (
              <div className="snap-steps-box" style={{ marginTop: 0 }}>
                <div className="snap-steps-title">{t.snap.otpTitle}</div>
                <p style={{ fontSize: 13.5, color: '#333', marginBottom: 14 }}>
                  {t.snap.otpCopy}
                </p>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label htmlFor="snapOtpInput">{t.snap.otpLabel}</label>
                  <input
                    type="text"
                    id="snapOtpInput"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    maxLength={6}
                    style={{
                      fontSize: 20,
                      letterSpacing: 6,
                      textAlign: 'center',
                      fontWeight: 600,
                    }}
                  />
                </div>
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: 12,
                  }}
                >
                  <span style={{ fontSize: 13, color: '#333' }}>{t.snap.cardHeader}</span>
                  <button
                    type="button"
                    className="snap-link-btn"
                    onClick={() => {
                      setCardNum('4111 1111 1111 1111');
                      setCardExp('12/29');
                      setCardCvv('123');
                    }}
                  >
                    {t.snap.fillTestCard}
                  </button>
                </div>
                <div className="form-group" style={{ marginBottom: 12 }}>
                  <label htmlFor="snapCardNum">{t.snap.cardNumLabel}</label>
                  <input
                    type="text"
                    id="snapCardNum"
                    value={cardNum}
                    onChange={(e) => setCardNum(e.target.value)}
                    style={{ fontSize: 15 }}
                  />
                </div>
                <div className="form-row-2">
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="snapCardExp">{t.snap.cardExpLabel}</label>
                    <input
                      type="text"
                      id="snapCardExp"
                      value={cardExp}
                      onChange={(e) => setCardExp(e.target.value)}
                      style={{ fontSize: 15 }}
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="snapCardCvv">{t.snap.cardCvvLabel}</label>
                    <input
                      type="password"
                      id="snapCardCvv"
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      maxLength={4}
                      style={{ fontSize: 15 }}
                    />
                  </div>
                </div>
              </>
            ))}
        </div>

        <div className="snap-footer">
          <button
            type="button"
            className="snap-pay-primary-btn"
            disabled={submitting}
            onClick={handlePrimaryClick}
          >
            {getPrimaryLabel()}
          </button>
          <div className="snap-secondary-row">
            <button
              type="button"
              className="snap-link-btn"
              disabled={submitting}
              onClick={() => executeSimulation('pending')}
            >
              {t.snap.btnPending}
            </button>
            <button
              type="button"
              className="snap-link-btn"
              disabled={submitting}
              onClick={() => executeSimulation('deny')}
            >
              {t.snap.btnFail}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
