import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Package, QrCode, Check, ArrowRight, AlertTriangle, RotateCcw, Ban, Undo2, Plus, CreditCard, Loader2, Truck, ShieldCheck, Users, Dog, RefreshCw } from 'lucide-react';
import api from '../../api/client';
import { routes } from '../../utils/routes';
import { useToast } from '../../components/useToast';
import { PageTitle, PageLoader, EmptyState } from '../../components/DashPage';
import { Badge } from '../../components/ui-kit';
import Modal from '../../components/Modal';
import { Button } from '../../components/ui';
import {
  STICKER_DESIGNS,
  STICKER_COLORS,
  DEFAULT_STICKER,
  getVariant,
  pickColor,
  stickerImageUrl,
  stickerLabel,
} from '../../config/stickerDesigns';

const panel = 'rounded-2xl border border-border bg-white shadow-[0_12px_40px_-20px_rgba(159,18,57,0.25)]';

/* Tiempo máximo de espera para una petición antes de considerar que falló. */
const REQUEST_TIMEOUT_MS = 30000;

/* ───────── Formato ───────── */
const formatAmount = (amount, currency) => {
  if (amount === null || amount === undefined || amount === '') return '—';
  try {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: currency || 'COP', maximumFractionDigits: 0 }).format(Number(amount));
  } catch {
    return `${amount} ${currency || ''}`.trim();
  }
};

const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
};

/* ───────── Etiquetas y tonos de estado de pedido ───────── */
const commercialLabels = {
  draft: 'Borrador', pending_confirmation: 'Por confirmar', pending_payment: 'Por pagar', paid: 'Pagado',
  preparing: 'En preparación', shipped: 'Enviado', delivered: 'Entregado', cancelled: 'Cancelado',
  refund_requested: 'Reembolso solicitado', refunded: 'Reembolsado',
};
const commercialTone = {
  paid: 'success', preparing: 'info', shipped: 'info', delivered: 'success', cancelled: 'danger',
  refunded: 'neutral', refund_requested: 'warn', pending_payment: 'warn', pending_confirmation: 'warn', draft: 'neutral',
};
const paymentNotice = {
  pending: { label: 'Pago pendiente', tone: 'warn' }, in_process: { label: 'Pago en proceso', tone: 'warn' }, rejected: { label: 'Pago rechazado', tone: 'danger' },
};

const STAGES = ['Pedido', 'Pagado', 'Preparando', 'Enviado', 'Entregado'];
const STAGE_INDEX = { draft: 0, pending_confirmation: 0, pending_payment: 0, paid: 1, preparing: 2, shipped: 3, delivered: 4 };
const CLOSED = ['cancelled', 'refund_requested', 'refunded'];
const CLOSED_INFO = {
  cancelled: { icon: Ban, cls: 'border-rose-200 bg-rose-50/70 text-rose-700', text: 'Pedido cancelado.' },
  refund_requested: { icon: Undo2, cls: 'border-amber-200 bg-amber-50/70 text-amber-700', text: 'Reembolso solicitado.' },
  refunded: { icon: Undo2, cls: 'border-border bg-neutral-100/70 text-text-secondary', text: 'Pedido reembolsado.' },
};

const FILTERS = [
  { id: 'all', label: 'Todos', test: () => true },
  { id: 'active', label: 'En curso', test: (o) => !CLOSED.includes(o.commercial_status) && o.commercial_status !== 'delivered' },
  { id: 'delivered', label: 'Entregados', test: (o) => o.commercial_status === 'delivered' },
  { id: 'closed', label: 'Cancelados', test: (o) => CLOSED.includes(o.commercial_status) },
];

