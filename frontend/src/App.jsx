import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import Toast from './components/Toast';
import RequireAuth from './components/RequireAuth';
import { Empty, Spinner } from './components/ui';
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import Product from './pages/Product';
import Cart from './pages/Cart';
import { Login, Register } from './pages/Auth';

// Редко посещаемые страницы загружаются отдельными чанками
const Checkout = lazy(() => import('./pages/Checkout'));
const Account = lazy(() => import('./pages/Account'));
const Order = lazy(() => import('./pages/Order'));
const Admin = lazy(() => import('./pages/Admin'));
const Info = lazy(() => import('./pages/Info'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Header />
      <main>
        <Suspense fallback={<div className="container page"><Spinner /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/catalog" element={<Catalog />} />
            <Route path="/catalog/:category" element={<Catalog />} />
            <Route path="/product/:slug" element={<Product />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/account/*" element={<RequireAuth><Account /></RequireAuth>} />
            <Route path="/order/:id" element={<RequireAuth><Order /></RequireAuth>} />
            <Route path="/admin" element={<RequireAuth admin><Admin /></RequireAuth>} />
            <Route path="/info" element={<Info />} />
            <Route path="*" element={<div className="container page"><Empty title="Страница не найдена" text="Возможно, она переехала или никогда не существовала" action={{ to: '/', label: 'На главную' }} /></div>} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <Toast />
    </>
  );
}
