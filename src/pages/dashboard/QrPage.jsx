import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { routes } from '../../utils/routes';
import { showApiError } from '../../utils/errors';
import { useToast } from '../../components/useToast';
import { Button } from '../../components/ui';
import { PageTitle, PageLoader, EmptyState } from '../../components/DashPage';
import {
  Check, Clock, AlertTriangle, AlertCircle, CheckCircle2,
  RotateCcw, CreditCard, Lock, Loader2, MessageCircle, ScanLine,
  BadgeDollarSign, ShieldCheck, Package, User,
} from 'lucide-react';

/* ───────── Constantes ───────── */
const WHATSAPP_NUMBER = '573212209943';

const panel = 'rounded-2xl border border-border bg-white shadow-[0_12px_40px_-20px_rgba(159,18,57,0.25)]';

const waLink = (message) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

const formatAmount = (amount) => {
  try {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(Number(amount));
  } catch {
    return `$${amount}`;
  }
};

/* Lógica de negocio unificada: el QR se activa comprando stickers.
   No existe activación de QR separada ni gratuita. */
const STEPS = ['Compra', 'Pago', 'QR activo'];
const STEP_INDEX = {
  no_order: 0,
  unpaid: 0,
  under_review: 1,
  rejected: 0,
  approved_no_qr: 1,
  active: 2,
};

const TONES = {
  amber: { icon: 'bg-amber-50 text-amber-600', bar: 'bg-amber-400' },
  emerald: { icon: 'bg-emerald-50 text-emerald-600', bar: 'bg-emerald-500' },
  rose: { icon: 'bg-rose-50 text-rose-600', bar: 'bg-rose-500' },
};

/* ───────── Piezas ───────── */
const Spinner = () => <Loader2 size={16} className="animate-spin" aria-hidden="true" />;

const WhatsAppButton = ({ message, onDark = false, className = '' }) => (
  <a
    href={waLink(message)}
    target="_blank"
    rel="noopener noreferrer"
    className={`inline-flex items-center justify-center gap-2 rounded-xl border px-5 py-2.5 text-sm font-semibold transition-colors ${
      onDark
        ? 'border-white/30 bg-white/10 text-white hover:bg-white/20'
        : 'border-emerald-500 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
    } ${className}`}
  >
    <MessageCircle size={16} aria-hidden="true" /> Pagar por WhatsApp
  </a>
);

const Stepper = ({ current }) => (
  <ol className={`${panel} flex items-center gap-2 p-4 sm:px-6`} aria-label="Progreso de activación">
    {STEPS.map((label, i) => {
      const done = i < current;
      const active = i === current;
      return (
        <li key={label} className={`flex items-center gap-2 ${i < STEPS.length - 1 ? 'flex-1' : ''}`} aria-current={active ? 'step' : undefined}>
          <span
            className={`flex h-8 w-8 flex-none items-center justify-center rounded-full text-sm font-bold ring-1 ${
              done
                ? 'bg-brand-500 text-white ring-brand-500'
                : active
                  ? 'bg-brand-500/10 text-brand-500 ring-2 ring-brand-500/50'
                  : 'bg-white text-text-secondary ring-border'
            }`}
          >
            {done ? <Check size={15} strokeWidth={3} aria-hidden="true" /> : i + 1}
          </span>
          <span className={`hidden text-sm font-semibold sm:inline ${done || active ? 'text-neutral-900' : 'text-text-secondary'}`}>{label}</span>
          {i < STEPS.length - 1 && <span className={`h-0.5 flex-1 rounded-full ${done ? 'bg-brand-500' : 'bg-border'}`} aria-hidden="true" />}
        </li>
      );
    })}
  </ol>
);

