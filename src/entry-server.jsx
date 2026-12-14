import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter, Routes, Route } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { AuthProvider } from './contexts/AuthProvider';

// Eager imports so renderToString never suspends on React.lazy components.
import Home from './pages/Home';
import Products from './pages/Products';
import HowItWorks from './pages/HowItWorks';
import Privacy from './pages/Privacy';
import Terms from './pages/legal/TermsAndConditions';
import PrivacyPolicy from './pages/legal/PrivacyPolicy';
import FAQ from './pages/FAQ';
import Contact from './pages/Contact';
import NotFound from './pages/NotFound';

const PUBLIC_ROUTES = [
  { path: '/', element: <Home /> },
  { path: '/productos', element: <Products /> },
  { path: '/como-funciona', element: <HowItWorks /> },
  { path: '/privacidad', element: <Privacy /> },
  { path: '/terminos-y-condiciones', element: <Terms /> },
  { path: '/politica-de-privacidad', element: <PrivacyPolicy /> },
  { path: '/preguntas-frecuentes', element: <FAQ /> },
  { path: '/contacto', element: <Contact /> },
];

export default function render(url) {
  const helmetContext = {};
  const html = renderToString(
    <HelmetProvider context={helmetContext}>
      <AuthProvider>
        <StaticRouter location={url}>
          <Routes>
            {PUBLIC_ROUTES.map(({ path, element }) => (
              <Route key={path} path={path} element={element} />
            ))}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </StaticRouter>
      </AuthProvider>
    </HelmetProvider>
  );
  return { html, helmet: helmetContext };
}
