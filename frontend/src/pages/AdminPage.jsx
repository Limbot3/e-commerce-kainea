import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { API, createIdempotencyKey } from '../services/api';
import { useStore } from '../context/StoreContext';
import { formatIDR, formatDateID, resolveAssetUrl } from '../config/constants';
import { localizeProduct, localizeVoucher } from '../i18n/translations';
import ZaraCloseButton from '../components/ZaraCloseButton';

const EMPTY_PRODUCT_FORM = {
  id: '',
  name: '',
  sku: '',
  category: 'women',
  status: 'active',
  price: '',
  stock: '',
  originRegion: 'Nusa Tenggara Timur',
  weavingType: 'Tenun Ikat Tradisional',
  sizes: 'S, M, L, XL',
  imagePath: '',
  description: '',
};

export default function AdminPage() {
  const navigate = useNavigate();
  const { lang, setLang, t, isAdmin, clearSession, openTracker, confirmDialog, showToast } =
    useStore();

  const [activePanel, setActivePanel] = useState('overview');

  const [metrics, setMetrics] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [rawVouchers, setRawVouchers] = useState([]);

  const [rawProducts, setRawProducts] = useState([]);
  const [prodSearch, setProdSearch] = useState('');
  const [prodCatFilter, setProdCatFilter] = useState('all');

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT_FORM);
  const [uploadedBase64, setUploadedBase64] = useState('');
  const createProdIdemKeyRef = useRef(null);

  const [orders, setOrders] = useState([]);
  const [orderPayFilter, setOrderPayFilter] = useState('all');
  const [orderShipFilter, setOrderShipFilter] = useState('all');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState(null);

  const [users, setUsers] = useState([]);

  const loadOverview = useCallback(async () => {
    try {
      const data = await API.admin.overview();
      setMetrics(data.metrics);
      setRecentOrders(data.recentOrders || []);
      setLowStockItems(data.lowStockItems || []);
      setRawVouchers(data.vouchers || []);
    } catch (err) {
      showToast(err.message || t.admin.overviewLoadErr, 'error');
    }
  }, [showToast, t.admin.overviewLoadErr]);

  const loadProducts = useCallback(async () => {
    try {
      const list = await API.admin.allProducts({
        search: prodSearch.trim(),
        category: prodCatFilter,
      });
      setRawProducts(list);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [prodSearch, prodCatFilter, showToast]);

  const loadOrders = useCallback(async () => {
    try {
      const list = await API.admin.allOrders({
        paymentStatus: orderPayFilter,
        shippingStatus: orderShipFilter,
      });
      setOrders(list);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [orderPayFilter, orderShipFilter, showToast]);

  const loadUsers = useCallback(async () => {
    try {
      const list = await API.admin.users();
      setUsers(list);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }, [showToast]);

  useEffect(() => {
    document.title = t.pageTitles.admin;
  }, [t.pageTitles.admin]);

  useEffect(() => {
    document.body.classList.add('admin-body');
    return () => {
      document.body.classList.remove('admin-body');
    };
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      showToast(t.admin.restrictedToast, 'error');
      navigate('/', { replace: true });
      return;
    }
    loadOverview();
    loadUsers();
  }, [isAdmin, navigate, showToast, t.admin.restrictedToast, loadOverview, loadUsers]);

  useEffect(() => {
    if (isAdmin) loadProducts();
  }, [isAdmin, loadProducts]);

  useEffect(() => {
    if (isAdmin) loadOrders();
  }, [isAdmin, loadOrders]);

  if (!isAdmin) return null;

  const products = rawProducts.map((p) => localizeProduct(p, lang));
  const vouchers = rawVouchers.map((v) => localizeVoucher(v, lang));

  const openCreateModal = () => {
    setProductForm(EMPTY_PRODUCT_FORM);
    setUploadedBase64('');
    createProdIdemKeyRef.current = createIdempotencyKey('admin-create-prod');
    setProductModalOpen(true);
  };

  const openEditModal = (rawProd) => {
    const isBase64 = String(rawProd.image || '').startsWith('data:');
    setProductForm({
      id: String(rawProd.id),
      name: rawProd.name || '',
      sku: rawProd.sku || '',
      category: rawProd.categorySlug || 'women',
      status: rawProd.status || 'active',
      price: String(rawProd.price ?? ''),
      stock: String(rawProd.stock ?? ''),
      originRegion: rawProd.originRegion || '',
      weavingType: rawProd.weavingType || '',
      sizes: (rawProd.sizes || []).join(', '),
      imagePath: isBase64 ? '' : rawProd.image || '',
      description: rawProd.description || '',
    });
    setUploadedBase64(isBase64 ? rawProd.image : '');
    setProductModalOpen(true);
  };

  const handleDeleteProduct = async (productId) => {
    const ok = await confirmDialog({
      title: t.admin.delConfirmTitle,
      message: t.admin.delConfirmMsg,
      confirmText: t.admin.delConfirmOk,
      cancelText: t.admin.delConfirmCancel,
    });
    if (!ok) return;

    try {
      await API.admin.deleteProduct(productId);
      showToast(t.admin.prodDeletedToast, 'info');
      await Promise.all([loadProducts(), loadOverview()]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadedBase64(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleProductSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      name: productForm.name.trim(),
      sku: productForm.sku.trim(),
      category: productForm.category,
      status: productForm.status,
      price: Number(productForm.price),
      stock: Number(productForm.stock),
      originRegion: productForm.originRegion.trim(),
      weavingType: productForm.weavingType.trim(),
      sizes: productForm.sizes,
      image: uploadedBase64 || productForm.imagePath.trim() || 'assets/images/models/1.jpg',
      description: productForm.description.trim(),
    };

    try {
      if (productForm.id) {
        await API.admin.updateProduct(productForm.id, payload);
        showToast(t.admin.prodUpdatedToast, 'success');
      } else {
        const key = createProdIdemKeyRef.current || createIdempotencyKey('admin-create-prod');
        await API.admin.createProduct(payload, key);
        showToast(t.admin.prodCreatedToast, 'success');
      }
      setProductModalOpen(false);
      await Promise.all([loadProducts(), loadOverview()]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleOrderStatusChange = async (orderId, patch, successMsg) => {
    try {
      await API.admin.updateOrderStatus(orderId, patch);
      showToast(successMsg, 'success');
      await Promise.all([loadOrders(), loadOverview()]);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="admin-layout">
      {/* Sidebar Navigation */}
      <aside className="admin-sidebar">
        <div className="sidebar-brand">
          <div>
            <Link to="/">
              <img src="/assets/images/stecu.png" alt="KAINÈA Logo" />
            </Link>
            <span className="admin-role-badge" style={{ display: 'block' }}>
              {t.admin.roleBadge}
            </span>
          </div>
          <div style={{ marginTop: 10 }}>
            <div className="lang-text-switch" role="group" aria-label="Language Switcher">
              <button
                type="button"
                className={`lang-text-btn ${lang === 'id' ? 'active' : ''}`}
                onClick={() => setLang('id')}
              >
                ID
              </button>
              <span className="lang-text-sep" aria-hidden="true">
                /
              </span>
              <button
                type="button"
                className={`lang-text-btn ${lang === 'en' ? 'active' : ''}`}
                onClick={() => setLang('en')}
              >
                EN
              </button>
            </div>
          </div>
        </div>

        <ul className="sidebar-menu">
          {[
            { id: 'overview', label: t.admin.navOverview },
            { id: 'products', label: t.admin.navProducts },
            { id: 'orders', label: t.admin.navOrders },
            { id: 'users', label: t.admin.navUsers },
          ].map((nav) => (
            <li key={nav.id}>
              <button
                type="button"
                className={`side-nav-btn ${activePanel === nav.id ? 'active' : ''}`}
                onClick={() => setActivePanel(nav.id)}
              >
                {nav.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="sidebar-footer">
          <Link to="/" className="storefront-link">
            {t.admin.viewStorefront}
          </Link>
          <button
            type="button"
            className="admin-logout-btn"
            onClick={() => {
              clearSession();
              navigate('/');
            }}
          >
            {t.admin.logoutAdmin}
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <main className="admin-main">
        {activePanel === 'overview' && (
          <section className="admin-panel active">
            <div className="admin-page-header">
              <div>
                <p className="section-eyebrow">{t.admin.ovEyebrow}</p>
                <h1>{t.admin.ovTitle}</h1>
              </div>
            </div>

            {metrics && (
              <div className="kpi-grid">
                <div className="kpi-card">
                  <div className="kpi-label">{t.admin.kpiRevLabel}</div>
                  <div className="kpi-value">{formatIDR(metrics.totalRevenue)}</div>
                  <div className="kpi-sub">{t.admin.kpiRevSub}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">{t.admin.kpiOrdLabel}</div>
                  <div className="kpi-value">{metrics.totalOrders}</div>
                  <div className="kpi-sub">
                    {t.admin.kpiOrdSub(metrics.ordersToShip, metrics.pendingPayments)}
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">{t.admin.kpiProdLabel}</div>
                  <div className="kpi-value">
                    {metrics.activeProducts}{' '}
                    <span style={{ fontSize: 14, fontWeight: 400 }}>/ {metrics.totalProducts}</span>
                  </div>
                  <div className="kpi-sub">{t.admin.kpiProdSub(metrics.lowStockProducts)}</div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-label">{t.admin.kpiCustLabel}</div>
                  <div className="kpi-value">{metrics.totalCustomers}</div>
                  <div className="kpi-sub">{t.admin.kpiCustSub(metrics.totalUsers)}</div>
                </div>
              </div>
            )}

            <div className="overview-split">
              <div className="admin-card">
                <div className="card-head">
                  <h3>{t.admin.recentOrdersTitle}</h3>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => setActivePanel('orders')}
                  >
                    {t.admin.viewAll}
                  </button>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>{t.admin.colOrderNo}</th>
                        <th>{t.admin.colCustomer}</th>
                        <th>{t.admin.colTotal}</th>
                        <th>{t.admin.colStatus}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.length === 0 ? (
                        <tr>
                          <td colSpan={4}>{t.admin.noOrdersYet}</td>
                        </tr>
                      ) : (
                        recentOrders.map((o) => (
                          <tr key={o.id}>
                            <td>
                              <strong>{o.orderNumber}</strong>
                              <br />
                              <small>{formatDateID(o.createdAt, lang)}</small>
                            </td>
                            <td>{o.recipientName}</td>
                            <td>{formatIDR(o.grandTotal)}</td>
                            <td>
                              {t.statuses.payment[o.paymentStatus] || o.paymentStatus} /{' '}
                              {t.statuses.shipping[o.shippingStatus] || o.shippingStatus}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="admin-card">
                <div className="card-head">
                  <h3>{t.admin.lowStockTitle}</h3>
                </div>
                <div>
                  {lowStockItems.length === 0 ? (
                    <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                      {t.admin.allStockSafe}
                    </p>
                  ) : (
                    lowStockItems.map((p) => (
                      <div className="low-stock-row" key={p.id}>
                        <div>
                          <strong>{p.name}</strong>
                          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                            SKU: {p.sku}
                          </div>
                        </div>
                        <span
                          style={{
                            fontWeight: 600,
                            color: p.stock === 0 ? 'var(--danger)' : 'var(--warning)',
                          }}
                        >
                          {t.admin.remainingPcs(p.stock)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {activePanel === 'products' && (
          <section className="admin-panel active">
            <div className="admin-page-header">
              <div>
                <p className="section-eyebrow">{t.admin.prodEyebrow}</p>
                <h2>{t.admin.prodTitle}</h2>
              </div>
              <button
                type="button"
                className="btn-admin-primary"
                onClick={openCreateModal}
              >
                {t.admin.addNewProdBtn}
              </button>
            </div>

            <div className="admin-toolbar">
              <input
                type="search"
                placeholder={t.admin.prodSearchPh}
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
              />
              <select
                value={prodCatFilter}
                onChange={(e) => setProdCatFilter(e.target.value)}
              >
                <option value="all">{t.admin.allCategories}</option>
                <option value="women">{t.nav.women}</option>
                <option value="men">{t.nav.men}</option>
                <option value="accessories">{t.nav.accessories}</option>
              </select>
            </div>

            <div className="admin-card">
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t.admin.colProd}</th>
                      <th>{t.admin.colCatRegion}</th>
                      <th>{t.admin.colPrice}</th>
                      <th>{t.admin.colStock}</th>
                      <th>{t.admin.colStatus}</th>
                      <th>{t.admin.colAction}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center' }}>
                          {t.admin.noMatchingProd}
                        </td>
                      </tr>
                    ) : (
                      products.map((p, idx) => {
                        const rawP = rawProducts[idx] || p;
                        return (
                          <tr key={p.id}>
                            <td>
                              <div className="prod-cell">
                                <img src={resolveAssetUrl(p.image)} alt={p.name} />
                                <div>
                                  <strong>{p.name}</strong>
                                  <br />
                                  <small style={{ color: 'var(--text-muted)' }}>
                                    {p.sku} &bull; [{(p.sizes || []).join(', ')}]
                                  </small>
                                </div>
                              </div>
                            </td>
                            <td>
                              <strong>{p.category}</strong>
                              <br />
                              <small style={{ color: 'var(--text-secondary)' }}>
                                {p.originRegion}
                              </small>
                            </td>
                            <td>{formatIDR(p.price)}</td>
                            <td>
                              <strong>{p.stock}</strong> pcs
                            </td>
                            <td>
                              <span
                                style={{
                                  textTransform: 'uppercase',
                                  fontSize: 11,
                                  fontWeight: 600,
                                }}
                              >
                                {t.statuses.product[p.status] || p.status}
                              </span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn-sm-outline"
                                  onClick={() => openEditModal(rawP)}
                                >
                                  {t.admin.editBtn}
                                </button>
                                <button
                                  type="button"
                                  className="btn-sm-danger"
                                  onClick={() => handleDeleteProduct(p.id)}
                                >
                                  {t.admin.deleteBtn}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activePanel === 'orders' && (
          <section className="admin-panel active">
            <div className="admin-page-header">
              <div>
                <p className="section-eyebrow">{t.admin.ordEyebrow}</p>
                <h2>{t.admin.ordTitle}</h2>
              </div>
            </div>

            <div className="admin-toolbar">
              <select
                value={orderPayFilter}
                onChange={(e) => setOrderPayFilter(e.target.value)}
              >
                <option value="all">{t.admin.allPayStatuses}</option>
                {['Pending', 'Paid', 'Failed', 'Refunded'].map((st) => (
                  <option key={st} value={st}>
                    {t.statuses.payment[st] || st}
                  </option>
                ))}
              </select>
              <select
                value={orderShipFilter}
                onChange={(e) => setOrderShipFilter(e.target.value)}
              >
                <option value="all">{t.admin.allShipStatuses}</option>
                {['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((st) => (
                  <option key={st} value={st}>
                    {t.statuses.shipping[st] || st}
                  </option>
                ))}
              </select>
            </div>

            <div className="admin-card">
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t.admin.colOrderNo}</th>
                      <th>{t.admin.colCustCourier}</th>
                      <th>{t.admin.colTotal}</th>
                      <th>{t.admin.colPayStatus}</th>
                      <th>{t.admin.colShipStatus}</th>
                      <th>{t.admin.colDetail}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center' }}>
                          {t.admin.noFilteredOrders}
                        </td>
                      </tr>
                    ) : (
                      orders.map((o) => (
                        <tr key={o.id}>
                          <td>
                            <strong>{o.orderNumber}</strong>
                            <br />
                            <small style={{ color: 'var(--text-secondary)' }}>
                              {formatDateID(o.createdAt, lang)} &bull; {o.paymentMethod}
                            </small>
                          </td>
                          <td>
                            <strong>{o.recipientName}</strong>
                            <br />
                            <small style={{ color: 'var(--text-secondary)' }}>{o.courier}</small>
                          </td>
                          <td>
                            <strong>{formatIDR(o.grandTotal)}</strong>
                          </td>
                          <td>
                            <select
                              className="status-select-sm"
                              value={o.paymentStatus}
                              onChange={(e) =>
                                handleOrderStatusChange(
                                  o.id,
                                  { paymentStatus: e.target.value },
                                  t.admin.payStatusUpdatedToast
                                )
                              }
                            >
                              {['Pending', 'Paid', 'Failed', 'Refunded'].map((st) => (
                                <option key={st} value={st}>
                                  {t.statuses.payment[st] || st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <select
                              className="status-select-sm"
                              value={o.shippingStatus}
                              onChange={(e) =>
                                handleOrderStatusChange(
                                  o.id,
                                  { shippingStatus: e.target.value },
                                  t.admin.shipStatusUpdatedToast
                                )
                              }
                            >
                              {['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map(
                                (st) => (
                                  <option key={st} value={st}>
                                    {t.statuses.shipping[st] || st}
                                  </option>
                                )
                              )}
                            </select>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="btn-sm-outline"
                                onClick={() =>
                                  openTracker(o.orderNumber, {
                                    onUpdate: () => Promise.all([loadOrders(), loadOverview()]),
                                  })
                                }
                              >
                                {t.admin.trackSimBtn}
                              </button>
                              <button
                                type="button"
                                className="btn-sm-outline"
                                onClick={() => setSelectedOrderDetail(o)}
                              >
                                {t.admin.detailsBtn}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activePanel === 'users' && (
          <section className="admin-panel active">
            <div className="admin-page-header">
              <div>
                <p className="section-eyebrow">{t.admin.usrEyebrow}</p>
                <h2>{t.admin.usrTitle}</h2>
              </div>
            </div>

            <div className="admin-card" style={{ marginBottom: 24 }}>
              <div className="card-head">
                <h3>{t.admin.activeVouchersTitle}</h3>
              </div>
              <div className="vouchers-admin-grid">
                {vouchers.map((v) => (
                  <div className="voucher-admin-card" key={v.id || v.code}>
                    <strong>{v.code}</strong>
                    <p style={{ marginTop: 4, color: '#555' }}>{v.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="admin-card">
              <div className="card-head">
                <h3>{t.admin.regUsersTitle}</h3>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t.admin.colName}</th>
                      <th>{t.admin.colEmailPhone}</th>
                      <th>{t.admin.colRole}</th>
                      <th>{t.admin.colOrderCount}</th>
                      <th>{t.admin.colTotalSpent}</th>
                      <th>{t.admin.colRegistered}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.name}</strong>
                        </td>
                        <td>
                          {u.email}
                          <br />
                          <small style={{ color: 'var(--text-secondary)' }}>
                            {u.phone || '-'}
                          </small>
                        </td>
                        <td>
                          <span
                            style={{
                              textTransform: 'uppercase',
                              fontSize: 11,
                              fontWeight: 600,
                            }}
                          >
                            {t.statuses.role[u.role] || u.role}
                          </span>
                        </td>
                        <td>{t.admin.ordersCountUnit(u.orderCount)}</td>
                        <td>{formatIDR(u.totalSpent)}</td>
                        <td>{formatDateID(u.createdAt, lang)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div
          className="modal active"
          onClick={(e) => {
            if (e.target === e.currentTarget) setProductModalOpen(false);
          }}
        >
          <div className="modal-content modal-wide">
            <ZaraCloseButton
              size={18}
              className="close-modal-pos"
              onClick={() => setProductModalOpen(false)}
            />
            <h2 className="modal-heading">
              {productForm.id
                ? t.admin.modalEditTitle(productForm.name)
                : t.admin.modalAddTitle}
            </h2>
            <form style={{ marginTop: 18 }} onSubmit={handleProductSubmit}>
              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="pName">{t.admin.lblProdName}</label>
                  <input
                    type="text"
                    id="pName"
                    value={productForm.name}
                    onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="pSku">{t.admin.lblSku}</label>
                  <input
                    type="text"
                    id="pSku"
                    placeholder="KNA-WMN-009"
                    value={productForm.sku}
                    onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="pCategory">{t.admin.lblCategory}</label>
                  <select
                    id="pCategory"
                    value={productForm.category}
                    onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                    required
                  >
                    <option value="women">{t.admin.catWomenOpt}</option>
                    <option value="men">{t.admin.catMenOpt}</option>
                    <option value="accessories">{t.admin.catAccOpt}</option>
                  </select>
                </div>
                <div className="form-group">
                  <label htmlFor="pStatus">{t.admin.lblPubStatus}</label>
                  <select
                    id="pStatus"
                    value={productForm.status}
                    onChange={(e) => setProductForm({ ...productForm, status: e.target.value })}
                  >
                    <option value="active">{t.admin.statusActiveOpt}</option>
                    <option value="draft">{t.admin.statusDraftOpt}</option>
                    <option value="archived">{t.admin.statusArchivedOpt}</option>
                  </select>
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="pPrice">{t.admin.lblPrice}</label>
                  <input
                    type="number"
                    id="pPrice"
                    min={0}
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="pStock">{t.admin.lblStock}</label>
                  <input
                    type="number"
                    id="pStock"
                    min={0}
                    value={productForm.stock}
                    onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="pOrigin">{t.admin.lblOrigin}</label>
                  <input
                    type="text"
                    id="pOrigin"
                    placeholder={t.admin.phOrigin}
                    value={productForm.originRegion}
                    onChange={(e) =>
                      setProductForm({ ...productForm, originRegion: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="pWeaving">{t.admin.lblWeaving}</label>
                  <input
                    type="text"
                    id="pWeaving"
                    placeholder={t.admin.phWeaving}
                    value={productForm.weavingType}
                    onChange={(e) =>
                      setProductForm({ ...productForm, weavingType: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label htmlFor="pSizes">{t.admin.lblSizes}</label>
                  <input
                    type="text"
                    id="pSizes"
                    placeholder="S, M, L, XL"
                    value={productForm.sizes}
                    onChange={(e) => setProductForm({ ...productForm, sizes: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="pImagePath">{t.admin.lblImagePath}</label>
                  <input
                    type="text"
                    id="pImagePath"
                    placeholder="assets/images/models/1.jpg"
                    value={productForm.imagePath}
                    onChange={(e) => setProductForm({ ...productForm, imagePath: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="pImageFile">{t.admin.lblImageUpload}</label>
                <input type="file" id="pImageFile" accept="image/*" onChange={handleFileChange} />
              </div>

              <div className="form-group">
                <label htmlFor="pDesc">{t.admin.lblDesc}</label>
                <textarea
                  id="pDesc"
                  rows={3}
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
                <button
                  type="button"
                  className="btn-sm-outline"
                  onClick={() => setProductModalOpen(false)}
                >
                  {t.admin.cancelBtn}
                </button>
                <button type="submit" className="btn-admin-primary">
                  {t.admin.saveProdBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Order Detail Modal */}
      {selectedOrderDetail && (
        <div
          className="modal active"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrderDetail(null);
          }}
        >
          <div className="modal-content modal-wide">
            <ZaraCloseButton
              size={18}
              className="close-modal-pos"
              onClick={() => setSelectedOrderDetail(null)}
            />
            <div>
              <p className="section-eyebrow">{t.admin.ordModalEyebrow}</p>
              <h2 className="modal-heading">{selectedOrderDetail.orderNumber}</h2>
              <p className="modal-subtext">
                {t.admin.ordModalCustomer}: {selectedOrderDetail.recipientName} (
                {selectedOrderDetail.recipientEmail}) &bull; {t.admin.ordModalPhone}:{' '}
                {selectedOrderDetail.phone || '-'}
              </p>

              <div
                style={{
                  background: 'var(--bg-page)',
                  padding: 14,
                  borderRadius: 4,
                  fontSize: 13,
                  marginBottom: 16,
                }}
              >
                <strong>{t.admin.ordModalMethod}:</strong>{' '}
                {t.statuses.deliveryMethod[selectedOrderDetail.deliveryMethod] ||
                  selectedOrderDetail.deliveryMethod}{' '}
                ({selectedOrderDetail.courier})
                <br />
                <strong>{t.admin.ordModalAddress}:</strong>{' '}
                {selectedOrderDetail.shippingAddress || '-'}{' '}
                {selectedOrderDetail.shippingCity || ''}{' '}
                {selectedOrderDetail.shippingPostalCode || ''}
                {selectedOrderDetail.notes && (
                  <>
                    <br />
                    <strong>{t.admin.ordModalNotes}:</strong> {selectedOrderDetail.notes}
                  </>
                )}
              </div>

              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{t.admin.colProd}</th>
                      <th>SKU</th>
                      <th>{t.admin.colSize}</th>
                      <th>Qty</th>
                      <th>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedOrderDetail.items || []).map((item, idx) => (
                      <tr key={item.id || idx}>
                        <td>{item.name}</td>
                        <td>{item.sku}</td>
                        <td>{item.size}</td>
                        <td>{item.quantity}</td>
                        <td>{formatIDR(item.lineTotal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ textAlign: 'right', marginTop: 16, fontSize: 14 }}>
                Subtotal: {formatIDR(selectedOrderDetail.subtotal)} | {t.admin.lblDiscount}: -
                {formatIDR(selectedOrderDetail.discountAmount)} | {t.admin.lblShipping}:{' '}
                {formatIDR(selectedOrderDetail.shippingCost)} |{' '}
                <strong>
                  {t.admin.lblGrandTotal}: {formatIDR(selectedOrderDetail.grandTotal)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