const StateCard = ({ icon: Icon, tone = 'amber', title, children, actions }) => (
  <section className={`${panel} overflow-hidden`}>
    <div className={`h-1 w-full ${TONES[tone].bar}`} aria-hidden="true" />
    <div className="p-5 sm:p-6 lg:p-8">
      <div className="flex items-start gap-4">
        <span className={`flex h-12 w-12 flex-none items-center justify-center rounded-xl ${TONES[tone].icon}`}>
          <Icon size={24} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-neutral-900">{title}</h2>
          <div className="mt-1 text-sm leading-relaxed text-text-secondary">{children}</div>
        </div>
      </div>
      {actions && <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  </section>
);

/* ───────── Página ───────── */
export const QrPage = () => {
  const toast = useToast();
  const toastRef = useRef(toast);
  useEffect(() => { toastRef.current = toast; });

  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  const [identifier, setIdentifier] = useState(null);
  const [order, setOrder] = useState(null);
  const [qrProduct, setQrProduct] = useState(null);
  const [stickerPrice, setStickerPrice] = useState(null);
  const [qrImage, setQrImage] = useState('');
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const [state, setState] = useState('loading');
  const [attempt, setAttempt] = useState(0);

  const deriveState = useCallback((id, ord) => {
    if (id) {
      if (id.status === 'active') return 'active';
      if (id.status === 'deactivated') return 'deactivated';
      if (id.status === 'replaced') return 'deactivated';
      return 'error';
    }
    if (!ord) return 'no_order';
    const ps = ord.payment_status;
    if (ps === 'approved') return 'approved_no_qr';
    if (ps === 'pending') return 'under_review';
    if (ps === 'unpaid') return 'unpaid';
    if (ps === 'rejected' || ps === 'cancelled' || ps === 'refunded') return 'rejected';
    return 'error';
  }, []);

  const qrObjectUrlRef = useRef(null);
  const loadingRef = useRef(loading);

  useEffect(() => {
    loadingRef.current = loading;
  }, [loading]);

  useEffect(() => {
    let mounted = true;

    const cleanupBlob = () => {
      if (qrObjectUrlRef.current) {
        window.URL.revokeObjectURL(qrObjectUrlRef.current);
        qrObjectUrlRef.current = null;
      }
    };

    (async () => {
      try {
        try {
          const res = await api.get('/identifiers/my');
          if (!mounted) return;
          const data = res.data.identifier || res.data;
          if (!data || data.status !== 'active') {
            throw { response: { status: 404 } };
          }
          setIdentifier(data);
          setQrUrl(`${window.location.origin}/e/${encodeURIComponent(data.value)}`);
          try {
            const qr = await api.get('/identifiers/my/qr', { responseType: 'blob' });
            if (!mounted) return;
            cleanupBlob();
            const objectUrl = window.URL.createObjectURL(qr.data);
            qrObjectUrlRef.current = objectUrl;
            setQrImage(objectUrl);
          } catch {
            if (mounted) setQrImage('');
          }
          setState(deriveState(data, null));
          setLoading(false);
          return;
        } catch (err) {
          if (!(err.response && err.response.status === 404)) throw err;
        }

        const res = await api.get('/orders');
        if (!mounted) return;
        const orders = res.data.orders || res.data || [];
        const stickerOrder = orders.find((o) => o.product_slug === 'sticker-qr-personalizado');
        setOrder(stickerOrder || null);
        setState(deriveState(null, stickerOrder));
      } catch (err) {
        if (mounted) {
          if (err.response && err.response.status === 401) {
            setState('error');
            setLoading(false);
            return;
          }
          toastRef.current.error('No se pudo cargar el estado de tu QR');
          setState('error');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    const timer = setTimeout(() => {
      if (mounted && loadingRef.current) {
        setLoading(false);
        setState('error');
      }
    }, 10000);

    return () => {
      mounted = false;
      clearTimeout(timer);
      cleanupBlob();
    };
  }, [deriveState, attempt]);

  useEffect(() => {
    if (!qrProduct) {
      api
        .get('/products')
        .then((res) => {
          const products = res.data.products || res.data || [];
          const stickerProductFound = products.find((p) => p.slug === 'sticker-qr-personalizado') || null;
          setQrProduct(stickerProductFound);
          if (stickerProductFound) setStickerPrice(formatAmount(stickerProductFound.price));
        })
        .catch(() => {
          setQrProduct(null);
          setStickerPrice(null);
        });
    }
  }, [qrProduct]);

  const retryPayment = async () => {
    if (!order) return;
    setActing(true);
    try {
      const prefRes = await api.post('/payments/preference', { order_id: order.id });
      window.location.href = prefRes.data.init_point;
    } catch (error) {
      setActing(false);
      try {
        showApiError(error);
      } catch (err) {
        toast.error(err?.message || 'No se pudo iniciar el pago');
      }
    }
  };

  const price = stickerPrice || (qrProduct ? formatAmount(qrProduct.price) : 'Consulta el catálogo');
  const stepCurrent = STEP_INDEX[state];

  const waPay = 'Hola, quiero pagar mi pedido de stickers y activar mi QR de emergencia por WhatsApp.';
  const waActivate = 'Hola, quiero comprar stickers para activar mi QR de emergencia.';
  const waHelp = 'Hola, mi QR de emergencia aparece desactivado y necesito ayuda.';

  const payButton = (label, busyLabel) => (
    <Button onClick={retryPayment} disabled={acting} variant="primary">
      {acting && <Spinner />}
      {acting ? busyLabel : label}
    </Button>
  );

  return (
    <div className="animate-fade-in space-y-5 lg:space-y-6">
      <PageTitle
        title="Mi QR"
        description={state === 'active' ? 'Descárgalo y ponlo donde se vea rápido.' : `Compra tus stickers para activar tu QR digital de emergencia (${price}).`}
      />

      {stepCurrent !== undefined && <Stepper current={stepCurrent} />}

      {/* ───── Sin pedido: oferta de stickers para activar el QR ───── */}
      {state === 'no_order' && (
        <section className={`${panel} overflow-hidden`}>
          <div className="grid lg:grid-cols-5">
            <div className="p-6 sm:p-8 lg:col-span-3">
              <h2 className="text-xl font-bold tracking-tight text-neutral-900 sm:text-2xl">Activa tu QR de emergencia</h2>
              <ul className="mt-6 space-y-5">
                {[
                  { icon: ScanLine, t: 'Sin cuenta ni app', d: 'Quien escanee ve lo que autorizaste.' },
                  { icon: BadgeDollarSign, t: 'Pago único', d: 'Sin renovaciones ni cobros automáticos.' },
                  { icon: ShieldCheck, t: 'Sin datos personales', d: 'El QR solo contiene un enlace con código aleatorio.' },
                ].map(({ icon: Icon, t, d }) => (
                  <li key={t} className="flex items-start gap-3.5">
                    <span className="flex h-9 w-9 flex-none items-center justify-center rounded-lg bg-brand-500/10 text-brand-500">
                      <Icon size={17} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-neutral-900">{t}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">{d}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-6 text-xs leading-relaxed text-text-secondary">
                Para activar tu QR, compra tu paquete de stickers físicos. Al aprobarse el pago, tu QR se activa automáticamente.
              </p>
            </div>
            <div className="flex flex-col bg-gradient-to-br from-brand-900 via-brand-800 to-brand-500 p-6 text-white sm:p-8 lg:col-span-2">
              <p className="text-sm font-medium text-white/75">Stickers físicos + QR digital</p>
              <p className="mt-2 text-5xl font-extrabold tracking-tight">{price}</p>
              <div className="mt-8 space-y-3 lg:mt-auto">
                <Link
                  to={routes.dashboardOrders}
                  className="btn w-full bg-white px-5 py-3 text-sm text-brand-500 shadow-soft hover:-translate-y-0.5 hover:bg-brand-50"
                >
                  <Package size={16} aria-hidden="true" />
                  {acting ? <Spinner /> : <CreditCard size={16} aria-hidden="true" />}
                  {acting ? 'Redirigiendo...' : 'Comprar stickers'}
                </Link>
                <WhatsAppButton message={waActivate} onDark className="w-full py-3" />
                <p className="flex items-center justify-center gap-1.5 pt-1 text-xs text-white/65">
                  <Lock size={12} aria-hidden="true" /> Pago seguro con Mercado Pago
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ───── Pago pendiente o en revisión ───── */}
      {(state === 'unpaid' || state === 'under_review') && (
        <StateCard
          icon={Clock}
          tone="amber"
          title={state === 'under_review' ? 'Pago en revisión' : 'Pago pendiente'}
          actions={
            <>
              {state === 'unpaid' && payButton(order ? 'Ir al pago' : 'Crear pedido y pagar', 'Procesando...')}
              <WhatsAppButton message={waPay} />
            </>
          }
        >
          <p>
            {state === 'under_review'
              ? 'Mercado Pago está procesando tu pago. Cuando lo apruebe, tu QR se activará automáticamente.'
              : order
                ? `Completa el pago de ${price} para activar tu QR.`
                : `Crea tu pedido de ${price} para continuar.`}
          </p>
          {order?.order_number && (
            <p className="mt-3 text-xs">
              Pedido <span className="font-mono font-semibold text-neutral-900">{order.order_number}</span>
            </p>
          )}
        </StateCard>
      )}

      {/* ───── Pago aprobado, activando QR ───── */}
      {state === 'approved_no_qr' && (
        <StateCard
          icon={CheckCircle2}
          tone="emerald"
          title="Pago aprobado"
          actions={
            <>
              {payButton('Reintentar activación', 'Procesando...')}
              <WhatsAppButton message={waPay} />
            </>
          }
        >
          Tu pago fue aprobado. Tu QR se está activando automáticamente. Si no aparece en unos momentos, intenta de nuevo.
        </StateCard>
      )}

      {/* ───── QR activo (solo se revela con el sticker físico) ───── */}
      {state === 'active' && identifier && (
        <div className="grid items-start gap-5 lg:grid-cols-5">
          {/* Panel orientado al sticker físico, sin QR digital descargable */}
          <section className={`${panel} overflow-hidden lg:col-span-2`} aria-label="Acceso con sticker físico">
            <div className="relative px-5 py-8 sm:px-8">
              <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0" />
              <div className="relative mx-auto w-fit rounded-2xl bg-brand-50 p-6 shadow-glow ring-1 ring-brand-200/50 sm:p-8">
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-500/10 text-brand-600 shadow-lg">
                  <Package size={40} aria-hidden="true" />
                </span>
              </div>
            </div>

            <div className="space-y-3 border-t border-brand-50/40 p-5 sm:p-6">
              <h2 className="text-lg font-bold text-neutral-900">Tu QR se activa con el sticker físico</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                Por seguridad y privacidad, no se muestra el código QR digital en esta pantalla. El acceso a tu
                perfil de emergencia se hace únicamente escaneando el <strong>sticker físico</strong> que recibes al
                completar tu compra.
              </p>
              <Link
                to={routes.dashboardOrders}
                className="w-full btn-primary mt-4"
              >
                <Package size={16} /> Pedir stickers físicos
              </Link>
              <WhatsAppButton message={waHelp} className="w-full mt-3 py-3" />
            </div>
          </section>

          <div className="space-y-4 lg:col-span-3">
            <section className={`${panel} p-5 sm:p-6`} aria-labelledby="place-title">
              <h2 id="place-title" className="text-base font-semibold text-neutral-900">Pon el sticker donde se vea rápido</h2>
              <p className="mt-1 text-sm text-text-secondary">En una emergencia nadie va a buscarlo: tiene que estar a la vista.</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {['Casco', 'Moto o bicicleta', 'Mochila', 'Billetera', 'Llavero', 'Carné o credencial'].map((place) => (
                  <li key={place} className="rounded-full border border-border bg-brand-50/60 px-3 py-1 text-xs font-medium text-neutral-900">{place}</li>
                ))}
              </ul>
              <Link
                to={routes.dashboardOrders}
                className="mt-5 px-5 py-2.5 text-sm btn-primary"
              >
                <Package size={16} /> Pedir más stickers
              </Link>
            </section>

            <section className={`${panel} p-5 sm:p-6`} aria-labelledby="shown-title">
              <h2 id="shown-title" className="text-base font-semibold text-neutral-900">Qué ve quien lo escanea</h2>
              <p className="mt-1 text-sm text-text-secondary">
                Quien escanee tu sticker físico verá solo la información que autorizaste en tu perfil de emergencia.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link to={routes.dashboardPrivacy} className="btn-outline px-4 py-2 text-sm">
                  <ShieldCheck size={16} aria-hidden="true" /> Elegir qué se muestra
                </Link>
                <Link to={routes.dashboardMiPerfil} className="btn-outline px-4 py-2 text-sm">
                  <User size={16} aria-hidden="true" /> Editar mi perfil
                </Link>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ───── Pago rechazado ───── */}
      {state === 'rejected' && (
        <StateCard
          icon={AlertTriangle}
          tone="rose"
          title="Pago no completado"
          actions={
            <>
              {payButton(order ? 'Intentar de nuevo' : 'Crear nuevo pedido', 'Procesando...')}
              <WhatsAppButton message={waPay} />
            </>
          }
        >
          El pago no fue aprobado, así que tu QR sigue inactivo. Compra tus stickers nuevamente para activarlo.
        </StateCard>
      )}

      {/* ───── Desactivado ───── */}
      {state === 'deactivated' && (
        <div className={`${panel} p-6 lg:p-8`}>
          <EmptyState
            icon={AlertCircle}
            title="QR desactivado"
            text="Este código ya no muestra información. Escríbenos si quieres reactivarlo."
          />
          <div className="mt-6 flex justify-center">
            <a href={waLink(waHelp)} target="_blank" rel="noopener noreferrer" className="btn-outline px-5 py-2.5 text-sm">
              <MessageCircle size={16} aria-hidden="true" /> Hablar con soporte
            </a>
          </div>
        </div>
      )}

      {/* ───── Error ───── */}
      {state === 'error' && (
        <div className={`${panel} p-6 lg:p-8`}>
          <EmptyState icon={AlertCircle} title="No se pudo cargar tu QR" text="Inténtalo de nuevo en unos momentos." />
          <div className="mt-6 flex justify-center">
            <Button onClick={() => setAttempt((a) => a + 1)} variant="outline">
              <RotateCcw size={16} /> Recargar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default QrPage;
