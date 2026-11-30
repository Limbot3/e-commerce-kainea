import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useStore } from '../context/StoreContext';
import { API } from '../services/api';
import { formatDateTimeID } from '../config/constants';
import { localizeTrackingData } from '../i18n/translations';
import ZaraCloseButton from './ZaraCloseButton';
import { ZaraInlineLoader } from './ZaraLoader';
import BrandText from './BrandText';

export default function ShippingTrackerModal() {
  const { lang, t, trackerState, closeTracker, isAuthenticated, showToast } = useStore();

  const [codeInput, setCodeInput] = useState('');
  const [rawTracking, setRawTracking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [quickOrders, setQuickOrders] = useState([]);
  const [stepping, setStepping] = useState(false);
  const [autoPlaying, setAutoPlaying] = useState(false);

  const autoPlayTimerRef = useRef(null);
  const trackingRef = useRef(null);

  const tracking = localizeTrackingData(rawTracking, lang);
  trackingRef.current = tracking;

  const stopAutoPlay = useCallback(() => {
    if (autoPlayTimerRef.current) {
      clearInterval(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
    setAutoPlaying(false);
  }, []);

  const lookupCode = useCallback(
    async (code) => {
      if (!code) return;
      stopAutoPlay();
      setLoading(true);
      setErrorMsg('');
      try {
        const data = await API.shipping.track(code);
        setRawTracking(data);
      } catch (err) {
        setRawTracking(null);
        setErrorMsg(err.message || t.tracker.notFound);
      } finally {
        setLoading(false);
      }
    },
    [stopAutoPlay, t.tracker.notFound]
  );

  useEffect(() => {
    if (!trackerState.open) {
      stopAutoPlay();
      return;
    }

    if (trackerState.initialCode) {
      setCodeInput(trackerState.initialCode);
      lookupCode(trackerState.initialCode);
    } else {
      setCodeInput('');
      setRawTracking(null);
      setErrorMsg('');
    }

    if (isAuthenticated) {
      API.orders
        .myOrders()
        .then((orders) => {
          if (Array.isArray(orders)) setQuickOrders(orders.slice(0, 3));
        })
        .catch(() => {});
    } else {
      setQuickOrders([]);
    }
  }, [trackerState.open, trackerState.initialCode, isAuthenticated, lookupCode, stopAutoPlay]);

  useEffect(() => () => stopAutoPlay(), [stopAutoPlay]);

  if (!trackerState.open) return null;

  const advanceOneStep = async () => {
    const cur = trackingRef.current;
    if (!cur) return null;
    setStepping(true);
    try {
      const updated = await API.shipping.simulateStep(cur.orderId);
      setRawTracking(updated);
      trackerState.onUpdate?.(updated);
      const localized = localizeTrackingData(updated, lang);
      const lastTitle =
        localized.events?.[localized.events.length - 1]?.title || t.tracker.stepUpdatedFallback;
      showToast(lastTitle, 'info', { title: t.tracker.liveUpdateTitle });
      return localized;
    } catch (err) {
      showToast(err.message || t.tracker.simErr, 'error');
      stopAutoPlay();
      return null;
    } finally {
      setStepping(false);
    }
  };

  const handleAutoPlay = () => {
    stopAutoPlay();
    setAutoPlaying(true);
    autoPlayTimerRef.current = setInterval(async () => {
      const cur = trackingRef.current;
      if (!cur || !cur.canSimulateNext) {
        stopAutoPlay();
        return;
      }
      const next = await advanceOneStep();
      if (!next || !next.canSimulateNext) {
        stopAutoPlay();
      }
    }, 1250);
  };

  const renderStages = (data) => {
    const codes = new Set((data.events || []).map((e) => e.stageCode));
    const doneFlags = [
      true,
      codes.has('PAYMENT_CONFIRMED') || data.paymentStatus === 'Paid',
      codes.has('MANIFESTED') ||
        codes.has('READY_FOR_PICKUP') ||
        ['Shipped', 'Delivered'].includes(data.shippingStatus),
      codes.has('IN_TRANSIT') ||
        codes.has('OUT_FOR_DELIVERY') ||
        data.shippingStatus === 'Delivered',
      codes.has('DELIVERED') || data.shippingStatus === 'Delivered',
    ];

    return (
      <div className="tracker-stages">
        {t.tracker.stages.map((label, idx) => (
          <div key={label} className={`tracker-stage ${doneFlags[idx] ? 'done' : ''}`}>
            {label}
          </div>
        ))}
      </div>
    );
  };

  const reversedEvents = tracking ? [...(tracking.events || [])].reverse() : [];
  const canSimulate = Boolean(isAuthenticated && tracking?.canSimulateNext);

  return (
    <div
      className="tracker-overlay active"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeTracker();
      }}
    >
      <div
        className="tracker-modal"
        role="dialog"
        aria-modal="true"
        aria-label={t.tracker.dialogAria}
      >
        <div className="tracker-head">
          <h3>{t.tracker.headerTitle}</h3>
          <ZaraCloseButton size={18} variant="light" onClick={closeTracker} ariaLabel="Close" />
        </div>

        <div className="tracker-search-bar">
          <form
            className="tracker-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (codeInput.trim()) lookupCode(codeInput.trim());
            }}
          >
            <input
              type="text"
              placeholder={t.tracker.inputPh}
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              required
            />
            <button type="submit" className="tracker-search-btn">
              {t.tracker.searchBtn}
            </button>
          </form>

          <div className="tracker-quick-chips">
            {quickOrders.length > 0 ? (
              <>
                <span>{t.tracker.yourOrders}</span>
                {quickOrders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    className="tracker-chip"
                    onClick={() => {
                      setCodeInput(o.orderNumber);
                      lookupCode(o.orderNumber);
                    }}
                  >
                    {o.orderNumber}
                  </button>
                ))}
              </>
            ) : (
              <>
                <span>{t.tracker.quickDemo}</span>
                <button
                  type="button"
                  className="tracker-chip"
                  onClick={() => {
                    setCodeInput('SCP-20261101889');
                    lookupCode('SCP-20261101889');
                  }}
                >
                  {t.tracker.demoResiChip}
                </button>
                <button
                  type="button"
                  className="tracker-chip"
                  onClick={() => {
                    setCodeInput('KNA-20261101-1001');
                    lookupCode('KNA-20261101-1001');
                  }}
                >
                  {t.tracker.demoOrderChip}
                </button>
              </>
            )}
          </div>
        </div>

        <div className="tracker-body">
          {loading ? (
            <ZaraInlineLoader label={t.tracker.searching} />
          ) : errorMsg ? (
            <div
              style={{
                textAlign: 'center',
                padding: '32px 16px',
                color: '#b42318',
                fontSize: 14,
              }}
            >
              {errorMsg}
            </div>
          ) : !tracking ? (
            <p style={{ textAlign: 'center', color: '#666', padding: '32px 10px', fontSize: 14 }}>
              {t.tracker.idlePrompt}
            </p>
          ) : (
            <>
              <div className="tracker-route-card">
                <div className="route-point">
                  <span>{t.tracker.originLabel}</span>
                  <strong>
                    <span className="kainea-brand">KAINÈA</span> Atelier, Jakarta
                  </strong>
                </div>
                <div className="route-arrow">{tracking.courier} &rarr;</div>
                <div className="route-point route-point-dest">
                  <span>{t.tracker.destLabel(tracking.recipientName)}</span>
                  <strong>{tracking.destinationCity}</strong>
                </div>
              </div>

              <div className="tracker-resi-bar">
                <div>
                  {t.tracker.orderNoLabel} <strong>{tracking.orderNumber}</strong>
                  {' '}&bull;{' '}
                  {t.tracker.resiNoLabel}{' '}
                  <strong>{tracking.trackingNumber || t.tracker.awaitingPickup}</strong>
                </div>
                {tracking.trackingNumber && (
                  <button
                    type="button"
                    className="btn-sm-outline"
                    onClick={() => {
                      navigator.clipboard?.writeText(tracking.trackingNumber);
                      showToast(t.tracker.resiCopiedToast(tracking.trackingNumber), 'success');
                    }}
                  >
                    {t.tracker.copyResiBtn}
                  </button>
                )}
              </div>

              {renderStages(tracking)}

              {canSimulate ? (
                <div className="tracker-sim-panel">
                  <div className="tracker-sim-title">{t.tracker.simTitle}</div>
                  <p style={{ fontSize: 13, color: '#555' }}>{t.tracker.simCopy}</p>
                  <div className="tracker-sim-btns">
                    <button
                      type="button"
                      className="btn-sm-dark"
                      disabled={stepping || autoPlaying}
                      onClick={advanceOneStep}
                    >
                      {stepping
                        ? t.tracker.steppingBtn
                        : t.tracker.stepNextBtn(
                            tracking.nextStageTitle || t.tracker.nextFallback
                          )}
                    </button>
                    <button
                      type="button"
                      className="btn-sm-outline"
                      disabled={stepping || autoPlaying}
                      onClick={handleAutoPlay}
                    >
                      {autoPlaying ? t.tracker.autoPlayingBtn : t.tracker.autoPlayBtn}
                    </button>
                  </div>
                </div>
              ) : tracking.shippingStatus === 'Delivered' ? (
                <div
                  style={{
                    padding: '12px 16px',
                    background: '#f4fbf6',
                    border: '1px solid #b7e4c7',
                    color: '#155724',
                    fontSize: 13.5,
                    marginBottom: 22,
                  }}
                >
                  <strong>{t.tracker.deliveredLead}</strong> {t.tracker.deliveredBody}
                </div>
              ) : null}

              <h4
                style={{
                  fontSize: 12,
                  textTransform: 'uppercase',
                  letterSpacing: 1.2,
                  marginBottom: 16,
                  color: '#555',
                }}
              >
                {t.tracker.timelineHeading}
              </h4>

              <div className="tracker-timeline">
                {reversedEvents.map((ev, idx) => (
                  <div key={ev.id || idx} className={`timeline-node ${idx === 0 ? 'latest' : ''}`}>
                    <div className="timeline-title">{ev.title}</div>
                    <div className="timeline-meta">
                      {formatDateTimeID(ev.createdAt, lang)} &bull; <BrandText text={ev.location} />
                    </div>
                    <div className="timeline-desc">
                      <BrandText text={ev.description} />
                    </div>
                    {ev.courierNote && <span className="timeline-note">{ev.courierNote}</span>}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
