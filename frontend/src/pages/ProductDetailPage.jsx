import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { API } from '../services/api';
import { useStore } from '../context/StoreContext';
import { formatIDR, resolveAssetUrl } from '../config/constants';
import { localizeProduct } from '../i18n/translations';
import { ZaraInlineLoader } from '../components/ZaraLoader';

export default function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const {
    lang,
    t,
    isAuthenticated,
    addToCart,
    isWishlisted,
    toggleWishlist,
    setMiniCartOpen,
    openAuthModal,
    showToast,
  } = useStore();

  const [rawProduct, setRawProduct] = useState(null);
  const [rawRelated, setRawRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [heroImage, setHeroImage] = useState('');
  const [selectedSize, setSelectedSize] = useState('All Size');
  const [selectedQty, setSelectedQty] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg('');

    API.catalog
      .getProductDetail(slug || 'helong-bustier-gown')
      .then(({ product: prod, relatedProducts }) => {
        if (!active) return;
        const sizes =
          Array.isArray(prod.sizes) && prod.sizes.length > 0 ? prod.sizes : ['All Size'];
        const gallery =
          Array.isArray(prod.gallery) && prod.gallery.length > 0 ? prod.gallery : [prod.image];

        setRawProduct(prod);
        setRawRelated(relatedProducts || []);
        setSelectedSize(sizes[0]);
        setSelectedQty(1);
        setHeroImage(gallery[0]);
        document.title = `${prod.name} | KAINÈA`;
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        document.title = t.pageTitles.productNotFound;
        setErrorMsg(err.message);
        setLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, lang]);

  const product = localizeProduct(rawProduct, lang);
  const related = rawRelated.map((p) => localizeProduct(p, lang));

  const handleAddToBag = () => {
    if (!product) return;
    const added = addToCart(product, selectedSize, selectedQty);
    if (added) setMiniCartOpen(true);
  };

  const handleBuyNow = () => {
    if (!product) return;
    const added = addToCart(product, selectedSize, selectedQty);
    if (!added) return;
    if (!isAuthenticated) {
      showToast(t.pdp.signInCheckoutToast, 'info');
      openAuthModal('login', '/checkout');
      return;
    }
    navigate('/checkout');
  };

  const gallery =
    product && Array.isArray(product.gallery) && product.gallery.length > 0
      ? product.gallery
      : product
        ? [product.image]
        : [];
  const sizes =
    product && Array.isArray(product.sizes) && product.sizes.length > 0
      ? product.sizes
      : ['All Size'];

  const isOut = product ? Number(product.stock) <= 0 : false;
  const isLow = product ? !isOut && Number(product.stock) <= 5 : false;
  const stockClass = isOut ? 'out-stock' : isLow ? 'low-stock' : 'in-stock';
  const stockText = isOut
    ? t.pdp.outOfStock
    : isLow
      ? t.pdp.lowStock(product?.stock)
      : t.pdp.inStock(product?.stock);

  return (
    <main className="pdp-wrapper">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link to="/">{t.pdp.bcHome}</Link>
        <span>/</span>
        <Link to="/#catalog">{t.pdp.bcCollection}</Link>
        <span>/</span>
        <span>{loading ? t.pdp.bcLoading : product?.name || t.pdp.bcProduct}</span>
      </nav>

      {loading ? (
        <ZaraInlineLoader label={t.pdp.loading} />
      ) : errorMsg || !product ? (
        <div style={{ textAlign: 'center', padding: '64px 20px' }}>
          <h2 style={{ fontWeight: 400, marginBottom: 12 }}>{t.pdp.notFoundTitle}</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>{errorMsg}</p>
          <Link to="/#catalog" className="btn-solid-full" style={{ maxWidth: 260 }}>
            {t.pdp.backToCatalog}
          </Link>
        </div>
      ) : (
        <>
          <div className="pdp-grid">
            <div className="pdp-gallery">
              <div className="pdp-main-image">
                <img src={resolveAssetUrl(heroImage)} alt={product.name} />
              </div>
              {gallery.length > 1 && (
                <div className="pdp-thumbnails">
                  {gallery.map((imgUrl, idx) => (
                    <button
                      key={imgUrl}
                      type="button"
                      className={`pdp-thumb-btn ${heroImage === imgUrl ? 'active' : ''}`}
                      onClick={() => setHeroImage(imgUrl)}
                    >
                      <img
                        src={resolveAssetUrl(imgUrl)}
                        alt={`${product.name} ${idx + 1}`}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="pdp-details">
              <span className="pdp-origin-tag">
                {product.originRegion} &bull; {product.category}
              </span>
              <h1 className="pdp-title">{product.name}</h1>

              <div className="pdp-sku-stock">
                <span>
                  SKU: <strong>{product.sku}</strong>
                </span>
                <span className={`stock-pill ${stockClass}`}>{stockText}</span>
              </div>

              <div className="pdp-price">{formatIDR(product.price)}</div>

              <p className="pdp-description">{product.description}</p>

              <div className="pdp-option-block">
                <div className="pdp-option-label">
                  <span>{t.pdp.selectSize}</span>
                  <span>{selectedSize}</span>
                </div>
                <div className="size-selector">
                  {sizes.map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={`size-btn ${selectedSize === sz ? 'active' : ''}`}
                      onClick={() => setSelectedSize(sz)}
                    >
                      {sz}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pdp-option-block">
                <div className="pdp-option-label">
                  <span>{t.pdp.quantity}</span>
                </div>
                <div className="qty-stepper">
                  <button
                    type="button"
                    disabled={isOut}
                    onClick={() => setSelectedQty((q) => Math.max(1, q - 1))}
                  >
                    &minus;
                  </button>
                  <input
                    type="number"
                    value={selectedQty}
                    min={1}
                    max={Math.max(1, product.stock)}
                    readOnly
                  />
                  <button
                    type="button"
                    disabled={isOut}
                    onClick={() => setSelectedQty((q) => Math.min(Number(product.stock), q + 1))}
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="pdp-cta-row">
                <button
                  type="button"
                  className="btn-solid-full"
                  disabled={isOut}
                  onClick={handleAddToBag}
                >
                  {isOut ? t.pdp.outOfStock : t.pdp.addToBag}
                </button>
                <button
                  type="button"
                  className="btn-outline-dark"
                  disabled={isOut}
                  onClick={handleBuyNow}
                >
                  {t.pdp.buyNow}
                </button>
              </div>

              <button
                type="button"
                className={`pdp-wishlist-btn ${isWishlisted(product.id) ? 'is-loved' : ''}`}
                aria-pressed={isWishlisted(product.id)}
                onClick={() => toggleWishlist(product)}
              >
                <span className="wishlist-heart-symbol">
                  {isWishlisted(product.id) ? '♥' : '♡'}
                </span>{' '}
                <span>
                  {(isWishlisted(product.id) ? t.pdp.wishSaved : t.pdp.wishSave).replace(
                    /^[♥♡]\s*/,
                    ''
                  )}
                </span>
              </button>

              <div className="provenance-box">
                <div className="provenance-row">
                  <span>{t.pdp.provOrigin}</span>
                  <strong>{product.originRegion}</strong>
                </div>
                <div className="provenance-row">
                  <span>{t.pdp.provWeaving}</span>
                  <strong>{product.weavingType}</strong>
                </div>
                <div className="provenance-row">
                  <span>{t.pdp.provMaterial}</span>
                  <strong>{product.material}</strong>
                </div>
              </div>

              <div className="care-note-box">
                <strong>{t.pdp.careLabel}</strong> {product.careInstructions}
              </div>
            </div>
          </div>

          {related.length > 0 && (
            <section className="related-section">
              <p className="section-eyebrow">{t.pdp.relatedEyebrow}</p>
              <h2 className="section-title">{t.pdp.relatedTitle}</h2>
              <div className="products-grid">
                {related.map((p) => {
                  const relWished = isWishlisted(p.id);
                  return (
                    <article className="product-card" key={p.id}>
                      <div className="product-img">
                        <button
                          type="button"
                          className={`wishlist-icon-btn ${relWished ? 'is-loved' : ''}`}
                          aria-label={t.home.wishlistAria}
                          aria-pressed={relWished}
                          onClick={() => toggleWishlist(p)}
                        >
                          {relWished ? '♥' : '♡'}
                        </button>
                        <Link to={`/product/${encodeURIComponent(p.slug || p.id)}`}>
                          <img
                            src={resolveAssetUrl(p.image)}
                            alt={p.name}
                            loading="lazy"
                          />
                        </Link>
                      </div>
                      <div className="product-info">
                        <span className="product-category-label">{p.originRegion}</span>
                        <h3 className="product-name">
                          <Link to={`/product/${encodeURIComponent(p.slug || p.id)}`}>{p.name}</Link>
                        </h3>
                        <p className="product-price">{formatIDR(p.price)}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
