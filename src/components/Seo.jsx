import { Helmet } from 'react-helmet-async';
import PropTypes from 'prop-types';

const SITE_NAME = 'Tu QR te Cuida';
const SITE_URL = 'https://tuqrtecuida.com';
const DEFAULT_IMAGE = `${SITE_URL}/logo.jpg`;
const DEFAULT_DESCRIPTION =
  'Tu QR te Cuida: tu perfil digital de emergencia con código QR en Bogotá y zona sabana. Información médica, contactos de emergencia y stickers físicos para motociclistas, ciclistas, viajeros y mascotas.';

// Ciudades objetivo para SEO local (zona sabana de Bogotá)
const LOCAL_CITIES = ['Bogotá', 'Facatativá', 'Bojacá', 'Mosquera', 'Madrid', 'Funza'];

const clamp = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

const normalizePath = (url) => {
  if (!url) return '';
  const path = `/${url.replace(/^\/+/, '')}`.split(/[?#]/)[0];
  return path === '/' ? '' : path.replace(/\/+$/, '');
};

const imageType = (src) => {
  if (/\.png$/i.test(src)) return 'image/png';
  if (/\.jpe?g$/i.test(src)) return 'image/jpeg';
  if (/\.webp$/i.test(src)) return 'image/webp';
  return undefined;
};

const breadcrumbsJsonLd = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, i) => {
    const url = item.url ? (item.url.startsWith('http') ? item.url : `${SITE_URL}${item.url}`) : SITE_URL;
    return {
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: url,
    };
  }),
});

const localBusinessJsonLd = (extra = {}) => ({
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  legalName: 'Tu QR te Cuida — MasterCode Company',
  url: SITE_URL,
  telephone: '+57 300 000 0000',
  email: 'contacto@tuqrtecuida.com',
  logo: `${SITE_URL}/logo.jpg`,
  image: DEFAULT_IMAGE,
  description: DEFAULT_DESCRIPTION,
  priceRange: '$$',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Cra 7 # 72-21',
    addressLocality: 'Bogotá',
    addressRegion: 'Cundinamarca',
    postalCode: '110221',
    addressCountry: 'CO',
  },
  geo: {
    '@type': 'GeoCoordinates',
    latitude: 4.711,
    longitude: -74.0721,
  },
  serviceArea: {
    '@type': 'Place',
    name: 'Bogotá y zona sabana occidental',
    hasPart: LOCAL_CITIES.map((city) => ({ '@type': 'City', name: city })),
  },
  areaServed: LOCAL_CITIES.map((city) => ({ '@type': 'City', name: city })),
  openingHours: 'Mo-Su 00:00-23:59',
  availableChannel: {
    '@type': 'ServiceChannel',
    serviceType: 'Emergency profile QR',
    availableLanguage: ['es', 'en'],
  },
  sameAs: [
    'https://www.youtube.com/@TuQRTeCuida',
    'https://x.com/TuQRTeCuida',
    'https://www.instagram.com/tuqrtecuida/',
    'https://www.tiktok.com/@tuqrtecuida_?lang=es',
    'https://www.facebook.com/profile.php?id=61596759537102',
    'https://wa.me/573000000000',
  ],
  founder: {
    '@type': 'Organization',
    name: 'MasterCode Company',
    url: 'https://mastercodecompany.com/',
  },
  foundedDate: '2026',
  parentOrganization: {
    '@type': 'Organization',
    name: 'MasterCode Company',
    url: 'https://mastercodecompany.com/',
  },
  knowsAbout: [
    'QR emergencia',
    'perfil digital emergencia',
    'código QR seguridad',
    'información médica emergencia',
    'contactos de emergencia',
    'seguridad vial',
    'motociclistas',
    'ciclistas',
    'viajeros',
    'mascotas',
    'stickers QR',
    ...LOCAL_CITIES,
  ],
  ...extra,
});

const websiteJsonLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: 'es-CO',
  publisher: { '@id': `${SITE_URL}/#organization` },
  potentialAction: {
    '@type': 'SearchAction',
    target: `${SITE_URL}/buscar?q={search_term_string}`,
    'query-input': 'required name=search_term_string',
  },
});

const orgJsonLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/favicon.svg`,
  founder: { '@type': 'Organization', name: 'MasterCode Company', url: 'https://mastercodecompany.com/' },
});

const Seo = ({
  title,
  description,
  url,
  keywords,
  noindex = false,
  image,
  imageAlt,
  type = 'website',
  jsonLd,
  breadcrumbs,
  cities,
  noLocalSchema = false,
}) => {
  const path = normalizePath(url);
  const fullTitle = title ? `${title} — ${SITE_NAME}` : `${SITE_NAME} — Perfil digital de emergencia con QR`;
  const fullDescription = clamp(description || DEFAULT_DESCRIPTION, 160);
  const canonical = `${SITE_URL}${path}`;
  const ogImage = image || DEFAULT_IMAGE;
  const ogAlt = imageAlt || `${SITE_NAME}: perfil digital de emergencia con código QR`;
  const ogType = imageType(ogImage);
  const isHome = path === '';

  // Keywords con SEO local
  const localKeywords = [
    'QR emergencia',
    'perfil digital emergencia',
    'código QR seguridad',
    'información médica emergencia',
    'contactos de emergencia',
    'seguridad vial',
    'motociclistas',
    'ciclistas',
    'viajeros',
    'mascotas',
    'stickers QR',
    ...(cities || LOCAL_CITIES),
    'tuqrtecuida.com',
  ];
  const finalKeywords = keywords ? `${keywords}, ${localKeywords.join(', ')}` : localKeywords.join(', ');

  const graphs = [];
  if (!noindex && isHome) graphs.push(orgJsonLd(), websiteJsonLd());
  if (!noLocalSchema) graphs.push(localBusinessJsonLd());
  if (breadcrumbs) graphs.push(breadcrumbsJsonLd(breadcrumbs));
  if (jsonLd) graphs.push(...(Array.isArray(jsonLd) ? jsonLd : [jsonLd]));

  return (
    <Helmet>
      <html lang="es-CO" />
      <title>{fullTitle}</title>
      <meta name="description" content={fullDescription} />
      {finalKeywords && <meta name="keywords" content={finalKeywords} />}
      <meta name="author" content="MasterCode Company" />
      <meta name="publisher" content="MasterCode Company" />
      <meta name="language" content="es-CO" />
      <meta name="geo.placename" content="Bogotá, Colombia" />
      <meta name="geo.position" content="4.7110;-74.0721" />
      <meta name="geo.region" content="CO-BOG" />
      <meta name="revisit-after" content="7 days" />
      <meta name="distribution" content="global" />
      <meta name="rating" content="general" />
      <meta
        name="robots"
        content={noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}
      />
      <meta name="googlebot" content="index, follow, max-image-preview:large" />
      <meta name="bingbot" content="index, follow" />
      <meta name="theme-color" content="#9F1239" />
      <meta name="format-detection" content="telephone=no" />
      <meta name="apple-mobile-web-app-title" content={SITE_NAME} />
      <meta name="application-name" content={SITE_NAME} />

      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={fullDescription} />
      <meta property="og:locale" content="es_CO" />
      <meta property="og:locale:alternate" content="es_ES" />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:image:secure_url" content={ogImage} />
      <meta property="og:image:type" content={ogType || 'image/png'} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:alt" content={ogAlt} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:site" content="@tuqrcuida" />
      <meta name="twitter:creator" content="@tuqrcuida" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={fullDescription} />
      <meta name="twitter:image" content={ogImage} />
      <meta name="twitter:image:alt" content={ogAlt} />
      <meta name="twitter:domain" content="tuqrtecuida.com" />

      <meta name="whatsapp:title" content={fullTitle} />
      <meta name="whatsapp:description" content={fullDescription} />
      <meta name="whatsapp:image" content={ogImage} />

      {!noindex && <link rel="canonical" href={canonical} />}
      {!noindex && <link rel="alternate" hrefLang="es-CO" href={canonical} />}
      {!noindex && <link rel="alternate" hrefLang="x-default" href={canonical} />}
      <link rel="icon" type="image/x-icon" href="/favicon.ico" />
      <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />

      {graphs.map((graph, i) => (
        <script key={i} type="application/ld+json">
          {JSON.stringify(graph)}
        </script>
      ))}
    </Helmet>
  );
};

Seo.propTypes = {
  title: PropTypes.string,
  description: PropTypes.string,
  url: PropTypes.string,
  keywords: PropTypes.string,
  noindex: PropTypes.bool,
  image: PropTypes.string,
  imageAlt: PropTypes.string,
  type: PropTypes.oneOf(['website', 'article']),
  jsonLd: PropTypes.oneOfType([PropTypes.object, PropTypes.arrayOf(PropTypes.object)]),
  breadcrumbs: PropTypes.arrayOf(
    PropTypes.shape({ name: PropTypes.string.isRequired, url: PropTypes.string })
  ),
  cities: PropTypes.arrayOf(PropTypes.string),
  noLocalSchema: PropTypes.bool,
};

export default Seo;
