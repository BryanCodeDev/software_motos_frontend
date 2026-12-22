import { useState, useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Phone, Mail, AlertCircle, Droplet, AlertTriangle, ArrowRight,
  FileText, Bell, Stethoscope, Pill, MessageCircle, User, Users,
  Share2, Check, PhoneCall, Calendar, Ruler, Scale, Baby, Settings, Shield, IdCard, RefreshCw,
  Briefcase, Building,
} from 'lucide-react';
import api from '../../api/client';
import Seo from '../../components/Seo';

const EMERGENCY_NUMBER = '123';

/* ───────── Constantes de diseño (misma identidad que el Home: borgoña, rosa suave, grafito) ───────── */
const EASE = [0.22, 1, 0.36, 1];

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.03 } },
};
const item = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};

const cleanPhone = (phone) => String(phone).replace(/[^\d+]/g, '');

/* WhatsApp necesita el indicativo del país. Sin «+», un celular colombiano de 10 dígitos recibe el 57. */
const waNumber = (raw) => {
  const text = String(raw || '').trim();
  const digits = text.replace(/\D/g, '');
  if (text.startsWith('+')) return digits;
  return digits.length === 10 ? `57${digits}` : digits;
};

/** Fecha legible + edad. Si la fecha no se puede leer, se muestra tal cual. */
const parseDob = (value) => {
  if (!value) return { text: '', age: null };
  const d = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { text: String(value), age: null };
  const text = d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age -= 1;
  return { text, age: age >= 0 && age < 130 ? age : null };
};

/* ───────── Estructura común (sin cabecera ni pie propios: ya los pone el layout) ───────── */
const Shell = ({ children, title = 'Perfil de emergencia', withBar = false }) => (
  <MotionConfig reducedMotion="user">
    <main className={`min-h-screen bg-brand-50/70 ${withBar ? 'pb-24 sm:pb-0' : ''}`}>
      <Seo title={title} description="Información de contacto de emergencia" noindex />
      {children}
    </main>
  </MotionConfig>
);

