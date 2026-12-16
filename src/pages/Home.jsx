import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  motion,
  AnimatePresence,
  useReducedMotion,
  useScroll,
  useSpring,
} from 'framer-motion';
import { routes } from '../utils/routes';
import { useAuth } from '../contexts/useAuth';
import {
  ScanLine,
  SlidersHorizontal,
  HeartPulse,
  Users,
  QrCode,
  EyeOff,
  Eye,
  ShieldCheck,
  ArrowRight,
  Phone,
  Bike,
  Gauge,
  Car,
  PawPrint,
  Backpack,
  Mountain,
  UserPlus,
  Package,
  User,
  Droplet,
  AlertTriangle,
  MapPin,
  ChevronsRight,
} from 'lucide-react';
import { Card } from '../components/ui';
import Seo from '../components/Seo';
import { HeroSection } from '../components/HeroSection';
import { Reveal, SectionHeading, Accordion } from '../components/Section';
import { homeFaqs } from '../data/faqs';
import { productPlans } from '../data/products';
import { PlanCard } from '../components/PlanCard';
import { STICKER_DESIGNS, stickerImageUrl, stickerLabel } from '../config/stickerDesigns';

const EASE = [0.22, 1, 0.36, 1];

/* ------------------------------------------------------------------ */
/* Datos                                                               */
/* ------------------------------------------------------------------ */

/* Solo dos planes en el inicio; el catálogo completo vive en Productos. */
const FEATURED_PLANS = ['Perfil individual', 'Familiar x3'];
const featured = FEATURED_PLANS.map((name) => productPlans.find((p) => p.name === name)).filter(Boolean);
const homePlans = featured.length === FEATURED_PLANS.length ? featured : productPlans.slice(0, 2);

/* Diseños reales de stickers (los mismos del catálogo), máximo 4 en el inicio. */
const stickerPreview = ((STICKER_DESIGNS || []).filter((d) => !d.adminOnly)).slice(0, 4).map((design) => ({
  design,
  variant: design.variants?.[0],
}));

/* Cinta de públicos */
const marquee = [
  { icon: Gauge, t: 'Motociclistas' },
  { icon: Bike, t: 'Ciclistas' },
  { icon: Car, t: 'Viajeros y conductores' },
  { icon: Mountain, t: 'Deportistas' },
  { icon: Users, t: 'Familias' },
  { icon: PawPrint, t: 'Mascotas' },
];

const steps = [
  { icon: UserPlus, title: 'Crea tu perfil', text: 'Para ti, un familiar o tu mascota.' },
  { icon: SlidersHorizontal, title: 'Elige qué compartir', text: 'Agrega contactos y decide qué se ve.' },
  { icon: Package, title: 'Pide tus stickers', text: 'Escoge el diseño. Tu QR se activa al pagar.' },
  { icon: ScanLine, title: 'Pégalo y listo', text: 'Quien lo escanee verá solo lo que autorizaste.' },
];

/* Lo que ocurre al escanear */
const scene = [
  { icon: ScanLine, text: 'Escanean con la cámara' },
  { icon: HeartPulse, text: 'Ven lo que autorizaste' },
  { icon: Phone, text: 'Llaman a tu contacto' },
];

const privacyPoints = [
  { icon: EyeOff, t: 'Lo privado, privado', d: 'Lo que no marcas nunca aparece.' },
  { icon: QrCode, t: 'QR sin datos', d: 'Solo guarda un código aleatorio.' },
  { icon: ScanLine, t: 'Escaneos registrados', d: 'Cada lectura queda guardada.' },
  { icon: ShieldCheck, t: 'Bloqueo al instante', d: 'Si pierdes un sticker, lo desactivas.' },
];

/* Campos del demo interactivo de privacidad */
const demoFields = [
  { id: 'name', icon: User, label: 'Nombre', on: true },
  { id: 'contact', icon: Phone, label: 'Contacto de emergencia', on: true },
  { id: 'blood', icon: Droplet, label: 'Grupo sanguíneo', on: false },
  { id: 'allergy', icon: AlertTriangle, label: 'Alergias', on: false },
];