/* ───────── Seguimiento visual ───────── */
const Tracker = ({ current }) => {
  const last = STAGES.length - 1;
  return (
    <div className="relative" role="group" aria-label={`Seguimiento: ${STAGES[current]}`}>
      <div className="absolute left-[10%] right-[10%] top-[11px] h-0.5 rounded-full bg-border" aria-hidden="true">
        <span className="absolute inset-y-0 left-0 rounded-full bg-brand-500 transition-[width] duration-700" style={{ width: `${(current / last) * 100}%` }} />
      </div>
      <ol className="relative grid grid-cols-5">
        {STAGES.map((label, i) => {
          const done = i < current || (current === last && i === last);
          const active = i === current && current !== last;
          return (
            <li key={label} className="flex flex-col items-center gap-1.5 text-center">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold ring-1 ${done ? 'bg-brand-500 text-white ring-brand-500' : active ? 'bg-white text-brand-500 ring-2 ring-brand-500' : 'bg-white text-text-muted ring-border'}`}>
                {done ? <Check size={12} strokeWidth={3} aria-hidden="true" /> : i + 1}
              </span>
              <span className={`text-[10px] leading-tight sm:text-xs ${done || active ? 'font-semibold text-neutral-900' : 'text-text-secondary'}`}>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
};

const STICKER_QUANTITY = 2;

const DesignCard = ({ design, selected, color, onSelect, onColorChange }) => {
  const isSelected = selected === design.id;
  const variant = getVariant(design.id, color) || design.variants[0];
  return (
    <div role="radio" aria-checked={isSelected} tabIndex={0} onClick={() => onSelect(design.id, color)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(design.id, color); } }} className={`relative flex flex-col items-center rounded-2xl border p-3 sm:p-4 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ${isSelected ? 'border-2 border-brand-500 bg-brand-50 shadow-[0_0_0_4px_rgba(159,18,57,0.12)]' : 'border-border bg-white hover:border-brand-500/40 hover:shadow-[0_12px_40px_-20px_rgba(159,18,57,0.25)]'}`}>
      <div className="relative mb-2 group">
        <img src={stickerImageUrl(variant)} alt={stickerLabel(design.id, color)} className="w-28 h-28 sm:w-32 sm:h-32 rounded-xl object-cover bg-neutral-100 object-center shadow-inner" />
        {isSelected && <span className="absolute right-0 top-0 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-brand-500 text-white shadow-soft ring-2 ring-white"><Check size={13} strokeWidth={2.5} aria-hidden="true" /><span className="sr-only">Seleccionado</span></span>}
      </div>
      <h3 className="mb-1 font-semibold text-center text-neutral-900 text-xs sm:text-sm">{design.name}</h3>
      <div className="mt-1.5 flex flex-wrap justify-center gap-1">
        {design.variants.map((v) => {
          const meta = STICKER_COLORS[v.color] || { label: v.color, hex: '#ffffff' };
          const active = v.color === color;
          return (
            <button key={v.color} type="button" role="radio" aria-checked={active} aria-label={meta.label} onClick={(e) => { e.stopPropagation(); onColorChange(design.id, v.color); }} className={`focus-ring inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium transition-colors ${active ? 'border-brand-500 bg-brand-50/60 text-neutral-900' : 'border-border bg-white text-text-secondary hover:border-brand-500/40'}`} style={{ backgroundColor: meta.hex }}>
              <span className="flex h-3 w-3 items-center justify-center rounded-full ring-1 ring-black/10" aria-hidden="true" style={{ backgroundColor: meta.hex }}>{active && <Check size={8} className="text-white" strokeWidth={3} />}</span>
              {meta.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ───────── Tarjeta de pedido ───────── */
const OrderCard = ({ order: o, onPay, paying }) => {
  const isQr = o.product_slug === 'qr-digital-basico';
  const Icon = isQr ? QrCode : Package;
  const closed = CLOSED.includes(o.commercial_status);
  const closedInfo = CLOSED_INFO[o.commercial_status];
  const stage = STAGE_INDEX[o.commercial_status] ?? 0;
  const needsPayment = isQr && !closed && o.payment_status !== 'approved';
  const payNotice = paymentNotice[o.payment_status];
  const stickerNeedsPayment = !isQr && !closed && o.payment_status !== 'approved' && ['pending_payment', 'pending_confirmation', 'draft'].includes(o.commercial_status);

  return (
    <li className={`${panel} p-5 sm:p-6`}>
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 flex-none items-center justify-center overflow-hidden rounded-xl bg-brand-500/10 text-brand-500">
          {o.design_image_url ? <img src={o.design_image_url} alt="" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <Icon size={20} aria-hidden="true" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-neutral-900 sm:text-base">{o.product_name}</p>
          {o.design_name && <p className="mt-0.5 text-xs text-text-secondary">Diseño {o.design_name}, {o.sticker_quantity || 2} stickers</p>}
          <p className="mt-0.5 text-xs text-text-secondary"><span className="font-mono font-semibold text-neutral-900">{o.order_number}</span> {' '}del {formatDate(o.created_at)}</p>
        </div>
        <p className="flex-none whitespace-nowrap text-base font-bold text-neutral-900 sm:text-lg">{formatAmount(o.total_amount, o.currency)}</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        <Badge tone={commercialTone[o.commercial_status]}>{commercialLabels[o.commercial_status] || o.commercial_status}</Badge>
        {payNotice && !closed && <Badge tone={payNotice.tone}>{payNotice.label}</Badge>}
      </div>
      <div className="mt-5 border-t border-border pt-5">
        {closed && closedInfo ? (
          <div className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${closedInfo.cls}`}>
            <closedInfo.icon size={16} className="flex-none" aria-hidden="true" /> {closedInfo.text}
          </div>
        ) : <Tracker current={stage} />}
      </div>
      {isQr && !closed && (
        <div className="mt-5 flex justify-end">
          <Link to={routes.dashboardQr} className={`${needsPayment ? 'btn-primary' : 'btn-outline'} px-4 py-2 text-sm`}>{needsPayment ? 'Completar pago' : 'Ver mi QR'}<ArrowRight size={15} aria-hidden="true" /></Link>
        </div>
      )}
      {stickerNeedsPayment && (
        <div className="mt-5 flex justify-end">
          <button type="button" onClick={() => onPay(o)} disabled={paying} className="btn-primary px-4 py-2 text-sm">{paying ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <CreditCard size={15} aria-hidden="true" />}{paying ? 'Redirigiendo…' : 'Pagar ahora'}</button>
        </div>
      )}
    </li>
  );
};

/* ====================================================================== */
/* Página principal: Pedidos y compras                                    */
/* ====================================================================== */
export const OrdersPage = () => {
  const toast = useToast();
  const toastRef = useRef(toast);
  useEffect(() => { toastRef.current = toast; });
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('pedidos'); // pedidos | paquetes | adicionales

  /* ===== Estado: Mis pedidos ===== */
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState(null);
  const [filter, setFilter] = useState('all');

  /* Compra de sticker (modal) */
  const [buyOpen, setBuyOpen] = useState(false);
  const [selectedDesignId, setSelectedDesignId] = useState(null);
  const [selectedColor, setSelectedColor] = useState(pickColor(DEFAULT_STICKER.designId, DEFAULT_STICKER.color));
  const [colorsByDesign, setColorsByDesign] = useState(() =>
    Object.fromEntries(STICKER_DESIGNS.map((d) => [d.id, pickColor(d.id, DEFAULT_STICKER.color)]))
  );
  const [buyLoading, setBuyLoading] = useState(false);
  const [buyError, setBuyError] = useState(null);
  const [step, setStep] = useState('select');
  const [newOrder, setNewOrder] = useState(null);
  const [payingId, setPayingId] = useState(null);
  const [stickerPrice, setStickerPrice] = useState(null);

  /* Dirección de envío para la compra de stickers */
  const [shippingAddress, setShippingAddress] = useState({
    fullName: '',
    phone: '',
    address: '',
    city: '',
    department: '',
    postalCode: '',
    notes: '',
  });
  const [shippingErrors, setShippingErrors] = useState({});

  /* Diseños de sticker (cargados desde el backend) */
  const [designs, setDesigns] = useState([]);
  const [designsLoading, setDesignsLoading] = useState(false);

  /* Estado: Comprar paquetes */
  const [packages, setPackages] = useState([]);
  const [packagesLoading, setPackagesLoading] = useState(true);
  const [packagesError, setPackagesError] = useState(null);

  /* Estado: Productos adicionales */
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState(null);

  /* ── Carga de pedidos con timeout (corrige carga infinita) ── */
  const loadStickerPrice = useCallback(async () => {
    try {
      const { data } = await api.get('/products');
      const list = data.products || data || [];
      const sticker = list.find((p) => p.slug === 'sticker-qr-personalizado');
      if (sticker) setStickerPrice(formatAmount(sticker.price, 'COP'));

      if (sticker) {
        setDesignsLoading(true);
        const dRes = await api.get(`/designs?product_id=${sticker.id}`);
        setDesigns(dRes.data.designs || []);
        setDesignsLoading(false);
      }
    } catch { /* sin precio de catálogo */ }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await api.get('/orders', { signal: controller.signal });
      const list = res.data.orders || res.data || [];
      setOrders([...list].sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()));
    } catch (error) {
      if (error.name === 'AbortError') {
        setOrdersError('La consulta de pedidos tardó demasiado. Inténtalo de nuevo.');
        return;
      }
      if (error.response && error.response.status === 404) {
        setOrders([]);
        return; // 404 = no hay pedidos, no es error
      }
      setOrdersError('No se pudieron cargar los pedidos.');
      toastRef.current.error('No se pudieron cargar los pedidos.');
    } finally {
      clearTimeout(timer);
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    const t1 = setTimeout(loadOrders, 0);
    const t2 = setTimeout(loadStickerPrice, 0);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [loadOrders, loadStickerPrice]);

  /* ── Catálogo de paquetes ── */
  const loadPackages = useCallback(async () => {
    setPackagesLoading(true);
    setPackagesError(null);
    try {
      const { data } = await api.get('/packages');
      setPackages(data.packages || []);
    } catch {
      setPackagesError('No se pudieron cargar los paquetes.');
      toastRef.current.error('No se pudieron cargar los paquetes.');
    } finally {
      setPackagesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== 'paquetes') return;
    const t = setTimeout(loadPackages, 0);
    return () => clearTimeout(t);
  }, [activeTab, loadPackages]);

  /* ── Catálogo de productos (stickers adicionales) ── */
  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const { data } = await api.get('/products');
      setProducts(data.products || data || []);
    } catch {
      setProductsError('No se pudieron cargar los productos.');
      toastRef.current.error('No se pudieron cargar los productos.');
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== 'adicionales') return;
    const t = setTimeout(loadProducts, 0);
    return () => clearTimeout(t);
  }, [activeTab, loadProducts]);

  /* ===== Acciones de pedido ===== */
  const openBuy = () => {
    setBuyError(null); setSelectedDesignId(null); setSelectedColor(pickColor(DEFAULT_STICKER.designId, DEFAULT_STICKER.color)); setNewOrder(null); setStep('select'); setBuyOpen(true);
    setShippingAddress({ fullName: '', phone: '', address: '', city: '', department: '', postalCode: '', notes: '' });
    setShippingErrors({});
  };
  const closeBuy = () => { setBuyOpen(false); setBuyError(null); setSelectedDesignId(null); setSelectedColor(pickColor(DEFAULT_STICKER.designId, DEFAULT_STICKER.color)); setNewOrder(null); setStep('select'); setShippingAddress({ fullName: '', phone: '', address: '', city: '', department: '', postalCode: '', notes: '' }); setShippingErrors({}); };
  const handleSelect = (designId, color) => {
    const design = STICKER_DESIGNS.find((d) => d.id === designId);
    if (!design) { setBuyError('Este diseño no está disponible.'); return; }
    const nextColor = pickColor(designId, color);
    setColorsByDesign((prev) => ({ ...prev, [designId]: nextColor }));
    setSelectedColor(nextColor);
    setSelectedDesignId(designId);
    setBuyError(null);
  };
  const goToShipping = () => {
    if (!selectedDesignId) { setBuyError('Debes seleccionar un diseño para continuar.'); return; }
    setBuyError(null);
    setShippingErrors({});
    setStep('shipping');
  };

  const createOrder = async () => {
    if (!selectedDesignId) { setBuyError('Debes seleccionar un diseño para continuar.'); return; }
    // Validar dirección de envío (se rellena en el paso anterior)
    const requiredFields = { fullName: 'Nombre completo', phone: 'Teléfono', address: 'Dirección', city: 'Ciudad', department: 'Departamento' };
    const errors = {};
    Object.entries(requiredFields).forEach(([key, label]) => {
      if (!shippingAddress[key]?.trim()) errors[key] = `${label} es requerido.`;
    });
    if (Object.keys(errors).length > 0) { setShippingErrors(errors); return; }
    setShippingErrors({});
    setBuyLoading(true); setBuyError(null);
    try {
      const res = await api.post('/orders/stickers', { design_id: selectedDesignId, variant: colorsByDesign[selectedDesignId], shipping_address: shippingAddress });
      setNewOrder(res.data.order);
      setStep('confirm');
    } catch (err) {
      const msg = err?.response?.data?.error || err?.response?.data?.details;
      setBuyError(typeof msg === 'string' ? msg : 'No se pudo crear el pedido.');
    } finally { setBuyLoading(false); }
  };
  const proceedToPayment = async () => {
    if (!newOrder) return;
    setBuyLoading(true);
    try {
      const prefRes = await api.post('/payments/preference', { order_id: newOrder.id });
      if (prefRes.data.payment_method === 'manual') {
        // Mercado Pago no configurado: pago pendiente, mostrar instrucciones
        setStep('pending');
        return;
      }
      setStep('paying');
      window.location.href = prefRes.data.init_point;
    } catch (err) {
      setBuyLoading(false);
      setBuyError(err?.response?.data?.error || 'No se pudo iniciar el pago.');
    }
  };
  const payOrder = async (o) => {
    setPayingId(o.id);
    try {
      const prefRes = await api.post('/payments/preference', { order_id: o.id });
      if (prefRes.data.payment_method === 'manual') {
        setPayingId(null);
        toastRef.current.error('El pago en línea no está disponible. Paga por WhatsApp.');
        return;
      }
      window.location.href = prefRes.data.init_point;
    } catch (err) {
      setPayingId(null);
      toastRef.current.error(err?.response?.data?.error || 'No se pudo iniciar el pago.');
    }
  };
  const choosePackage = (pkg) => {
    navigate(`/panel/checkout?package=${pkg.id}&name=${encodeURIComponent(pkg.name)}&price=${pkg.price}`);
  };

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.id, orders.filter(f.test).length])), [orders]);
  const visible = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter) || FILTERS[0];
    return orders.filter(f.test);
  }, [orders, filter]);

  const chosenDesign = STICKER_DESIGNS.find((d) => d.id === selectedDesignId) || null;
  const totalLabel = newOrder?.total_amount != null ? formatAmount(newOrder.total_amount, newOrder.currency) : stickerPrice || 'Consulta el catálogo';

  /* Sincronización: tras crear pedido de sticker, refrescar lista */
  useEffect(() => {
    if (!newOrder) return;
    const t = setTimeout(loadOrders, 0);
    return () => clearTimeout(t);
  }, [newOrder, loadOrders]);

  /* Estado combinado por pestaña */
  const tabLoading = activeTab === 'pedidos' ? ordersLoading : activeTab === 'paquetes' ? packagesLoading : productsLoading;
  const tabError = activeTab === 'pedidos' ? ordersError : activeTab === 'paquetes' ? packagesError : productsError;

  return (
    <div className="animate-fade-in space-y-5 lg:space-y-6">
      <PageTitle title="Pedidos y compras" description="Tus pedidos, el catálogo de paquetes y productos adicionales en un solo lugar." />

      <div role="tablist" aria-label="Secciones de Pedidos y compras" className="custom-scrollbar flex gap-1.5 overflow-x-auto rounded-xl border border-border bg-white p-1.5">
        {[
          { id: 'pedidos', label: 'Mis pedidos', icon: Package },
          { id: 'paquetes', label: 'Comprar paquetes', icon: Truck },
          { id: 'adicionales', label: 'Productos adicionales', icon: ShieldCheck },
        ].map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button key={id} type="button" role="tab" aria-selected={active} onClick={() => setActiveTab(id)} className={`flex flex-1 flex-none items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition-colors focus-ring ${active ? 'bg-brand-500 text-white' : 'text-text-secondary hover:bg-brand-50 hover:text-neutral-900'}`}>
              <Icon size={15} aria-hidden="true" />
              <span className="hidden sm:inline">{label}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-6">
        {tabLoading ? (
          <PageLoader />
        ) : tabError ? (
          <div className={`${panel} p-6 lg:p-8`}>
            <EmptyState icon={AlertTriangle} title="No se pudo cargar la información" text={tabError}>
              <button type="button" onClick={() => { if (activeTab === 'pedidos') loadOrders(); else if (activeTab === 'paquetes') loadPackages(); else loadProducts(); }} className="btn-outline px-4 py-2 text-sm"><RefreshCw size={16} aria-hidden="true" /> Reintentar</button>
            </EmptyState>
          </div>
        ) : activeTab === 'pedidos' ? (
          <div className="space-y-5">
            {orders.length === 0 ? (
              <div className={`${panel} p-6 lg:p-8`}>
                <EmptyState icon={Package} title="Aún no tienes pedidos" text="Aquí verás tu QR y tus stickers cuando los pidas.">
                  <div className="mt-6 flex flex-wrap gap-3"><button type="button" onClick={openBuy} className="btn-primary px-5 py-2.5 text-sm"><Plus size={16} aria-hidden="true" /> Pedir sticker</button></div>
                </EmptyState>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div role="tablist" aria-label="Filtrar pedidos" className="custom-scrollbar flex max-w-full gap-1.5 overflow-x-auto rounded-xl border border-border bg-white p-1.5">
                    {FILTERS.map((f) => {
                      const active = filter === f.id;
                      return (
                        <button key={f.id} type="button" role="tab" aria-selected={active} onClick={() => setFilter(f.id)} className={`flex flex-none items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors focus-ring ${active ? 'bg-brand-500 text-white' : 'text-text-secondary hover:bg-brand-50 hover:text-neutral-900'}`}>
                          {f.label}
                          <span className={`rounded-full px-1.5 text-[11px] font-bold ${active ? 'bg-white/20' : 'bg-brand-50'}`}>{counts[f.id]}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button type="button" onClick={openBuy} className="btn-outline px-4 py-2 text-sm"><Plus size={16} aria-hidden="true" /> Pedir sticker</button>
                </div>
                {visible.length === 0 ? (
                  <div className={`${panel} p-6 lg:p-8`}>
                    <EmptyState icon={Package} title="Sin pedidos en esta categoría" text="Prueba con otro filtro.">
                      <button type="button" onClick={() => setFilter('all')} className="btn-outline px-4 py-2 text-sm">Ver todos</button>
                    </EmptyState>
                  </div>
                ) : (
                  <ul className="space-y-4" aria-live="polite">
                    {visible.map((o) => <OrderCard key={o.id} order={o} onPay={payOrder} paying={payingId === o.id} />)}
                  </ul>
                )}
              </>
            )}
          </div>
        ) : activeTab === 'paquetes' ? (
          <div className="space-y-5">
            {packagesError && (
              <div className={`${panel} p-6 lg:p-8`}>
                <EmptyState icon={AlertTriangle} title="No se pudieron cargar los paquetes" text={packagesError}>
                  <button type="button" onClick={loadPackages} className="btn-outline px-4 py-2 text-sm"><RefreshCw size={16} aria-hidden="true" /> Reintentar</button>
                </EmptyState>
              </div>
            )}
            <p className="text-sm text-text-secondary">Cada perfil incluido recibe su propio código QR permanente y 2 stickers físicos. El precio es fijado por el sistema.</p>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {packages.length === 0 && <div className="col-span-full text-center py-10 text-text-secondary">No hay paquetes disponibles en este momento.</div>}
              {packages.map((pkg) => {
                const stickersPerProfile = pkg.profile_count > 0 ? Math.floor((pkg.sticker_count || 0) / pkg.profile_count) : 0;
                const discount = pkg.original_price && pkg.original_price > pkg.price ? Math.round(((pkg.original_price - pkg.price) / pkg.original_price) * 100) : 0;
                return (
                  <article key={pkg.id} className={`${panel} p-6 flex flex-col h-full`}>
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-semibold text-neutral-900">{pkg.name}</h3>
                        <p className="text-xs text-text-secondary">{pkg.description || ''}</p>
                      </div>
                      {discount > 0 && <span className="text-xs font-bold bg-rose-50 text-rose-700 rounded px-2 py-0.5">-{discount}%</span>}
                    </div>
                    <div className="mb-4">
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-bold text-neutral-900">{formatAmount(pkg.price, pkg.currency)}</span>
                        {pkg.original_price && pkg.original_price > pkg.price && <span className="text-sm text-text-muted line-through">{formatAmount(pkg.original_price, pkg.currency)}</span>}
                        <span className="text-xs text-text-secondary">/{pkg.currency}</span>
                      </div>
                    </div>
                    <div className="space-y-2 mb-6 text-sm text-text-secondary">
                      <div className="flex items-center gap-2"><Package size={14} aria-hidden="true" /><span>{pkg.profile_count} perfil{pkg.profile_count > 1 ? 'es' : ''}</span></div>
                      <div className="flex items-center gap-2"><Truck size={14} aria-hidden="true" /><span>{(pkg.sticker_count || 0)} sticker{(pkg.sticker_count || 0) > 1 ? 's' : ''} físicos ({stickersPerProfile} por perfil)</span></div>
                      <div className="flex items-center gap-2"><ShieldCheck size={14} aria-hidden="true" /><span>QR permanente por perfil</span></div>
                    </div>
                    <Button className="w-full btn-primary mt-auto" onClick={() => choosePackage(pkg)}>
                      <CreditCard size={16} aria-hidden="true" /> Elegir este paquete
                    </Button>
                  </article>
                );
              })}
            </section>
          </div>
        ) : (
          <div className="space-y-5">
            {productsError && (
              <div className={`${panel} p-6 lg:p-8`}>
                <EmptyState icon={AlertTriangle} title="No se pudieron cargar los productos" text={productsError}>
                  <button type="button" onClick={loadProducts} className="btn-outline px-4 py-2 text-sm"><RefreshCw size={16} aria-hidden="true" /> Reintentar</button>
                </EmptyState>
              </div>
            )}
            <section className={`${panel} p-6 lg:p-8`}>
              <h2 className="text-base font-semibold text-neutral-900 mb-4">Stickers adicionales</h2>
              <p className="mb-4 text-sm text-text-secondary">Compra stickers físicos extra para un perfil que ya tienes. Reutilizan el QR permanente del perfil y no generan uno nuevo.</p>
              {products.length > 0 ? (
                <>
                  <div className="flex items-baseline gap-2 mb-6">
                    <span className="text-2xl font-bold text-neutral-900">{formatAmount(products[0].price, products[0].currency)}</span>
                    <span className="text-xs text-text-secondary">/{products[0].currency}</span>
                  </div>
                  <button type="button" onClick={openBuy} className="btn-primary px-6 py-2.5 text-sm"><Plus size={16} aria-hidden="true" /> Pedir stickers adicionales</button>
                </>
              ) : (
                <p className="text-sm text-text-secondary">No hay productos adicionales disponibles en este momento.</p>
              )}
            </section>

            <section className={`${panel} p-6 lg:p-8`}>
              <h2 className="text-base font-semibold text-neutral-900 mb-4">Perfiles adicionales</h2>
              <p className="mb-4 text-sm text-text-secondary">Agrega una persona o mascota extra a tu cuenta. Cada perfil adicional recibe su propio flujo de compra y su QR permanente.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <article className="rounded-xl border border-border bg-white p-5">
                  <h3 className="font-semibold text-neutral-900 mb-2">Persona adicional</h3>
                  <p className="text-sm text-text-secondary mb-4">Utiliza el flujo de compra correspondiente a personas.</p>
                  <Link to={routes.dashboardMiPerfil} className="btn-outline inline-flex items-center gap-2 text-sm font-semibold"><Users size={15} aria-hidden="true" /> Gestionar mis perfiles</Link>
                </article>
                <article className="rounded-xl border border-border bg-white p-5">
                  <h3 className="font-semibold text-neutral-900 mb-2">Mascota adicional</h3>
                  <p className="text-sm text-text-secondary mb-4">Utiliza el flujo de compra correspondiente a mascotas.</p>
                  <Link to={routes.dashboardMiPerfil} className="btn-outline inline-flex items-center gap-2 text-sm font-semibold"><Dog size={15} aria-hidden="true" /> Gestionar mis perfiles</Link>
                </article>
              </div>
            </section>
          </div>
        )}
      </div>

      {/* ===== Modal: comprar stickers ===== */}
      <Modal isOpen={buyOpen} onClose={buyLoading ? () => null : closeBuy} title={step === 'select' ? 'Elige el diseño' : step === 'shipping' ? 'Dirección de envío' : step === 'confirm' ? 'Confirmar compra' : step === 'pending' ? 'Pago pendiente' : 'Redirigiendo al pago'} size="lg">
        {step === 'select' && (
          <div className="space-y-5">
            <p className="text-sm text-text-secondary">Pack de {STICKER_QUANTITY} stickers con el mismo diseño:{' '}<span className="font-semibold text-neutral-900">{stickerPrice || 'Consulta el catálogo'}</span>. Al pagar, tu QR de emergencia se activa automáticamente.</p>
            {buyError && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">{buyError}</div>}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label="Diseño del sticker">
              {STICKER_DESIGNS.map((design) => <DesignCard key={design.id} design={design} selected={selectedDesignId} color={colorsByDesign[design.id]} onSelect={handleSelect} onColorChange={(did, c) => handleSelect(did, c)} />)}
            </div>
            <div className="flex justify-end">
              <button type="button" onClick={goToShipping} disabled={!selectedDesignId || buyLoading} className="btn-primary px-6 py-2.5 text-sm">{buyLoading ? (<><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Creando…</>) : (<><ArrowRight size={16} aria-hidden="true" /> Continuar</>)}</button>
            </div>
          </div>
        )}
        {step === 'shipping' && (
          <div className="space-y-5">
            <p className="text-sm text-text-secondary">Indica dónde quieres recibir tus stickers. Los datos se usan solo para el envío físico.</p>
            {buyError && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">{buyError}</div>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="col-span-full sm:col-span-2">
                <label className="block text-xs font-semibold text-text-secondary mb-1">Nombre completo</label>
                <input type="text" value={shippingAddress.fullName} onChange={(e) => setShippingAddress({ ...shippingAddress, fullName: e.target.value })} className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500" placeholder="Juan Pérez" />
                {shippingErrors.fullName && <p className="mt-0.5 text-xs text-rose-600">{shippingErrors.fullName}</p>}
              </div>
              <div className="col-span-full sm:col-span-1">
                <label className="block text-xs font-semibold text-text-secondary mb-1">Teléfono</label>
                <input type="tel" value={shippingAddress.phone} onChange={(e) => setShippingAddress({ ...shippingAddress, phone: e.target.value })} className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500" placeholder="3001234567" />
                {shippingErrors.phone && <p className="mt-0.5 text-xs text-rose-600">{shippingErrors.phone}</p>}
              </div>
              <div className="col-span-full">
                <label className="block text-xs font-semibold text-text-secondary mb-1">Dirección</label>
                <input type="text" value={shippingAddress.address} onChange={(e) => setShippingAddress({ ...shippingAddress, address: e.target.value })} className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500" placeholder="Calle 10 # 20-30" />
                {shippingErrors.address && <p className="mt-0.5 text-xs text-rose-600">{shippingErrors.address}</p>}
              </div>
              <div className="col-span-full sm:col-span-1">
                <label className="block text-xs font-semibold text-text-secondary mb-1">Ciudad</label>
                <input type="text" value={shippingAddress.city} onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })} className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500" placeholder="Bogotá" />
                {shippingErrors.city && <p className="mt-0.5 text-xs text-rose-600">{shippingErrors.city}</p>}
              </div>
              <div className="col-span-full sm:col-span-1">
                <label className="block text-xs font-semibold text-text-secondary mb-1">Departamento</label>
                <input type="text" value={shippingAddress.department} onChange={(e) => setShippingAddress({ ...shippingAddress, department: e.target.value })} className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500" placeholder="Cundinamarca" />
                {shippingErrors.department && <p className="mt-0.5 text-xs text-rose-600">{shippingErrors.department}</p>}
              </div>
              <div className="col-span-full sm:col-span-1">
                <label className="block text-xs font-semibold text-text-secondary mb-1">Código postal</label>
                <input type="text" value={shippingAddress.postalCode} onChange={(e) => setShippingAddress({ ...shippingAddress, postalCode: e.target.value })} className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500" placeholder="110111" />
              </div>
              <div className="col-span-full">
                <label className="block text-xs font-semibold text-text-secondary mb-1">Notas de entrega</label>
                <textarea value={shippingAddress.notes} onChange={(e) => setShippingAddress({ ...shippingAddress, notes: e.target.value })} rows={2} className="w-full rounded-lg border border-border bg-white px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500" placeholder="Entrega en recepción" />
              </div>
            </div>
            <div className="flex justify-between">
              <button type="button" onClick={() => { setBuyError(null); setStep('select'); }} disabled={buyLoading} className="btn-outline px-6 py-2.5 text-sm"><ArrowRight size={16} className="rotate-180" aria-hidden="true" /> Elegir otro diseño</button>
              <button type="button" onClick={createOrder} disabled={buyLoading} className="btn-primary px-6 py-2.5 text-sm">Revisar y pagar <ArrowRight size={16} aria-hidden="true" /></button>
            </div>
          </div>
        )}
        {step === 'confirm' && (
          <div className="space-y-5">
            {buyError && <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700" role="alert">{buyError}</div>}
            <div className="flex items-center gap-4">
              {chosenDesign && <img src={stickerImageUrl(getVariant(chosenDesign.id, colorsByDesign[chosenDesign.id] || chosenDesign.variants[0].color))} alt={stickerLabel(chosenDesign.id, colorsByDesign[chosenDesign.id] || chosenDesign.variants[0].color)} className="h-20 w-20 flex-none rounded-xl bg-neutral-100 object-cover shadow-inner" />}
              <div className="min-w-0">
                <p className="font-semibold text-neutral-900">{chosenDesign?.name}</p>
              </div>
            </div>
            <dl className="divide-y divide-border rounded-xl border border-border px-4 text-sm">
              <div className="flex justify-between gap-4 py-3"><dt className="text-text-secondary">Producto</dt><dd className="text-right font-semibold text-neutral-900">Stickers QR personalizados</dd></div>
              <div className="flex justify-between gap-4 py-3"><dt className="text-text-secondary">Cantidad</dt><dd className="text-right font-semibold text-neutral-900">{STICKER_QUANTITY} stickers, mismo diseño</dd></div>
              <div className="flex justify-between gap-4 py-3"><dt className="font-semibold text-neutral-900">Total a pagar</dt><dd className="text-right text-lg font-bold text-neutral-900">{totalLabel}</dd></div>
              <div className="flex justify-between gap-4 py-3"><dt className="text-text-secondary">Envío a</dt><dd className="text-right text-sm text-neutral-900">{shippingAddress.fullName}</dd></div>
              <div className="flex justify-between gap-4 py-3"><dt className="text-text-secondary">Dirección</dt><dd className="text-right text-sm text-neutral-900">{shippingAddress.address}, {shippingAddress.city} - {shippingAddress.department}</dd></div>
              <div className="flex justify-between gap-4 py-3"><dt className="text-text-secondary">Teléfono</dt><dd className="text-right text-sm text-neutral-900">{shippingAddress.phone}</dd></div>
            </dl>
            <p className="text-xs leading-relaxed text-text-secondary">El pago se procesa de forma segura con Mercado Pago. Al aprobarse el pago, tu QR de emergencia se activa automáticamente.</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => { setBuyError(null); setStep('shipping'); }} disabled={buyLoading} className="btn-outline px-6 py-2.5 text-sm"><ArrowRight size={16} className="rotate-180" aria-hidden="true" /> Cambiar dirección</button>
              <button type="button" onClick={proceedToPayment} disabled={buyLoading} className="btn-primary px-6 py-2.5 text-sm">{buyLoading ? (<><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Redirigiendo…</>) : (<><CreditCard size={16} aria-hidden="true" /> Pagar con Mercado Pago</>)}</button>
            </div>
          </div>
        )}
        {step === 'pending' && (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-50/50 text-brand-500"><Truck size={24} aria-hidden="true" /></div>
            <h3 className="font-semibold text-neutral-900 mb-2">Pedido registrado - Pago pendiente</h3>
            <p className="text-sm text-text-secondary mb-6">Tu pedido ha sido creado correctamente. Como el pago en línea no está disponible en este momento, el pago se procesará de forma manual (transferencia o efectivo). Te notificaremos por email cuando se confirme y tu QR se active.</p>
            <div className="flex justify-end">
              <button type="button" onClick={closeBuy} className="btn-primary px-6 py-2.5 text-sm">Entendido <Check size={16} aria-hidden="true" /></button>
            </div>
          </div>
        )}
        {step === 'paying' && (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <p className="text-sm text-text-secondary">Te llevamos a Mercado Pago para completar el pago de {totalLabel}.</p>
            <Loader2 size={24} className="mt-4 animate-spin text-brand-500" aria-hidden="true" />
          </div>
        )}
      </Modal>
    </div>
  );
};

export default OrdersPage;