const Notice = ({ icon: Icon, tone = 'muted', title, text, extra, onRetry, showHome = false }) => (
  <Shell title={title}>
    <div className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE }}
        className="rounded-3xl border border-border bg-white p-8 text-center shadow-card sm:p-10"
        role="alert"
      >
        <div
          className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl ring-1 ${
            tone === 'danger' ? 'bg-rose-50 text-rose-600 ring-rose-600/15' : 'bg-brand-500/10 text-brand-500 ring-brand-500/15'
          }`}
        >
          <Icon className="h-8 w-8" aria-hidden="true" />
        </div>
        <h1 className="mb-3 text-2xl font-bold tracking-tight text-neutral-900">{title}</h1>
        {text && <p className="mx-auto max-w-md leading-relaxed text-text-secondary">{text}</p>}
        {extra && <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-text-secondary">{extra}</p>}
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          {onRetry && (
            <button type="button" onClick={onRetry} className="btn-primary min-h-[48px] w-full px-5 text-sm sm:w-auto">
              <RefreshCw size={16} aria-hidden="true" /> Reintentar
            </button>
          )}
          <a
            href={`tel:${EMERGENCY_NUMBER}`}
            className="btn min-h-[48px] w-full border border-rose-500/40 bg-rose-50 px-5 text-sm text-rose-700 hover:bg-rose-100 sm:w-auto"
          >
            <PhoneCall className="h-4 w-4" aria-hidden="true" /> Llamar al {EMERGENCY_NUMBER}
          </a>
          {showHome && (
            <Link to="/" className="btn-outline min-h-[48px] w-full px-5 text-sm sm:w-auto">
              Ir al inicio
            </Link>
          )}
        </div>
      </motion.div>
    </div>
  </Shell>
);

const LoadingSkeleton = () => (
  <Shell>
    <div role="status" aria-busy="true" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Cargando información…</span>
      <div className="bg-brand-900 pb-20 pt-8">
        <div className="mx-auto max-w-6xl space-y-4 px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 rounded-full bg-white/15" />
            <div className="flex-1 space-y-2">
              <div className="h-7 w-2/3 rounded bg-white/15" />
              <div className="h-4 w-1/4 rounded bg-white/10" />
            </div>
          </div>
          <div className="h-14 w-40 rounded-xl bg-white/15" />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="h-16 rounded-2xl bg-white/15" />
            <div className="h-16 rounded-2xl bg-white/15" />
          </div>
        </div>
      </div>
      <div className="mx-auto -mt-10 grid max-w-6xl gap-4 px-4 sm:px-6 lg:grid-cols-3">
        <div className="h-64 rounded-2xl bg-white" />
        <div className="h-64 rounded-2xl bg-white" />
        <div className="h-64 rounded-2xl bg-white" />
      </div>
    </div>
  </Shell>
);

/* ───────── Piezas ───────── */

/** Dato de la ficha. `alert` resalta lo crítico (alergias). `href` lo vuelve tocable (teléfonos). */
const StatItem = ({ icon: Icon, label, value, alert = false, compact = false, href }) => {
  const body = (
    <>
      <span
        className={`flex flex-shrink-0 items-center justify-center rounded-lg ${compact ? 'h-9 w-9' : 'h-10 w-10'} ${
          alert ? 'bg-amber-100 text-amber-700' : 'bg-brand-500/10 text-brand-500'
        }`}
      >
        <Icon className={compact ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className={`block text-xs font-semibold ${alert ? 'text-amber-800' : 'text-text-secondary'}`}>{label}</span>
        <span className={`mt-0.5 block break-words font-semibold leading-snug text-neutral-900 ${compact ? 'text-sm' : 'text-base'}`}>
          {value}
        </span>
      </span>
    </>
  );
  const cls = `flex items-start gap-3 rounded-xl border ${compact ? 'p-3' : 'p-3.5'} ${
    alert ? 'border-amber-300 bg-amber-50' : 'border-border bg-white'
  }`;
  return href ? (
    <a href={href} className={`${cls} focus-ring transition-colors hover:border-brand-500/50 hover:bg-brand-50`}>{body}</a>
  ) : (
    <div className={cls}>{body}</div>
  );
};

const SectionCard = ({ icon: Icon, title, aside, children }) => (
  <motion.section variants={item} className="rounded-2xl border border-border bg-white p-4 shadow-card sm:p-5" aria-label={title}>
    <div className="mb-3.5 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-sm font-bold uppercase tracking-wider text-neutral-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/10 text-brand-500">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        {title}
      </h2>
      {aside}
    </div>
    {children}
  </motion.section>
);

/**
 * Botón de llamada grande.
 * variant="card": en la cabecera. variant="bar": barra fija inferior en móvil.
 * tone: light (blanco sobre fondo oscuro), danger (123), brand.
 */
const CallButton = ({ href, icon: Icon, label, sublabel, tone = 'light', variant = 'card' }) => {
  const tones = {
    light: 'bg-white text-brand-700 hover:bg-brand-50',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
    brand: 'bg-brand-500 text-white hover:bg-brand-600',
  };
  const isBar = variant === 'bar';
  const tile = tone === 'light' ? 'bg-brand-500/10 text-brand-600' : 'bg-white/20';
  return (
    <a
      href={href}
      className={`focus-ring group flex items-center rounded-2xl font-bold shadow-soft transition-all hover:-translate-y-0.5 active:scale-[0.98] ${tones[tone]} ${
        isBar ? 'min-h-[52px] flex-1 justify-center gap-2 px-3 py-3 text-sm' : 'min-h-[64px] gap-3 px-4 py-3 text-base'
      }`}
    >
      <span className={`flex flex-shrink-0 items-center justify-center rounded-xl ${tile} ${isBar ? 'h-8 w-8' : 'h-11 w-11'}`}>
        <Icon className={isBar ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 text-left leading-tight">
        <span className="block truncate">{label}</span>
        {sublabel && !isBar && <span className="mt-0.5 block truncate text-xs font-medium opacity-80">{sublabel}</span>}
      </span>
      {!isBar && <ArrowRight className="h-5 w-5 flex-none opacity-60 transition-transform group-hover:translate-x-1" aria-hidden="true" />}
    </a>
  );
};

/** Acciones de contacto (llamar / WhatsApp / correo). */
const ContactActions = ({ c, displayName, phone, hasPhone, hasEmail }) => {
  const message = `Hola ${c.name}, escaneé el QR de ${displayName} en Tu QR te Cuida y apareces como su contacto. ¿Puedes comunicarte lo antes posible? Gracias.`;
  return (
    <div className="grid grid-cols-2 gap-2">
      {hasPhone && (
        <a
          href={`tel:${phone}`}
          className="focus-ring flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand-500 text-sm font-bold text-white transition-all hover:-translate-y-0.5 hover:bg-brand-600 active:scale-[0.98]"
        >
          <Phone className="h-4 w-4" aria-hidden="true" /> Llamar
        </a>
      )}
      {hasPhone && (
        <a
          href={`https://wa.me/${waNumber(c.phone)}?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="focus-ring flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-emerald-500 bg-emerald-50 text-sm font-bold text-emerald-700 transition-all hover:-translate-y-0.5 hover:bg-emerald-100 active:scale-[0.98]"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
        </a>
      )}
      {hasEmail && (
        <a
          href={`mailto:${c.email}`}
          className="focus-ring col-span-2 flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border bg-white text-sm font-medium text-neutral-900 transition-all hover:border-brand-500/50 hover:bg-brand-50"
        >
          <Mail className="h-4 w-4" aria-hidden="true" /> Enviar correo
        </a>
      )}
      {!hasPhone && !hasEmail && (
        <div className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-brand-50/50 py-3 text-sm font-medium text-text-secondary">
          <AlertCircle className="h-4 w-4" aria-hidden="true" /> Sin datos de contacto
        </div>
      )}
    </div>
  );
};