/* Para quién: una sola sección, una línea por público */
const audiences = [
  { icon: Gauge, title: 'Motociclistas', text: 'En el casco o en la moto.' },
  { icon: Bike, title: 'Ciclistas', text: 'En la bici o en el casco.' },
  { icon: Car, title: 'Viajeros y conductores', text: 'Contactos a la mano en ruta.' },
  { icon: Backpack, title: 'Deportistas', text: 'Para entrenar y salir al aire libre.' },
  { icon: Users, title: 'Familias', text: 'Un perfil para cada integrante.' },
  { icon: PawPrint, title: 'Mascotas', text: 'Quien la encuentre podrá contactarte.' },
];

const cities = ['Bogotá', 'Facatativá', 'Bojacá', 'Mosquera', 'Madrid', 'Funza'];

/* Datos estructurados para resultados enriquecidos en Google. */
const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: homeFaqs.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
};

/* ------------------------------------------------------------------ */
/* Piezas reutilizables                                                */
/* ------------------------------------------------------------------ */

/** Barra de progreso de lectura, fija arriba. */
const ScrollProgress = () => {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.3 });
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-brand-400 via-brand-500 to-brand-700"
    />
  );
};

/** Tarjeta con reflejo que sigue al cursor. */
const SpotlightCard = ({ children, className = '' }) => {
  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return (
    <Card className={`group relative h-full overflow-hidden transition-transform duration-200 active:scale-[0.99] ${className}`} onMouseMove={onMove}>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            'radial-gradient(320px circle at var(--mx, 50%) var(--my, 50%), rgba(159,18,57,0.10), transparent 70%)',
        }}
      />
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-0.5 origin-left scale-x-0 bg-gradient-to-r from-brand-500 to-brand-400 transition-transform duration-500 group-hover:scale-x-100"
      />
      <div className="relative">{children}</div>
    </Card>
  );
};

/** Enlace de texto con flecha animada. */
const TextLink = ({ to, children, dark = false }) => (
  <Link
    to={to}
    className={`group inline-flex min-h-[44px] items-center gap-2 font-semibold transition-colors ${
      dark ? 'text-brand-300 hover:text-white' : 'text-brand-500 hover:text-brand-600'
    }`}
  >
    {children}
    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
  </Link>
);

/** Cinta que se desplaza sola con los públicos del servicio. */
const Marquee = () => {
  const reduce = useReducedMotion();
  const items = [...marquee, ...marquee];
  return (
    <div className="overflow-hidden border-y border-brand-900/40 bg-brand-900 py-3 text-white" aria-label="Para quién es">
      <motion.ul
        className="flex w-max gap-10 pr-10"
        animate={reduce ? undefined : { x: ['0%', '-50%'] }}
        transition={{ duration: 32, repeat: Infinity, ease: 'linear' }}
      >
        {items.map(({ icon: Icon, t }, i) => (
          <li
            key={`${t}-${i}`}
            aria-hidden={i >= marquee.length ? 'true' : undefined}
            className="flex items-center gap-2.5 whitespace-nowrap text-sm font-semibold"
          >
            <Icon className="h-4 w-4 text-brand-200" aria-hidden="true" />
            {t}
            <span className="ml-8 h-1 w-1 rounded-full bg-white/40" aria-hidden="true" />
          </li>
        ))}
      </motion.ul>
    </div>
  );
};

