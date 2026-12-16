import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Truck, ChevronsRight, Sticker, CreditCard, QrCode, Palette, Package, ShieldCheck } from 'lucide-react';
import { routes } from '../utils/routes';
import { useAuth } from '../contexts/useAuth';
import api from '../api/client';
import { Card } from '../components/ui';
import Seo from '../components/Seo';
import { Reveal, PageHeader } from '../components/Section';
import {
  STICKER_DESIGNS,
  STICKER_COLORS,
  DEFAULT_STICKER,
  getVariant,
  pickColor,
  stickerImageUrl,
  stickerLabel,
} from '../config/stickerDesigns';

const formatAmount = (amount) => {
  try {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(Number(amount));
  } catch {
    return '$29.000';
  }
};

const hideScrollbar = '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

const STEP_ICONS = [Palette, CreditCard, QrCode, Truck];

const INCLUDES = [
  '1 perfil digital independiente',
  '1 código QR permanente y único',
  '2 stickers físicos con el mismo QR',
  'Página pública con la información que autorices',
];

const STEPS = [
  'Elige tu diseño',
  'Paga una sola vez',
  'Tu QR se activa',
  'Recibe y pega tus stickers',
];

const DESIGN_STORAGE_KEY = 'tqtc_selected_design';

const saveSelectedDesign = (selection) => {
  try {
    localStorage.setItem(DESIGN_STORAGE_KEY, JSON.stringify({ ...selection, variant: selection.color, updatedAt: Date.now() }));
  } catch {
    // Sin almacenamiento local: la selección vive solo en esta página.
  }
};

const DEFAULT_ROUTE = '/auth/registro';
const DEFAULT_DASHBOARD = '/panel';

