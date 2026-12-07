import { lazy, Suspense, type ComponentType } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { NotFound } from './components/public/NotFound';
import { ToastProvider } from './contexts/ToastContext';
import { ConfirmProvider } from './contexts/ConfirmContext';
import { SiteProvider } from './contexts/SiteContext';
import { PublicLayout } from './components/layout/PublicLayout';
import { Home } from './pages/public/Home';
import { RequirePermission } from './components/admin/RequirePermission';
import { QuoteProvider } from './contexts/QuoteContext';
import { I18nProvider } from './i18n/I18nContext';
import { SEGMENTS, type Lang } from './i18n/paths';

// Cada página vira um arquivo separado, baixado só quando alguém abre a página.
// Quem visita o site não baixa o código do painel, e vice-versa. A home fica no
// arquivo principal, porque é a porta de entrada mais comum.
// (As páginas exportam com nome; lazy() precisa de um export default.)
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((module) => ({ default: module[name] })));

const AdminLayout = page(() => import('./components/layout/AdminLayout'), 'AdminLayout');
const Login = page(() => import('./pages/admin/Login'), 'Login');
const Dashboard = page(() => import('./pages/admin/Dashboard'), 'Dashboard');
const ProductsList = page(() => import('./pages/admin/ProductsList'), 'ProductsList');
const ProductForm = page(() => import('./pages/admin/ProductForm'), 'ProductForm');
const CollectionsList = page(() => import('./pages/admin/CollectionsList'), 'CollectionsList');
const CollectionForm = page(() => import('./pages/admin/CollectionForm'), 'CollectionForm');
const Settings = page(() => import('./pages/admin/Settings'), 'Settings');
const Catalog = page(() => import('./pages/public/Catalog'), 'Catalog');
const ProductDetails = page(() => import('./pages/public/ProductDetails'), 'ProductDetails');
const About = page(() => import('./pages/public/About'), 'About');
const Contact = page(() => import('./pages/public/Contact'), 'Contact');
const News = page(() => import('./pages/public/News'), 'News');
const NewsArticle = page(() => import('./pages/public/NewsArticle'), 'NewsArticle');
const NewsList = page(() => import('./pages/admin/NewsList'), 'NewsList');
const NewsForm = page(() => import('./pages/admin/NewsForm'), 'NewsForm');
const UsersList = page(() => import('./pages/admin/UsersList'), 'UsersList');
const UserForm = page(() => import('./pages/admin/UserForm'), 'UserForm');
const Account = page(() => import('./pages/admin/Account'), 'Account');
const ActivityLog = page(() => import('./pages/admin/ActivityLog'), 'ActivityLog');
const QuoteList = page(() => import('./pages/public/QuoteList'), 'QuoteList');
const ClientsList = page(() => import('./pages/admin/ClientsList'), 'ClientsList');
const TranslationsReview = page(() => import('./pages/admin/TranslationsReview'), 'TranslationsReview');
const EntityTranslation = page(() => import('./pages/admin/EntityTranslation'), 'EntityTranslation');
const ClientForm = page(() => import('./pages/admin/ClientForm'), 'ClientForm');

/** Páginas do site público. Em inglês, o primeiro trecho do endereço é traduzido (i18n/paths.ts). */
function publicPages(lang: Lang) {
  const seg = (pt: string) => (lang === 'en' ? SEGMENTS[pt] : pt);
  return (
    <>
      <Route index element={<Home />} />
      <Route path={seg('catalogo')} element={<Catalog />} />
      <Route path={`${seg('molde')}/:slug`} element={<ProductDetails />} />
      <Route path={seg('sobre')} element={<About />} />
      <Route path={seg('noticias')} element={<News />} />
      <Route path={`${seg('noticias')}/:slug`} element={<NewsArticle />} />
      <Route path={seg('contato')} element={<Contact />} />
      <Route path={seg('orcamento')} element={<QuoteList />} />
      {/* Endereço desconhecido: página 404, com o cabeçalho e o rodapé do site. */}
      <Route path="*" element={<NotFound />} />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
    <I18nProvider>
    <SiteProvider>
    <QuoteProvider>
    <ToastProvider>
      <ConfirmProvider>
          {/* Enquanto o arquivo do painel ou do login chega. As páginas dentro dos
              layouts têm o próprio aviso de carregamento (Outlet). */}
          <Suspense fallback={<div className="min-h-screen bg-surface" />}>
          <Routes>
            {/* Site público: português na raiz, inglês em /en */}
            <Route path="/" element={<PublicLayout />}>{publicPages('pt')}</Route>
            <Route path="/en" element={<PublicLayout />}>{publicPages('en')}</Route>
            
            {/* Admin Login */}
            <Route path="/admin/login" element={<Login />} />

            {/* Admin Area */}
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="produtos" element={<RequirePermission permission="products"><ProductsList /></RequirePermission>} />
              <Route path="produtos/novo" element={<RequirePermission permission="products"><ProductForm /></RequirePermission>} />
              <Route path="produtos/:id" element={<RequirePermission permission="products"><ProductForm /></RequirePermission>} />
              <Route path="colecoes" element={<RequirePermission permission="collections"><CollectionsList /></RequirePermission>} />
              <Route path="colecoes/nova" element={<RequirePermission permission="collections"><CollectionForm /></RequirePermission>} />
              <Route path="colecoes/:id" element={<RequirePermission permission="collections"><CollectionForm /></RequirePermission>} />
              <Route path="noticias" element={<RequirePermission permission="news"><NewsList /></RequirePermission>} />
              <Route path="noticias/nova" element={<RequirePermission permission="news"><NewsForm /></RequirePermission>} />
              <Route path="noticias/:id" element={<RequirePermission permission="news"><NewsForm /></RequirePermission>} />
              <Route path="configuracoes" element={<RequirePermission permission="settings"><Settings /></RequirePermission>} />
              <Route path="usuarios" element={<RequirePermission permission="users"><UsersList /></RequirePermission>} />
              <Route path="usuarios/novo" element={<RequirePermission permission="users"><UserForm /></RequirePermission>} />
              <Route path="usuarios/:id" element={<RequirePermission permission="users"><UserForm /></RequirePermission>} />
              <Route path="clientes" element={<RequirePermission permission="clients"><ClientsList /></RequirePermission>} />
              <Route path="clientes/novo" element={<RequirePermission permission="clients"><ClientForm /></RequirePermission>} />
              <Route path="clientes/:id" element={<RequirePermission permission="clients"><ClientForm /></RequirePermission>} />
              <Route path="traducoes" element={<TranslationsReview />} />
              <Route path="traducoes/:type/:id" element={<EntityTranslation />} />
              <Route path="atividades" element={<RequirePermission permission="users"><ActivityLog /></RequirePermission>} />
              <Route path="minha-conta" element={<Account />} />
            </Route>

          </Routes>
          </Suspense>
      </ConfirmProvider>
    </ToastProvider>
    </QuoteProvider>
    </SiteProvider>
    </I18nProvider>
    </BrowserRouter>
  );
}