/** Demo: el visitante prueba qué datos mostraría su QR. */
const PrivacyDemo = () => {
  const [fields, setFields] = useState(() => Object.fromEntries(demoFields.map((f) => [f.id, f.on])));
  const count = Object.values(fields).filter(Boolean).length;
  const toggle = (id) => setFields((f) => ({ ...f, [id]: !f[id] }));

  return (
    <div className="rounded-2xl border border-white/15 bg-white p-4 text-neutral-900 shadow-card sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold">Pruébalo: tú decides</p>
          <p className="mt-0.5 text-xs text-text-secondary">Toca un dato para mostrarlo u ocultarlo.</p>
        </div>
        <span className="flex-none rounded-full bg-brand-500/10 px-2.5 py-1 text-xs font-semibold text-brand-500" aria-live="polite">
          {count} de {demoFields.length} visibles
        </span>
      </div>

      <ul className="space-y-2">
        {demoFields.map(({ id, icon: Icon, label }) => {
          const on = fields[id];
          return (
            <li key={id}>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => toggle(id)}
                className={`flex min-h-[56px] w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  on ? 'border-brand-500/40 bg-brand-50' : 'border-border bg-neutral-50'
                }`}
              >
                <span
                  className={`flex h-9 w-9 flex-none items-center justify-center rounded-lg transition-colors duration-300 ${
                    on ? 'bg-brand-500 text-white' : 'bg-neutral-200 text-text-secondary'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="mt-0.5 flex items-center gap-1 text-xs text-text-secondary">
                    {on ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span
                        key={on ? 'on' : 'off'}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 6 }}
                        transition={{ duration: 0.18 }}
                      >
                        {on ? 'Lo ve quien escanea' : 'Privado'}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className={`relative h-6 w-11 flex-none rounded-full transition-colors duration-300 ${on ? 'bg-brand-500' : 'bg-neutral-200'}`}
                >
                  <motion.span
                    className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow"
                    animate={{ left: on ? 22 : 2 }}
                    transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-center text-[11px] text-text-secondary">Demostración con datos de ejemplo.</p>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */

const hideScrollbar = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

export const Home = () => {
  const reduce = useReducedMotion();
  const { isAuthenticated } = useAuth();
  const primaryHref = isAuthenticated ? routes.dashboard : routes.register;
  const primaryLabel = isAuthenticated ? 'Ir a mi panel' : 'Crear mi perfil';

  return (
    // El <main id="contenido"> lo aporta PublicLayout.
    <div className="flex min-h-screen flex-col">
      <Seo
        title="Inicio"
        description="Identificación digital con código QR para personas y mascotas. Crea tu perfil, agrega contactos de emergencia y decide qué información compartes con stickers QR personalizados. Disponible en todo Colombia, con envíos a cualquier ciudad."
        jsonLd={faqJsonLd}
        breadcrumbs={[{ name: 'Inicio', url: '/' }]}
        cities={cities}
      />
      <ScrollProgress />

      <HeroSection />
      <Marquee />

      {/* CÓMO FUNCIONA */}
      <section id="como-funciona" className="section scroll-mt-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Cómo funciona"
            title="Empieza en cuatro pasos"
            subtitle="Del registro al sticker, sin complicaciones."
          />
          <ol className="relative grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4 lg:gap-6">
            <motion.span
              aria-hidden="true"
              className="absolute left-[12%] right-[12%] top-[3.25rem] hidden h-px origin-left bg-gradient-to-r from-brand-500/20 via-brand-500/50 to-brand-500/20 lg:block"
              initial={reduce ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 1.1, delay: 0.2, ease: EASE }}
            />
            {steps.map(({ icon: Icon, title, text }, i) => (
              <Reveal as="li" key={title} delay={i * 0.1} className="relative list-none">
                <Card className="group relative flex h-full items-start gap-4 p-4 sm:flex-col sm:gap-5 sm:p-6">
                  <div className="relative flex-none">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-glow transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span
                      aria-hidden="true"
                      className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs font-bold text-brand-500 ring-2 ring-brand-500/30"
                    >
                      {i + 1}
                    </span>
                  </div>
                  <div>
                    <h3 className="mb-1 text-base font-bold text-neutral-900 sm:text-lg">
                      <span className="sr-only">Paso {i + 1}: </span>
                      {title}
                    </h3>
                    <p className="text-sm leading-relaxed text-text-secondary">{text}</p>
                  </div>
                </Card>
              </Reveal>
            ))}
          </ol>
          <div className="mt-8 flex flex-col items-center gap-2 sm:mt-10 sm:flex-row sm:justify-center sm:gap-8">
            <Link to={primaryHref} className="btn-primary group min-h-[48px] w-full px-6 text-sm sm:w-auto">
              {primaryLabel}
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
            </Link>
            <TextLink to={routes.howItWorks}>Ver el proceso completo</TextLink>
          </div>
        </div>
      </section>

      {/* QUÉ VE QUIEN ESCANEA + PRIVACIDAD (sección oscura) */}
      <section id="privacidad" className="section relative scroll-mt-20 overflow-hidden bg-brand-900 text-white">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl animate-float" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-brand-700/40 blur-3xl" aria-hidden="true" />
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-30" aria-hidden="true" />
        <div className="container-page relative">
          <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
            <Reveal>
              <span className="mb-4 inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-300">
                <span className="h-px w-6 bg-brand-300" aria-hidden="true" />
                Al escanear el QR
              </span>
              <h2 className="mb-3 text-3xl font-bold leading-tight [text-wrap:balance] lg:text-4xl">
                Quien escanea ve solo lo que tú autorizas
              </h2>
              <p className="mb-6 leading-relaxed text-white/80">
                Tú eliges cada dato, uno por uno. Lo demás permanece privado.
              </p>

              <ul className="mb-6 grid gap-2.5 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                {scene.map(({ icon: Icon, text }, i) => (
                  <li
                    key={text}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3 text-sm font-medium backdrop-blur-sm"
                  >
                    <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-brand-500 text-white shadow-glow">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="leading-snug">
                      <span className="sr-only">{i + 1}. </span>
                      {text}
                    </span>
                  </li>
                ))}
              </ul>

              <TextLink to={routes.privacy} dark>
                Cómo protegemos tu información
              </TextLink>
            </Reveal>
            <Reveal delay={0.1}>
              <PrivacyDemo />
            </Reveal>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-4 lg:grid-cols-4">
            {privacyPoints.map(({ icon: Icon, t, d }, i) => (
              <Reveal key={t} delay={i * 0.08} className="h-full">
                <div className="group h-full rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand-300/40 hover:bg-white/10 sm:p-5">
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-brand-300 transition-colors duration-300 group-hover:bg-brand-500 group-hover:text-white">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mb-1 text-sm font-semibold">{t}</h3>
                  <p className="text-xs leading-relaxed text-white/70">{d}</p>
                </div>
              </Reveal>
            ))}
          </div>

          <p className="mt-8 text-center text-xs leading-relaxed text-white/60">
            Requiere internet. Herramienta de apoyo: no reemplaza a los servicios oficiales de emergencia.
          </p>
        </div>
      </section>

      {/* PARA QUIÉN ES */}
      <section id="publico" className="section scroll-mt-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Para quién es"
            title="Una solución para cada situación"
            subtitle="Cada perfil tiene su propio QR."
          />
          <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
            {audiences.map(({ icon: Icon, title, text }, i) => (
              <Reveal as="li" key={title} delay={(i % 3) * 0.08} className="h-full list-none">
                <SpotlightCard className="p-4 sm:p-6">
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/10 text-brand-500 transition-all duration-300 group-hover:-rotate-6 group-hover:scale-110 group-hover:bg-brand-500 group-hover:text-white sm:mb-4 sm:h-14 sm:w-14">
                    <Icon className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
                  </span>
                  <h3 className="mb-1 text-sm font-bold leading-snug text-neutral-900 sm:text-lg">{title}</h3>
                  <p className="text-xs leading-relaxed text-text-secondary sm:text-sm">{text}</p>
                </SpotlightCard>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      {/* STICKERS Y PLANES */}
      <section id="productos" className="section section-alt scroll-mt-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Stickers"
            title="Tu QR, siempre a la vista"
            subtitle="Elige el diseño de tus stickers y tu plan. Pago único."
          />

          {stickerPreview.length > 0 && (
            <div className="mb-10 sm:mb-12">
              <ul className={`-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-4 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 ${hideScrollbar}`}>
                {stickerPreview.map(({ design, variant }, i) => (
                  <Reveal as="li" key={design.id} delay={i * 0.08} className="w-[44%] flex-none snap-center list-none sm:w-auto">
                    <Link
                      to={routes.products}
                      className="group block rounded-2xl border border-border bg-white p-3 transition-all duration-300 hover:-translate-y-1 hover:border-brand-500/40 hover:shadow-soft focus-ring sm:p-4"
                    >
                      {variant && (
                        <img
                          src={stickerImageUrl(variant)}
                          alt={stickerLabel(design.id, variant.color)}
                          width="160"
                          height="160"
                          loading="lazy"
                          decoding="async"
                          className="aspect-square w-full object-contain object-center transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-2"
                        />
                      )}
                      <p className="mt-2 text-center text-sm font-semibold text-neutral-900">{design.name}</p>
                    </Link>
                  </Reveal>
                ))}
              </ul>
              <p className="mt-2 flex items-center justify-center gap-1.5 text-xs font-medium text-text-secondary sm:hidden">
                Desliza para ver más
                <ChevronsRight className="h-4 w-4 text-brand-500" aria-hidden="true" />
              </p>
              <p className="mt-3 text-center text-sm text-text-secondary">Cada sticker lleva tu QR personal.</p>
            </div>
          )}

          <div
            className={`-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 pt-2 sm:-mx-6 sm:px-6 md:mx-auto md:grid md:max-w-4xl md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 md:pb-0 md:pt-0 ${hideScrollbar}`}
          >
            {homePlans.map((p, i) => (
              <Reveal key={p.name} delay={i * 0.1} className="w-[86%] flex-none snap-center sm:w-[60%] md:w-auto">
                <PlanCard plan={p} isAuthenticated={isAuthenticated} />
              </Reveal>
            ))}
          </div>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-xs font-medium text-text-secondary md:hidden">
            Desliza para ver más
            <ChevronsRight className="h-4 w-4 text-brand-500" aria-hidden="true" />
          </p>
          <div className="mt-8 text-center">
            <TextLink to={routes.products}>Ver todos los planes y diseños</TextLink>
          </div>
        </div>
      </section>

      {/* PREGUNTAS FRECUENTES */}
      <section id="faq" className="section scroll-mt-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Preguntas frecuentes"
            title="Resolvemos tus dudas"
            subtitle="Lo esencial antes de empezar."
          />
          <div className="mx-auto max-w-3xl">
            <Accordion items={homeFaqs} />
            <div className="mt-8 text-center">
              <TextLink to={routes.faq}>Ver todas las preguntas</TextLink>
            </div>
          </div>
        </div>
      </section>

      {/* LLAMADA FINAL + COBERTURA */}
      <section id="cobertura" className="relative isolate overflow-hidden bg-brand-900 py-14 text-white sm:py-20">
        <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl animate-float" aria-hidden="true" />
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-30" aria-hidden="true" />
        <div className="container-page relative text-center">
          <Reveal>
            <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 text-brand-300 ring-1 ring-white/20">
              <QrCode className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2 className="mx-auto mb-3 max-w-2xl text-3xl font-bold leading-tight [text-wrap:balance] sm:text-4xl">
              Identifica lo que más importa
            </h2>
            <p className="mx-auto mb-7 max-w-xl leading-relaxed text-white/80">
              Crea tu perfil y mantén tu información importante accesible con un código QR.
            </p>
            <Link
              to={primaryHref}
              className="group inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-lg bg-white px-8 text-sm font-semibold text-brand-600 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:w-auto"
            >
              {primaryLabel}
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
            </Link>
          </Reveal>

          <Reveal delay={0.1} className="mt-10">
            <p className="mb-3 flex items-center justify-center gap-2 text-sm font-medium text-white/80">
              <MapPin className="h-4 w-4 text-brand-300" aria-hidden="true" />
              Disponible en todo Colombia, con envíos a cualquier ciudad
            </p>
            <p className="mb-3 text-xs text-white/60">Algunas de nuestras ciudades principales</p>
            <ul className="mx-auto flex max-w-xl flex-wrap justify-center gap-2">
              {cities.map((city) => (
                <li key={city} className="rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-white/85 sm:text-sm">
                  {city}
                </li>
              ))}
              <li className="rounded-full border border-brand-300/40 bg-brand-500/30 px-3.5 py-1.5 text-xs font-semibold text-white sm:text-sm">
                y todo el país
              </li>
            </ul>
          </Reveal>
        </div>
      </section>
    </div>
  );
};

export default Home;