import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { API } from '../services/api';
import { useStore } from '../context/StoreContext';
import { formatIDR, resolveAssetUrl } from '../config/constants';
import { localizeCategory, localizeProduct } from '../i18n/translations';
import { ZaraProductGridSkeleton } from '../components/ZaraLoader';
import BrandText from '../components/BrandText';

export default function HomePage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { lang, t, addToCart, isWishlisted, toggleWishlist, setMiniCartOpen } = useStore();

  const activeCategory = (searchParams.get('category') || 'all').toLowerCase();
  const searchQuery = (searchParams.get('search') || '').trim();

  const [sort, setSort] = useState('featured');
  const [rawCategories, setRawCategories] = useState([]);
  const [rawProducts, setRawProducts] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [heritageSlide, setHeritageSlide] = useState(0);
  const [heritagePaused, setHeritagePaused] = useState(false);
  const heritageTouchX = useRef(null);

  const heritageSlides = t.home.heritageSlides || [];
  const totalHeritageSlides = heritageSlides.length || 1;

  useEffect(() => {
    if (heritagePaused || totalHeritageSlides <= 1) return undefined;
    const timer = setInterval(() => {
      setHeritageSlide((prev) => (prev + 1) % totalHeritageSlides);
    }, 8000);
    return () => clearInterval(timer);
  }, [heritagePaused, totalHeritageSlides, heritageSlide]);

  useEffect(() => {
    document.title = t.pageTitles.home;
  }, [t.pageTitles.home]);

  useEffect(() => {
    API.catalog.getCategories().then(setRawCategories);
  }, []);

  useEffect(() => {
    let active = true;
    setCatalogLoading(true);
    API.catalog
      .getProducts({
        category: activeCategory,
        search: searchQuery,
        sort: sort === 'featured' ? '' : sort,
      })
      .then((data) => {
        if (!active) return;
        setRawProducts(data);
        setFallbackMode(API.isFallbackMode());
        setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeCategory, searchQuery, sort]);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.slice(1);
      const el = document.getElementById(targetId);
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 60);
      }
    }
  }, [location.hash, location.search]);

  const categories = rawCategories.map((c) => localizeCategory(c, lang));
  const products = rawProducts.map((p) => localizeProduct(p, lang));

  const handleSelectCategory = (slug, scrollToCatalog = false) => {
    const next = new URLSearchParams(searchParams);
    if (!slug || slug === 'all') next.delete('category');
    else next.set('category', slug);
    setSearchParams(next);
    if (scrollToCatalog) {
      document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleResetFilters = () => {
    setSearchParams({});
  };

  return (
    <main>
      {/* Full-Bleed 100vh Zara Editorial Hero behind Transparent Header */}
      <section className="hero hero-fullbleed">
        <img src="/assets/images/2.jpg" alt="KAINÈA Cover" />
        <div className="hero-content">
          <h1>KAINÈA</h1>
          <p>{t.home.heroSubtitle}</p>
          <a
            href="#catalog"
            className="btn"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            {t.home.heroCta}
          </a>
        </div>
      </section>

      {/* Featured Categories */}
      <section className="featured-categories">
        <h2 className="section-title">{t.home.categoriesTitle}</h2>
        <div className="categories-grid">
          {categories.map((cat) => (
            <a
              key={cat.id || cat.slug}
              href="#catalog"
              className="category-card"
              onClick={(e) => {
                e.preventDefault();
                handleSelectCategory(cat.slug, true);
              }}
            >
              <img src={resolveAssetUrl(cat.imageUrl || 'assets/images/1.jpg')} alt={cat.name} />
              <div className="category-title">
                {(cat.pillarTitle || cat.name).toLowerCase()}
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* All Products Catalog */}
      <section className="new-arrivals" id="catalog">
        <div className="catalog-inner">
          <h2 className="section-title">
            {t.home.headings[activeCategory] || t.home.headings.all}
          </h2>

          {fallbackMode && (
            <div className="fallback-banner">
              {t.home.fallbackBanner} (<code>cd backend &amp;&amp; npm run dev</code>)
            </div>
          )}

          <div className="catalog-toolbar">
            <div className="filter-pills">
              {[
                { slug: 'all', label: t.nav.all },
                { slug: 'women', label: t.nav.women },
                { slug: 'men', label: t.nav.men },
                { slug: 'accessories', label: t.nav.accessories },
              ].map((pill) => (
                <button
                  key={pill.slug}
                  type="button"
                  className={`filter-pill ${activeCategory === pill.slug ? 'active' : ''}`}
                  onClick={() => handleSelectCategory(pill.slug)}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="catalog-controls">
              <span className="result-count">{t.home.itemsCount(products.length)}</span>
              <select
                className="sort-select"
                aria-label={t.home.sortFeatured}
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="featured">{t.home.sortFeatured}</option>
                <option value="newest">{t.home.sortNewest}</option>
                <option value="price_asc">{t.home.sortPriceAsc}</option>
                <option value="price_desc">{t.home.sortPriceDesc}</option>
                <option value="name_asc">{t.home.sortNameAsc}</option>
              </select>
            </div>
          </div>

          {catalogLoading ? (
            <ZaraProductGridSkeleton count={8} />
          ) : (
            <div className="products-grid">
              {products.length === 0 ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '56px 20px' }}>
                <p style={{ color: '#666', marginBottom: 18 }}>{t.home.noProducts}</p>
                <button
                  type="button"
                  className="btn-outline-sm"
                  onClick={handleResetFilters}
                >
                  {t.home.viewAllBtn}
                </button>
              </div>
            ) : (
              products.map((product) => {
                const isOut = Number(product.stock) <= 0;
                const wished = isWishlisted(product.id);
                const detailPath = `/product/${encodeURIComponent(product.slug || product.id)}`;

                return (
                  <article className="product-card" key={product.id}>
                    <div className="product-img">
                      {isOut && <span className="stock-tag-minimal">{t.home.soldOut}</span>}

                      <button
                        type="button"
                        className={`wishlist-icon-btn ${wished ? 'is-loved' : ''}`}
                        aria-label={t.home.wishlistAria}
                        aria-pressed={wished}
                        onClick={() => toggleWishlist(product)}
                      >
                        {wished ? '♥' : '♡'}
                      </button>

                      <Link to={detailPath}>
                        <img
                          src={resolveAssetUrl(product.image)}
                          alt={product.name}
                          loading="lazy"
                        />
                      </Link>

                      <div className="product-actions">
                        <Link to={detailPath}>{t.home.details}</Link>
                        <span className="action-divider">|</span>
                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() => {
                            const added = addToCart(
                              product,
                              product.sizes?.[0] || 'All Size',
                              1
                            );
                            if (added) setMiniCartOpen(true);
                          }}
                        >
                          {isOut ? t.home.soldOut : t.home.quickAdd}
                        </button>
                      </div>
                    </div>

                    <div className="product-info">
                      <h3 className="product-name">
                        <Link to={detailPath}>{product.name}</Link>
                      </h3>
                      <p className="product-price">{formatIDR(product.price)}</p>
                      <p className="product-description">
                        {product.originRegion} — {product.weavingType}
                      </p>
                      <small className="product-sku">SKU: {product.sku}</small>
                    </div>
                  </article>
                );
                })
              )}
            </div>
          )}
        </div>
      </section>

      {/* Minimalist Editorial Heritage Story Carousel */}
      <section className="heritage-section" id="heritage">
        <div className="heritage-inner">
          <div className="heritage-media">
            <img src="/assets/images/ntt1.jpg" alt="KAINÈA Heritage Editorial" />
          </div>
          <div
            className="heritage-copy"
            onMouseEnter={() => setHeritagePaused(true)}
            onMouseLeave={() => setHeritagePaused(false)}
          >
            <p className="section-eyebrow">{t.home.heritageEyebrow}</p>
            <h2>
              <BrandText text={t.home.heritageTitle} />
            </h2>

            <div
              className="heritage-carousel-viewport"
              onTouchStart={(e) => {
                heritageTouchX.current = e.touches?.[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                if (heritageTouchX.current === null) return;
                const endX = e.changedTouches?.[0]?.clientX ?? heritageTouchX.current;
                const delta = heritageTouchX.current - endX;
                if (Math.abs(delta) > 40) {
                  setHeritageSlide((prev) =>
                    delta > 0
                      ? (prev + 1) % totalHeritageSlides
                      : (prev - 1 + totalHeritageSlides) % totalHeritageSlides
                  );
                }
                heritageTouchX.current = null;
              }}
            >
              <div
                className="heritage-carousel-track"
                style={{ transform: `translateX(-${heritageSlide * 100}%)` }}
              >
                {heritageSlides.map((slideParagraphs, sIdx) => (
                  <div
                    className={`heritage-carousel-slide ${sIdx === heritageSlide ? 'is-active' : ''}`}
                    key={sIdx}
                    aria-hidden={sIdx !== heritageSlide}
                  >
                    {slideParagraphs.map((para, pIdx) => (
                      <p key={pIdx}>{para}</p>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="heritage-carousel-controls">
              <div className="heritage-carousel-status">
                <span className="heritage-carousel-counter">
                  {String(heritageSlide + 1).padStart(2, '0')} /{' '}
                  {String(totalHeritageSlides).padStart(2, '0')}
                </span>
                <div className="heritage-carousel-dots" role="tablist">
                  {heritageSlides.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      role="tab"
                      aria-selected={idx === heritageSlide}
                      aria-label={t.home.heritageSlideAria(idx + 1)}
                      className={`heritage-dot ${idx === heritageSlide ? 'active' : ''}`}
                      onClick={() => setHeritageSlide(idx)}
                    />
                  ))}
                </div>
              </div>

              <div className="heritage-carousel-arrows">
                <button
                  type="button"
                  className="heritage-nav-btn"
                  aria-label={t.home.heritagePrevAria}
                  onClick={() =>
                    setHeritageSlide(
                      (prev) => (prev - 1 + totalHeritageSlides) % totalHeritageSlides
                    )
                  }
                >
                  &larr;
                </button>
                <button
                  type="button"
                  className="heritage-nav-btn"
                  aria-label={t.home.heritageNextAria}
                  onClick={() => setHeritageSlide((prev) => (prev + 1) % totalHeritageSlides)}
                >
                  &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
