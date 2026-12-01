import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AdminLayout } from './components/layout/AdminLayout';
import { Login } from './pages/admin/Login';
import { Dashboard } from './pages/admin/Dashboard';
import { ProductsList } from './pages/admin/ProductsList';
import { ProductForm } from './pages/admin/ProductForm';
import { CollectionsList } from './pages/admin/CollectionsList';
import { CollectionForm } from './pages/admin/CollectionForm';
import { ToastProvider } from './contexts/ToastContext';
import { ConfirmProvider } from './contexts/ConfirmContext';
import { SiteProvider } from './contexts/SiteContext';
import { Settings } from './pages/admin/Settings';
import { PublicLayout } from './components/layout/PublicLayout';
import { Home } from './pages/public/Home';
import { Catalog } from './pages/public/Catalog';
import { ProductDetails } from './pages/public/ProductDetails';
import { About } from './pages/public/About';
import { Contact } from './pages/public/Contact';
import { News } from './pages/public/News';
import { NewsArticle } from './pages/public/NewsArticle';
import { NewsList } from './pages/admin/NewsList';
import { NewsForm } from './pages/admin/NewsForm';
import { UsersList } from './pages/admin/UsersList';
import { UserForm } from './pages/admin/UserForm';
import { Account } from './pages/admin/Account';
import { ActivityLog } from './pages/admin/ActivityLog';
import { RequirePermission } from './components/admin/RequirePermission';
import { QuoteProvider } from './contexts/QuoteContext';
import { QuoteList } from './pages/public/QuoteList';
import { ClientsList } from './pages/admin/ClientsList';
import { TranslationsReview } from './pages/admin/TranslationsReview';
import { EntityTranslation } from './pages/admin/EntityTranslation';
import { I18nProvider } from './i18n/I18nContext';
import { SEGMENTS, type Lang } from './i18n/paths';
import { ClientForm } from './pages/admin/ClientForm';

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
          <Routes>
            {/* Site público: português na raiz, inglês em /en */}
            <Route path="/" element={<PublicLayout />}>{publicPages('pt')}</Route>
            <Route path="/en" element={<PublicLayout />}>{publicPages('en')}</Route>
            <Route path="/en/*" element={<Navigate to="/en" replace />} />
            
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

            {/* Catch all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
      </ConfirmProvider>
    </ToastProvider>
    </QuoteProvider>
    </SiteProvider>
    </I18nProvider>
    </BrowserRouter>
  );
}