const ContactCard = ({ c, displayName, isPrimary }) => {
  const phone = c.phone ? cleanPhone(c.phone) : '';
  const hasPhone = Boolean(phone);
  const hasEmail = Boolean(c.email);

  return (
    <div
      className={`rounded-xl border p-3.5 transition-all duration-300 hover:shadow-card ${
        isPrimary ? 'border-brand-500/40 bg-brand-500/5' : 'border-border bg-white'
      }`}
    >
      <div className="mb-3 flex items-center gap-3">
        <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-brand-500/10 text-brand-500 ring-1 ring-brand-500/20">
          <User className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-bold text-neutral-900">{c.name}</p>
          <p className="truncate text-sm text-text-secondary">
            {[c.relationship, hasPhone ? c.phone : null].filter(Boolean).join(' · ')}
          </p>
        </div>
        {isPrimary && (
          <span className="flex-none rounded-full bg-brand-500 px-2.5 py-1 text-xs font-bold text-white">Principal</span>
        )}
      </div>

      <ContactActions c={c} displayName={displayName} phone={phone} hasPhone={hasPhone} hasEmail={hasEmail} />
    </div>
  );
};

/* ───────── Página ───────── */
export const PublicEmergency = () => {
  const { identifier } = useParams();
  const [profile, setProfile] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [showBar, setShowBar] = useState(false);
  const quickRef = useRef(null);
  const scanRecorded = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    let isMounted = true;
    (async () => {
      try {
        if (isMounted) {
          setStatus('loading');
          setError(null);
          setProfile(null);
        }
        const res = await api.get(`/profiles/public/${encodeURIComponent(identifier)}`, {
          signal: controller.signal,
        });
        if (!isMounted) return;
        setProfile(res.data.profile || res.data);
        setStatus(res.data.status || 'active');

        // Registro de escaneo QR (métricas). Tolerante a fallos: nunca rompe
        // la carga del perfil. Sin GPS, sin IP completa, sin datos médicos.
        if (isMounted && !scanRecorded.current && identifier) {
          scanRecorded.current = true;
          try {
            await api.post('/identifiers/scans', {
              identifier_value: identifier,
              result: res.data.status === 'active' ? 'active' : 'inactive',
            });
          } catch {
            /* No bloquear la página si falla el registro de escaneo. */
          }
        }
      } catch (err) {
        if (!isMounted) return;
        if (err.name === 'AbortError' || err.code === 'ERR_CANCELED') {
          return;
        }
        if (err.response) {
          if (err.response.status === 410) {
            const code = err.response.data?.code;
            const hint = err.response.data?.hint;
            if (code === 'qr_no_profile' || hint === 'qr_no_profile') {
              setStatus('no_profile');
              setError('El propietario de este QR aún no ha completado sus datos de emergencia.');
            } else if (code === 'qr_profile_disabled' || hint === 'qr_profile_disabled') {
              setStatus('no_profile');
              setError('El perfil de emergencia asociado a este QR está desactivado.');
            } else if (code === 'qr_pending_activation') {
              setStatus('inactive');
              setError('Este QR todavía no está activado.');
            } else if (code === 'qr_disabled') {
              setStatus('inactive');
              setError('Este QR está deshabilitado.');
            } else {
              setStatus('inactive');
              setError('Este identificador ya no está activo.');
            }
          } else if (err.response.status === 404) {
            setStatus('notfound');
            setError('No encontramos este perfil de emergencia. Revisa que el QR esté completo.');
          } else {
            setStatus('error');
            setError('No pudimos cargar el perfil. Intenta de nuevo.');
          }
        } else {
          setStatus('error');
          setError('No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.');
        }
      }
    })();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [identifier, attempt]);

  /* En móvil, cuando los botones de llamada salen de pantalla aparece una barra fija abajo */
  useEffect(() => {
    const el = quickRef.current;
    if (!el || !('IntersectionObserver' in window)) return undefined;
    const io = new IntersectionObserver(([entry]) => setShowBar(!entry.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, [status, profile]);

  if (status === 'loading') return <LoadingSkeleton />;

  if (status === 'no_profile') {
    return (
      <Notice
        icon={AlertCircle}
        tone="danger"
        title="Datos de emergencia incompletos"
        text={error}
        extra="Este QR está activo, pero el propietario aún no ha completado su perfil de emergencia. No hay información pública que mostrar."
        showHome
      />
    );
  }

  if (status === 'inactive') {
    return (
      <Notice
        icon={AlertCircle}
        tone="danger"
        title="Este QR ya no está activo"
        text={error}
        extra="Esta página ya no muestra información personal: el propietario desactivó o reemplazó este identificador."
        showHome
      />
    );
  }

  if (status === 'notfound') {
    return <Notice icon={AlertCircle} title="Perfil no encontrado" text={error} showHome />;
  }

  if (status === 'error') {
    return (
      <Notice
        icon={AlertCircle}
        tone="danger"
        title="No se pudo cargar"
        text={error}
        onRetry={() => setAttempt((a) => a + 1)}
      />
    );
  }

  if (!profile) {
    return <Notice icon={AlertCircle} title="Sin información" text="Este perfil no tiene datos públicos." />;
  }

  const medical = profile.medical || {};
  const contacts = profile.contacts || [];
  const displayName = profile.display_name || 'Titular';
  const dob = parseDob(profile.date_of_birth);

  // Los booleanos/numéricos llegan como 0/1 desde MySQL: se normalizan para no pintar un "0" suelto.
  const isPregnant = Boolean(Number(medical.is_pregnant));
  const hasHeight = Boolean(Number(medical.height_cm));
  const hasWeight = Boolean(Number(medical.weight_kg));

  const hasVitals = Boolean(
    medical.allergies ||
      medical.medical_conditions ||
      medical.medications ||
      medical.medical_devices ||
      isPregnant
  );
  const hasOther = Boolean(
    profile.date_of_birth ||
      profile.document_number ||
      profile.insurance_company ||
      profile.insurance_policy_number ||
      profile.primary_doctor_name ||
      profile.primary_doctor_phone ||
      hasHeight ||
      hasWeight
  );
  const hasNotes = Boolean(profile.additional_info || profile.emergency_note);
  const hasContacts = contacts.length > 0;
  const isEmpty = !hasVitals && !hasOther && !hasNotes && !hasContacts && !profile.blood_type;

  const primaryContact = contacts.find((c) => c.phone && c.display_phone);
  const primaryPhone = primaryContact?.phone;
  // El contacto principal va primero: es a quien más rápido se debe llamar.
  const orderedContacts = primaryContact ? [primaryContact, ...contacts.filter((c) => c !== primaryContact)] : contacts;
  const primaryFirstName = primaryContact ? String(primaryContact.name || '').trim().split(/\s+/)[0] : '';

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: displayName, text: 'Perfil de emergencia de Tu QR te Cuida', url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {
      /* El usuario canceló o el navegador lo bloqueó: no hay nada que mostrar. */
    }
  };

  // La columna 3 solo existe si hay información complementaria.
  const hasExtra = Boolean(profile.additional_info) || hasOther;
  const showCol1 = hasContacts || isEmpty;
  const colCount = [showCol1, hasVitals, hasExtra].filter(Boolean).length;
  const gridCols = colCount >= 3 ? 'lg:grid-cols-3' : colCount === 2 ? 'lg:grid-cols-2' : '';
  const hasHeroAlerts = Boolean(profile.blood_type || medical.allergies || isPregnant);

  const isBusiness = profile.profile_modality === 'business';
  const business = profile.business || {};

  return (
    <Shell withBar>
      <motion.div variants={container} initial="hidden" animate="show">
        {/* ───────── CABECERA: quién es, lo vital y a quién llamar ───────── */}
        <header className="relative isolate overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-brand-500 pb-20 pt-6 text-white sm:pb-24 sm:pt-8">
          <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0 -z-10 opacity-25" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 -z-10 h-72 w-72 rounded-full bg-brand-400/30 blur-3xl animate-float" />

          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <motion.p variants={item} className="mb-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-white/85">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full rounded-full bg-white animate-pulse-ring" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
              </span>
              Información compartida por su titular
            </motion.p>

            <motion.div variants={item} className="flex items-start gap-4">
              {profile.photo_url ? (
                <img
                  src={profile.photo_url}
                  alt={`Fotografía de ${displayName}`}
                  width="96"
                  height="96"
                  decoding="async"
                  className="h-20 w-20 flex-shrink-0 rounded-full border-[3px] border-white/90 object-cover shadow-lg sm:h-24 sm:w-24"
                />
              ) : (
                <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-full bg-white/15 ring-4 ring-white/25 sm:h-24 sm:w-24">
                  <User className="h-9 w-9 sm:h-11 sm:w-11" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1 pt-1">
                <h1 className="break-words text-3xl font-extrabold leading-tight tracking-tight [text-wrap:balance] sm:text-4xl">
                  {displayName}
                </h1>
                {dob.age !== null && <p className="mt-1 text-base text-white/85">{dob.age} años</p>}
              </div>
              <button
                type="button"
                onClick={handleShare}
                aria-label={copied ? 'Enlace copiado' : 'Compartir perfil'}
                className="focus-ring flex h-11 w-11 flex-none items-center justify-center rounded-xl border border-white/30 text-white transition-all hover:bg-white/10 active:scale-95"
              >
                {copied ? <Check className="h-5 w-5" aria-hidden="true" /> : <Share2 className="h-5 w-5" aria-hidden="true" />}
              </button>
            </motion.div>

            {/* Lo crítico, a primera vista */}
            {hasHeroAlerts && (
              <motion.ul variants={item} className="mt-5 flex flex-wrap items-stretch gap-2.5" aria-label="Datos clave">
                {profile.blood_type && (
                  <li className="flex items-center gap-3 rounded-2xl bg-white px-4 py-2.5 text-brand-600 shadow-soft">
                    <Droplet className="h-7 w-7" aria-hidden="true" />
                    <span className="leading-none">
                      <span className="block text-xs font-semibold text-text-secondary">Grupo sanguíneo</span>
                      <span className="mt-1 block text-3xl font-extrabold tracking-tight">{profile.blood_type}</span>
                    </span>
                  </li>
                )}
                {medical.allergies && (
                  <li className="flex min-w-0 flex-1 basis-56 items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-amber-900 shadow-soft">
                    <AlertTriangle className="h-6 w-6 flex-none text-amber-600" aria-hidden="true" />
                    <span className="min-w-0 leading-snug">
                      <span className="block text-xs font-bold uppercase tracking-wide text-amber-800">Alergias</span>
                      <span className="line-clamp-2 block break-words text-base font-semibold">{medical.allergies}</span>
                    </span>
                  </li>
                )}
                {isPregnant && (
                  <li className="flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-base font-semibold text-brand-700 shadow-soft">
                    <Baby className="h-5 w-5" aria-hidden="true" /> Embarazo
                  </li>
                )}
              </motion.ul>
            )}

            {/* A quién llamar: siempre a la vista al abrir la página */}
            <motion.div
              variants={item}
              ref={quickRef}
              className={`mt-6 grid gap-3 ${primaryContact ? 'sm:grid-cols-2' : 'sm:max-w-md'}`}
            >
              {primaryContact && (
                <CallButton
                  href={`tel:${cleanPhone(primaryPhone)}`}
                  icon={Phone}
                  label={`Llamar a ${primaryFirstName || 'contacto'}`}
                  sublabel={[primaryContact.relationship, 'Contacto principal'].filter(Boolean).join(' · ')}
                  tone="light"
                />
              )}
              <CallButton
                href={`tel:${EMERGENCY_NUMBER}`}
                icon={PhoneCall}
                label={`Llamar al ${EMERGENCY_NUMBER}`}
                sublabel="Línea de emergencias"
                tone="danger"
              />
            </motion.div>
          </div>
        </header>

        {/* ───────── CONTENIDO ───────── */}
        <div className="relative mx-auto -mt-10 max-w-6xl space-y-4 px-4 pb-10 sm:-mt-12 sm:space-y-5 sm:px-6">
          {profile.emergency_note && (
            <motion.div
              variants={item}
              role="note"
              className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-card"
            >
              <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Bell className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="mb-0.5 text-xs font-bold uppercase tracking-wider text-amber-800">Nota importante</p>
                <p className="break-words text-base leading-snug text-neutral-900">{profile.emergency_note}</p>
              </div>
            </motion.div>
          )}

          {isBusiness ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-4 sm:space-y-5">
                <SectionCard icon={IdCard} title="Identificación">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {profile.display_name && <StatItem icon={User} label="Nombre completo" value={profile.display_name} />}
                    {business.company_name && <StatItem icon={Building} label="Empresa" value={business.company_name} />}
                    {business.job_title && <StatItem icon={Briefcase} label="Cargo o función" value={business.job_title} />}
                    {business.department && <StatItem icon={Briefcase} label="Área o departamento" value={business.department} />}
                  </div>
                </SectionCard>
              </div>
              <div className="space-y-4 sm:space-y-5">
                <SectionCard icon={Briefcase} title="Información operativa">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {business.mobile_phone && (
                      <StatItem
                        icon={Phone}
                        label="Número móvil"
                        value={business.mobile_phone}
                        href={`tel:${cleanPhone(business.mobile_phone)}`}
                      />
                    )}
                    {business.vehicle_plate && <StatItem icon={IdCard} label="Placa del vehículo" value={business.vehicle_plate} />}
                    {business.vehicle_type && <StatItem icon={Briefcase} label="Tipo de vehículo" value={business.vehicle_type} />}
                    {business.vehicle_internal_id && (
                      <StatItem icon={IdCard} label="Identificación interna del vehículo" value={business.vehicle_internal_id} />
                    )}
                  </div>
                </SectionCard>
              </div>
              <div className="space-y-4 sm:space-y-5">
                <SectionCard icon={AlertTriangle} title="Información de emergencia">
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                    {profile.blood_type && <StatItem icon={Droplet} label="Grupo sanguíneo" value={profile.blood_type} />}
                    {medical.allergies && (
                      <StatItem icon={AlertTriangle} label="Alergias" value={medical.allergies} alert />
                    )}
                    {medical.medical_conditions && (
                      <StatItem icon={Stethoscope} label="Condiciones médicas" value={medical.medical_conditions} />
                    )}
                    {medical.medications && <StatItem icon={Pill} label="Medicamentos" value={medical.medications} />}
                    {medical.medical_devices && (
                      <StatItem icon={Settings} label="Dispositivos médicos" value={medical.medical_devices} />
                    )}
                    {isPregnant && <StatItem icon={Baby} label="Embarazo" value="Sí" />}
                  </div>
                  {contacts.length > 0 && (
                    <div className="mt-4">
                      <p className="mb-2 text-xs font-bold uppercase tracking-wider text-neutral-900">
                        Contactos de emergencia
                      </p>
                      <div className="space-y-3">
                        {orderedContacts.map((c, i) => (
                          <ContactCard key={c.id ?? i} c={c} displayName={displayName} isPrimary={c === primaryContact} />
                        ))}
                      </div>
                    </div>
                  )}
                </SectionCard>
              </div>
            </div>
          ) : (
            <div className={`grid gap-4 sm:gap-5 lg:items-start lg:gap-6 ${gridCols}`}>
              {/* Columna 1 · Contactos */}
              {showCol1 && (
                <div className="space-y-4 sm:space-y-5">
                  {hasContacts && (
                    <SectionCard
                      icon={Users}
                      title="Contactos"
                      aside={
                        <span className="rounded-full bg-brand-500/10 px-2.5 py-0.5 text-xs font-bold text-brand-600">
                          {contacts.length}
                        </span>
                      }
                    >
                      <div className="space-y-3">
                        {orderedContacts.map((c, i) => (
                          <ContactCard key={c.id ?? i} c={c} displayName={displayName} isPrimary={c === primaryContact} />
                        ))}
                      </div>
                    </SectionCard>
                  )}

                  {isEmpty && (
                    <motion.div variants={item} className="rounded-2xl border border-border bg-white p-8 text-center text-sm text-text-secondary shadow-card">
                      <AlertCircle className="mx-auto mb-3 h-6 w-6 opacity-50" aria-hidden="true" />
                      <p>El titular no ha compartido información pública.</p>
                      <p className="mt-2 text-xs">Si es una emergencia, llama al {EMERGENCY_NUMBER}.</p>
                    </motion.div>
                  )}
                </div>
              )}

              {/* Columna 2 · Datos médicos */}
              {hasVitals && (
                <div className="space-y-4 sm:space-y-5">
                  <SectionCard icon={Stethoscope} title="Datos médicos">
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                      {medical.allergies && (
                        <div className="sm:col-span-2 lg:col-span-1">
                          <StatItem icon={AlertTriangle} label="Alergias" value={medical.allergies} alert />
                        </div>
                      )}
                      {medical.medical_conditions && (
                        <StatItem icon={Stethoscope} label="Condiciones médicas" value={medical.medical_conditions} />
                      )}
                      {medical.medications && <StatItem icon={Pill} label="Medicamentos" value={medical.medications} />}
                      {medical.medical_devices && (
                        <StatItem icon={Settings} label="Dispositivos médicos" value={medical.medical_devices} />
                      )}
                      {isPregnant && <StatItem icon={Baby} label="Embarazo" value="Sí" />}
                    </div>
                  </SectionCard>
                </div>
              )}

              {/* Columna 3 · Información complementaria */}
              {hasExtra && (
                <div className="space-y-4 sm:space-y-5">
                  {profile.additional_info && (
                    <SectionCard icon={FileText} title="Información adicional">
                      <p className="break-words rounded-xl border border-border bg-brand-50/50 p-3.5 text-base leading-relaxed text-neutral-900">
                        {profile.additional_info}
                      </p>
                    </SectionCard>
                  )}

                  {hasOther && (
                    <SectionCard icon={IdCard} title="Otros datos">
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {profile.date_of_birth && <StatItem compact icon={Calendar} label="Fecha de nacimiento" value={dob.text} />}
                        {profile.document_number && <StatItem compact icon={IdCard} label="Documento" value={profile.document_number} />}
                        {profile.insurance_company && <StatItem compact icon={Shield} label="Seguro médico" value={profile.insurance_company} />}
                        {profile.insurance_policy_number && (
                          <StatItem compact icon={IdCard} label="Póliza de seguro" value={profile.insurance_policy_number} />
                        )}
                        {profile.primary_doctor_name && <StatItem compact icon={User} label="Médico tratante" value={profile.primary_doctor_name} />}
                        {profile.primary_doctor_phone && (
                          <StatItem
                            compact
                            icon={Phone}
                            label="Teléfono del médico"
                            value={profile.primary_doctor_phone}
                            href={`tel:${cleanPhone(profile.primary_doctor_phone)}`}
                          />
                        )}
                        {hasHeight && <StatItem compact icon={Ruler} label="Estatura" value={`${medical.height_cm} cm`} />}
                        {hasWeight && <StatItem compact icon={Scale} label="Peso" value={`${medical.weight_kg} kg`} />}
                      </div>
                    </SectionCard>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Aviso y puerta de entrada a la marca */}
          <motion.footer variants={item} className="rounded-2xl border border-border bg-white p-4 text-center shadow-card sm:p-5">
            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-text-secondary">
              Esta información la compartió su titular con Tu QR te Cuida. Es una herramienta de apoyo: no reemplaza a los
              servicios oficiales de emergencia. Si es urgente, llama al {EMERGENCY_NUMBER}.
            </p>
            <Link to="/" className="focus-ring mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand-500 hover:text-brand-600">
              Conoce Tu QR te Cuida <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </motion.footer>
        </div>
      </motion.div>

      {/* Barra fija en móvil: aparece cuando los botones de llamada ya no se ven */}
      <AnimatePresence>
        {showBar && (
          <motion.div
            role="region"
            aria-label="Acciones de emergencia"
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 px-3 pt-3 shadow-[0_-8px_30px_-12px_rgba(0,0,0,0.25)] backdrop-blur-xl sm:hidden"
            style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
          >
            <div className="mx-auto flex max-w-3xl gap-2">
              <CallButton variant="bar" href={`tel:${EMERGENCY_NUMBER}`} icon={PhoneCall} label={`Llamar al ${EMERGENCY_NUMBER}`} tone="danger" />
              {primaryPhone && (
                <CallButton
                  variant="bar"
                  href={`tel:${cleanPhone(primaryPhone)}`}
                  icon={Phone}
                  label={primaryFirstName ? `Llamar a ${primaryFirstName}` : 'Contacto'}
                  tone="brand"
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Shell>
  );
};

export default PublicEmergency;