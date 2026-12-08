import { useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Header from './components/Header';
import Footer from './components/Footer';
import CartDrawer from './components/CartDrawer';
import WhatsAppFloat from './components/WhatsAppFloat';
import Analytics from './components/Analytics';
import { RequireAdmin, RequireAuth } from './components/Guards';
import Home from './pages/Home';
import Shop from './pages/Shop';
import Product from './pages/Product';
import Login from './pages/Login';
import Profile from './pages/Profile';
import Checkout from './pages/Checkout';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import DevPayment from './pages/DevPayment';
import Messages from './pages/Messages';
import About from './pages/About';
import MyReviews from './pages/MyReviews';
import Favorites from './pages/Favorites';
import Policy from './pages/Policy';
import AdminStore from './pages/admin/AdminStore';
import AdminPolicies from './pages/admin/AdminPolicies';
import AdminReports from './pages/admin/AdminReports';
import AdminCoupons from './pages/admin/AdminCoupons';
import AdminReviews from './pages/admin/AdminReviews';
import NotFound from './pages/NotFound';
import AdminLayout from './pages/admin/AdminLayout';
import Dashboard from './pages/admin/Dashboard';
import AdminProducts from './pages/admin/AdminProducts';
import AdminOrders from './pages/admin/AdminOrders';
import AdminMessages from './pages/admin/AdminMessages';
import AdminSettings from './pages/admin/AdminSettings';
import OrderSlip from './pages/admin/OrderSlip';
import AdminAccount from './pages/admin/AdminAccount';
import AdminFrete from './pages/admin/AdminFrete';
import AdminAbout from './pages/admin/AdminAbout';
import AdminCollections from './pages/admin/AdminCollections';
import { isFirebaseReady } from './firebase';
import { setAppArea } from './lib/pwa';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();
  const inAdmin = pathname.startsWith('/admin');
  useEffect(() => {
    setAppArea(inAdmin);
  }, [inAdmin]);

  return (
    <>
      <ScrollToTop />
      {!isFirebaseReady && !inAdmin && (
        <div className="demo-bar">
          Modo demonstração: as velas são exemplos e o login fica desligado até o Firebase ser configurado.
          <Link to="/admin">Ver o painel do dono</Link>
        </div>
      )}
      {!inAdmin && <Header />}
      <main className={inAdmin ? '' : 'site-main'}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/loja" element={<Shop />} />
          <Route path="/produto/:id" element={<Product />} />
          <Route path="/sobre" element={<About />} />
          <Route path="/politicas/:slug" element={<Policy />} />
          <Route path="/politicas" element={<Navigate to="/politicas/trocas-e-devolucoes" replace />} />
          <Route path="/entrar" element={<Login />} />
          <Route path="/perfil" element={<RequireAuth><Profile /></RequireAuth>} />
          <Route path="/finalizar" element={<RequireAuth><Checkout /></RequireAuth>} />
          <Route path="/pedidos" element={<RequireAuth><Orders /></RequireAuth>} />
          <Route path="/pedidos/:id" element={<RequireAuth><OrderDetail /></RequireAuth>} />
          {import.meta.env.DEV && <Route path="/dev/pagamento" element={<DevPayment />} />}
          <Route path="/favoritos" element={<Favorites />} />
          <Route path="/avaliacoes" element={<RequireAuth><MyReviews /></RequireAuth>} />
          <Route path="/mensagens" element={<RequireAuth><Messages /></RequireAuth>} />
          <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
            <Route index element={<Dashboard />} />
            <Route path="produtos" element={<AdminProducts />} />
            <Route path="pedidos" element={<AdminOrders />} />
            <Route path="mensagens" element={<AdminMessages />} />
            <Route path="pagina-inicial" element={<AdminSettings />} />
            <Route path="frete" element={<AdminFrete />} />
            <Route path="atelier" element={<AdminAbout />} />
            <Route path="colecoes" element={<AdminCollections />} />
            <Route path="avaliacoes" element={<AdminReviews />} />
            <Route path="loja" element={<AdminStore />} />
            <Route path="politicas" element={<AdminPolicies />} />
            <Route path="relatorios" element={<AdminReports />} />
            <Route path="cupons" element={<AdminCoupons />} />
            <Route path="conta" element={<AdminAccount />} />
          </Route>
          <Route path="/admin/pedidos/:id/ficha" element={<RequireAdmin><OrderSlip /></RequireAdmin>} />
          <Route path="/carrinho" element={<Navigate to="/loja" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!inAdmin && <Footer />}
      {!inAdmin && <CartDrawer />}
      {!inAdmin && <WhatsAppFloat />}
      <Analytics />
    </>
  );
}