export const Products = () => {
  const { isAuthenticated } = useAuth();
  const [stickerPrice, setStickerPrice] = useState(null);
  const [packages, setPackages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [colorsByDesign, setColorsByDesign] = useState(() =>
    Object.fromEntries(STICKER_DESIGNS.map((d) => [d.id, pickColor(d.id, DEFAULT_STICKER.color)]))
  );
  const [selected, setSelected] = useState(DEFAULT_STICKER);

  const selectSticker = (designId, color) => {
    const nextColor = pickColor(designId, color);
    const next = { designId, color: nextColor };
    setColorsByDesign((prev) => ({ ...prev, [designId]: nextColor }));
    setSelected(next);
    saveSelectedDesign(next);
  };

  useEffect(() => {
    let mounted = true;
    const loadCatalog = async () => {
      try {
        const [pRes, pkRes] = await Promise.all([
          api.get('/products'),
          api.get('/packages'),
        ]);
        if (!mounted) return;

        const list = pRes.data && pRes.data.products ? pRes.data.products : pRes.data || [];
        const sticker = list.find((p) => p && p.slug === 'sticker-qr-personalizado');
        if (mounted && sticker && sticker.price) setStickerPrice(formatAmount(sticker.price));

        setPackages(pkRes.data.packages || pkRes.data || []);
      } catch {
        setError('No se pudo cargar el catálogo. Inténtalo de nuevo.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    loadCatalog();
    return () => { mounted = false; };
  }, []);

  const registerRoute = (routes && routes.register) || DEFAULT_ROUTE;
  const dashboardRoute = (routes && routes.dashboard) || DEFAULT_DASHBOARD;

  const stickerProductName = 'Stickers QR personalizados';

  return (
    <div className="min-h-screen">
      <Seo
        title="Stickers QR personalizados"
        description="Compra stickers físicos con tu código QR de emergencia con envíos a todo Colombia, incluidas Bogotá, Facatativá, Bojacá, Mosquera, Madrid y Funza. Pack de 2 stickers con diseño a tu elección. Pago único, sin suscripción. Ideal para motociclistas, ciclistas, viajeros y mascotas."
        url="/productos"
        breadcrumbs={[
          { name: 'Inicio', url: '/' },
          { name: 'Stickers QR', url: '/productos' },
        ]}
        cities={['Bogotá', 'Facatativá', 'Bojacá', 'Mosquera', 'Madrid', 'Funza']}
        image="https://tuqrtecuida.com/og-image.png"
        imageAlt="Stickers QR personalizados de Tu QR te Cuida"
      />
      <PageHeader
        title="Stickers QR personalizados"
        subtitle="Elige tu diseño y lleva tu QR siempre a la vista."
        align="center"
      />

      {loading && (
        <div className="container-page pb-20" aria-busy="true" aria-label="Cargando catálogo">
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="h-80 animate-pulse rounded-2xl bg-brand-100/70 lg:col-span-5" />
            <div className="grid grid-cols-3 gap-3 lg:col-span-7">
              {Array.from({ length: STICKER_DESIGNS.length }).map((_, i) => (
                <div key={i} className="aspect-square animate-pulse rounded-2xl bg-brand-100/70" />
              ))}
            </div>
          </div>
        </div>
      )}

      {!loading && error && (
        <div className="container-page py-16 text-center">
          <p className="text-rose-700">{error}</p>
          <button onClick={() => window.location.reload()} className="btn-outline mt-4 min-h-[48px] px-5 text-sm">
            Reintentar
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          {/* ───── Oferta principal ───── */}
          <section className="pb-12 sm:pb-16">
            <div className="container-page grid items-start gap-8 lg:grid-cols-12">
              <Reveal className="lg:sticky lg:top-24 lg:col-span-5">
                <Card className="p-5 sm:p-6 lg:p-8">
                  <span className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1 text-xs font-semibold text-brand-500">
                    <Sticker size={13} aria-hidden="true" /> Pago único
                  </span>
                  <h2 className="text-xl font-bold text-neutral-900 sm:text-2xl">Paquete de 2 stickers</h2>
                  <p className="mt-2 text-4xl font-extrabold tracking-tight text-neutral-900">{stickerPrice || '$29.000'}</p>

                  <ul className="mt-5 space-y-3">
                    {(INCLUDES || []).map((text, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-sm text-neutral-900">
                        <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-brand-500/10 text-brand-500">
                          <Check size={13} strokeWidth={3} aria-hidden="true" />
                        </span>
                        <span className="leading-relaxed">{text}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="mt-5 text-sm text-text-secondary">
                    Tu diseño: <span className="font-semibold text-neutral-900">{stickerLabel(selected.designId, selected.color)}</span>
                  </p>

                  <Link to={isAuthenticated ? dashboardRoute : registerRoute} className="btn-primary mt-4 min-h-[52px] w-full px-5 text-sm">
                    {isAuthenticated ? 'Ir a mi panel' : 'Crear mi perfil y pedir'}
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>

                  <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-text-secondary">
                    <Truck size={14} className="mt-0.5 flex-none" aria-hidden="true" />
                    Confirmas el envío a domicilio antes de pagar.
                  </p>
                </Card>
              </Reveal>

              {/* Diseños: en móvil se desliza de lado */}
              <div className="min-w-0 lg:col-span-7">
                <h2 className="mb-4 flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-neutral-900 sm:mb-5 sm:text-2xl">
                  <Palette className="h-5 w-5 text-brand-500" aria-hidden="true" />
                  Elige entre {STICKER_DESIGNS.length} diseños
                </h2>
                <ul className={`-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0 ${hideScrollbar}`}>
                  {STICKER_DESIGNS.filter((d) => !d.adminOnly).map((design) => {
                    const color = colorsByDesign[design.id] || design.variants[0].color;
                    const variant = getVariant(design.id, color) || design.variants[0];
                    const isSelected = selected.designId === design.id;
                    return (
                      <li
                        key={`design-${design.id}`}
                        role="radio"
                        aria-checked={isSelected}
                        aria-label={`${design.name} · ${color}`}
                        tabIndex={0}
                        onClick={() => selectSticker(design.id, color)}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectSticker(design.id, color); } }}
                        className={`group w-[44%] flex-none snap-center cursor-pointer rounded-2xl border bg-white p-3 transition-all duration-300 hover:-translate-y-1 hover:border-brand-500/40 hover:shadow-soft focus-ring sm:w-auto sm:p-4 ${isSelected ? 'border-brand-500/60 bg-brand-50/40 ring-2 ring-brand-500/20' : 'border-border'}`}
                      >
                        <div className="relative overflow-hidden rounded-xl bg-white">
                          <img
                            src={stickerImageUrl(variant)}
                            alt={stickerLabel(design.id, color)}
                            width="160"
                            height="160"
                            loading="lazy"
                            decoding="async"
                            className="aspect-square w-full object-contain object-center transition-transform duration-500 group-hover:scale-105"
                          />
                          {isSelected && (
                            <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-brand-500 text-white" aria-hidden="true">
                              <Check size={11} strokeWidth={3} />
                            </span>
                          )}
                        </div>
                        <p className="mt-3 text-sm font-semibold text-neutral-900">{design.name}</p>
                        <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label={`Color de ${design.name}`}>
                          {design.variants.map((v) => {
                            const meta = STICKER_COLORS[v.color] || { label: v.color, hex: '#ffffff' };
                            const active = v.color === color;
                            return (
                              <button
                                key={v.color}
                                type="button"
                                role="radio"
                                aria-checked={active}
                                aria-label={meta.label}
                                title={meta.label}
                                onClick={(e) => { e.stopPropagation(); selectSticker(design.id, v.color); }}
                                className={`focus-ring inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${active ? 'border-brand-500 bg-brand-50/60 text-neutral-900' : 'border-border bg-white text-text-secondary hover:border-brand-500/40'}`}
                              >
                                <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full ring-1 ring-black/10" style={{ backgroundColor: meta.hex }} aria-hidden="true">
                                  {active && <Check size={9} className="text-white" strokeWidth={3.5} />}
                                </span>
                                {meta.label}
                              </button>
                            );
                          })}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {STICKER_DESIGNS.length > 2 && (
                  <p className="mt-1 flex items-center justify-center gap-1.5 text-xs font-medium text-text-secondary sm:hidden">
                    Desliza para ver más <ChevronsRight className="h-4 w-4 text-brand-500" aria-hidden="true" />
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* ───── Cómo funciona (corto, antes de los planes) ───── */}
          <section className="pb-12 sm:pb-16">
            <div className="container-page">
              <h2 className="mb-4 flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-neutral-900 sm:mb-6 sm:text-2xl">
                <ShieldCheck className="h-5 w-5 text-brand-500" aria-hidden="true" />
                Así de simple
              </h2>
              <ol className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {(STEPS || []).map((label, i) => {
                  const Icon = STEP_ICONS[i] || Check;
                  return (
                    <Reveal as="li" key={i} delay={i * 0.07} className="h-full">
                      <div className="relative flex h-full flex-col gap-3 rounded-2xl border border-border bg-white p-4 transition-all duration-300 hover:-translate-y-1 hover:border-brand-500/40 hover:shadow-soft">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-500/10 text-brand-500">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="text-sm font-semibold leading-snug text-neutral-900">{label}</span>
                        <span className="absolute right-3 top-3 text-2xl font-bold tabular-nums text-brand-200" aria-hidden="true">{i + 1}</span>
                      </div>
                    </Reveal>
                  );
                })}
              </ol>
            </div>
          </section>

          {/* ───── Catálogo de todos los planes ───── */}
          <section className="pb-20 sm:pb-24">
            <div className="container-page">
              <div className="mb-6 sm:mb-8">
                <h2 className="flex items-center gap-2.5 text-xl font-extrabold tracking-tight text-neutral-900 sm:text-2xl">
                  <Package className="h-5 w-5 text-brand-500" aria-hidden="true" />
                  Todos los planes
                </h2>
                <p className="mt-1.5 text-sm text-text-secondary">
                  Cada perfil incluye su propio QR permanente y 2 stickers físicos.
                </p>
              </div>

              {/* Móvil: se desliza de lado · sm+: grilla */}
              <ul className={`-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 pt-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 sm:pt-0 lg:grid-cols-3 ${hideScrollbar}`}>
                {(packages || [])
                  .filter((p) => p && p.is_active !== 0 && p.is_visible !== 0)
                  .map((plan, idx) => (
                    <li
                      key={plan.id || `plan-${idx}`}
                      className="flex w-[86%] flex-none snap-center flex-col rounded-2xl border border-border bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:border-brand-500/40 hover:shadow-soft sm:w-auto"
                    >
                      {plan.badge && (
                        <span className="mb-3 inline-block self-start rounded-full border border-brand-500/30 bg-brand-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-brand-500">
                          {plan.badge}
                        </span>
                      )}
                      <h3 className="mb-1 text-lg font-semibold text-neutral-900">{plan.name || 'Plan'}</h3>
                      <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
                        <span className="text-3xl font-extrabold text-neutral-900">{plan.price != null ? formatAmount(plan.price) : 'Consulta precio'}</span>
                        {plan.currency && <span className="text-xs font-medium text-text-secondary">/{plan.currency}</span>}
                      </div>
                      <p className="mb-4 text-sm leading-relaxed text-text-secondary">{plan.description || ''}</p>
                      <ul className="mb-6 flex-1 space-y-2 text-sm text-text-secondary">
                        {(plan.package_profiles || []).flatMap((pp) => [
                          `${pp.quantity_profiles || 1} perfil${pp.quantity_profiles > 1 ? 'es' : ''} de ${pp.profile_type === 'person' ? 'persona' : pp.profile_type === 'pet' ? 'mascota' : 'gestionado'}`,
                          `${pp.stickers_per_profile || 2} sticker${pp.stickers_per_profile > 1 ? 's' : ''} por perfil`,
                        ]).map((f, fIdx) => (
                          <li key={fIdx} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-500" aria-hidden="true" /> {f}
                          </li>
                        ))}
                        <li className="flex items-start gap-2">
                          <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-brand-500" aria-hidden="true" /> QR permanente por perfil
                        </li>
                      </ul>
                      <Link to={isAuthenticated ? routes.dashboardOrders : registerRoute} className="btn-primary min-h-[48px] w-full text-sm">
                        {isAuthenticated ? 'Comprar este paquete' : 'Crear cuenta para comprar'}
                      </Link>
                    </li>
                  ))}
                {(packages || []).length === 0 && (
                  <li className="col-span-full w-full py-10 text-center text-text-secondary">No hay paquetes disponibles en este momento.</li>
                )}
              </ul>
              {(packages || []).length > 1 && (
                <p className="mt-2 flex items-center justify-center gap-1.5 text-xs font-medium text-text-secondary sm:hidden">
                  Desliza para ver más planes <ChevronsRight className="h-4 w-4 text-brand-500" aria-hidden="true" />
                </p>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
};

export default Products;