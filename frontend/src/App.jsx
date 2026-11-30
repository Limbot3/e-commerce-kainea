import React, { useEffect } from 'react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  useLocation,
  useSearchParams,
} from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import Header from './components/Header';
import Footer from './components/Footer';
import GlobalModals from './components/GlobalModals';
import SnapPaymentModal from './components/SnapPaymentModal';
import ShippingTrackerModal from './components/ShippingTrackerModal';
import CookieConsent from './components/CookieConsent';
import { ZaraInitialLoader, ZaraRouteProgress } from './components/ZaraLoader';
import HomePage from './pages/HomePage';
import ProductDetailPage from './pages/ProductDetailPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import AccountPage from './pages/AccountPage';
import AdminPage from './pages/AdminPage';
import LegalPage from './pages/LegalPage';

function ScrollRestoration() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
  return null;
}

function StorefrontLayout() {
  return (
    <>
      <Header />
      <Outlet />
      <Footer />
    </>
  );
}

function LegacyRouteRedirect({ to }) {
  const { search, hash } = useLocation();
  return <Navigate to={`${to}${search}${hash}`} replace />;
}

function LegacyProductRedirect() {
  const [searchParams] = useSearchParams();
  const slug = searchParams.get('slug') || searchParams.get('id') || 'helong-bustier-gown';
  return <Navigate to={`/product/${encodeURIComponent(slug)}`} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <ZaraInitialLoader />
        <ZaraRouteProgress />
        <ScrollRestoration />
        <Routes>
          {/* Clean Extensionless Storefront Routes */}
          <Route element={<StorefrontLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />
            <Route path="/product" element={<LegacyProductRedirect />} />
            <Route path="/cart" element={<CartPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/privacy-policy" element={<LegalPage docType="privacy" />} />
            <Route path="/cookie-policy" element={<LegalPage docType="cookies" />} />
          </Route>

          {/* Clean Extensionless Admin Backoffice Route */}
          <Route path="/admin" element={<AdminPage />} />

          {/* Automatic Redirects for Legacy .html URLs */}
          <Route path="/index.html" element={<LegacyRouteRedirect to="/" />} />
          <Route path="/product.html" element={<LegacyProductRedirect />} />
          <Route path="/cart.html" element={<LegacyRouteRedirect to="/cart" />} />
          <Route path="/payment.html" element={<LegacyRouteRedirect to="/checkout" />} />
          <Route path="/user.html" element={<LegacyRouteRedirect to="/account" />} />
          <Route path="/admin.html" element={<LegacyRouteRedirect to="/admin" />} />
          <Route path="/privacy.html" element={<LegacyRouteRedirect to="/privacy-policy" />} />
          <Route path="/cookies.html" element={<LegacyRouteRedirect to="/cookie-policy" />} />

          {/* Fallback to Home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>

        {/* Global Overlays, Simulators, Cookie Consent, Toasts & Dialogs */}
        <GlobalModals />
        <SnapPaymentModal />
        <ShippingTrackerModal />
        <CookieConsent />
      </StoreProvider>
    </BrowserRouter>
  );
}
