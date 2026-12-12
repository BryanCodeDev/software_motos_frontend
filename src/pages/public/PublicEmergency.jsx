import { useState, useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Phone, Mail, AlertCircle, Droplet, AlertTriangle,
  FileText, Bell, Stethoscope, Pill, MessageCircle, User, Users,
  Share2, Check, PhoneCall, Calendar, Ruler, Scale, Baby, Settings, Shield, IdCard, Heart, RefreshCw,
} from 'lucide-react';
import api from '../../api/client';
import Seo from '../../components/Seo';

const EMERGENCY_NUMBER = '123';

/* ───────── Constantes de diseño (alineadas con Hero, Auth, Navbar y Footer) ───────── */
const EASE = [0.22, 1, 0.36, 1];
const panel =
  'rounded-2xl border border-white/40 bg-neutral-50 shadow-[0_20px_50px_-24px_rgba(0,0,0,0.7)] ring-1 ring-black/5';

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.03 } },
};
const item = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};

const cleanPhone = (phone) => String(phone).replace(/[^\d+]/g, '');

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

/* Clases estáticas: Tailwind no compila nombres armados dinámicamente (text-${x}). */
const TONES = {
  rose: 'bg-rose-50 text-rose-600 border-rose-200',
  amber: 'bg-amber-50 text-amber-600 border-amber-200',
  sky: 'bg-sky-50 text-sky-600 border-sky-200',
  emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  blue: 'bg-blue-50 text-blue-600 border-blue-200',
  indigo: 'bg-indigo-50 text-indigo-600 border-indigo-200',
  pink: 'bg-pink-50 text-pink-600 border-pink-200',
  gray: 'bg-neutral-100 text-neutral-600 border-neutral-200',
};

/* ───────── Estructura común (sin cabecera ni pie propios: ya los pone el layout) ───────── */
const Shell = ({ children, title = 'Perfil de emergencia', withBar = false }) => (
  <MotionConfig reducedMotion="user">
    <main
      className={`relative isolate min-h-screen overflow-hidden bg-neutral-950 px-3 pt-3 sm:px-4 sm:pt-5 lg:pt-4 ${
        withBar ? 'pb-28 sm:pb-6 lg:pb-0' : 'pb-2 sm:pb-3 lg:pb-0'
      }`}
    >
      <Seo title={title} description="Información de contacto de emergencia" noindex />

      {/* Atmósfera de marca: mismos degradados y glow que el Hero */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-900/60 via-transparent to-black/40" aria-hidden="true" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-brand-900/30 via-transparent to-transparent" aria-hidden="true" />
      <div
        className="absolute -top-32 left-1/2 -z-10 h-64 w-[40rem] max-w-full -translate-x-1/2 rounded-full bg-brand-500/20 blur-3xl"
        aria-hidden="true"
      />

      <div className="mx-auto max-w-7xl">{children}</div>
    </main>
  </MotionConfig>
);

const Notice = ({ icon: Icon, tone = 'muted', title, text, extra, onRetry, showHome = false }) => (
  <Shell title={title}>
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      className={`${panel} mx-auto max-w-2xl p-8 text-center shadow-glow sm:p-10`}
      role="alert"
    >
      <div
        className={`mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl ring-1 ${
          tone === 'danger' ? 'bg-rose-50 text-rose-600 ring-rose-600/15' : 'bg-brand-500/10 text-brand-500 ring-brand-500/15'
        }`}
      >
        <Icon className="h-7 w-7" aria-hidden="true" />
      </div>
      <h1 className="mb-3 text-2xl font-bold tracking-tight text-neutral-900">{title}</h1>
      {text && <p className="mx-auto max-w-md leading-relaxed text-text-secondary">{text}</p>}
      {extra && <p className="mx-auto mt-4 max-w-md text-xs leading-relaxed text-text-secondary">{extra}</p>}
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        {onRetry && (
          <button type="button" onClick={onRetry} className="btn-primary px-5 py-2.5 text-sm">
            <RefreshCw size={16} aria-hidden="true" /> Reintentar
          </button>
        )}
        <a
          href={`tel:${EMERGENCY_NUMBER}`}
          className="btn border border-rose-500/40 bg-rose-50 px-5 py-2.5 text-sm text-rose-700 hover:bg-rose-100"
        >
          <PhoneCall className="h-4 w-4" aria-hidden="true" /> Llamar al {EMERGENCY_NUMBER}
        </a>
        {showHome && (
          <Link to="/" className="btn-outline px-5 py-2.5 text-sm">
            Ir al inicio
          </Link>
        )}
      </div>
    </motion.div>
  </Shell>
);

const LoadingSkeleton = () => (
  <Shell>
    <div className="grid animate-pulse gap-3 lg:grid-cols-3 lg:gap-4" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Cargando información de emergencia…</span>
      <div className="space-y-3">
        <div className="h-40 rounded-2xl bg-white/10" />
        <div className="h-16 rounded-2xl bg-white/10" />
        <div className="h-16 rounded-2xl bg-white/10" />
      </div>
      <div className="h-72 rounded-2xl bg-white/10" />
      <div className="h-72 rounded-2xl bg-white/10" />
    </div>
  </Shell>
);

/* ───────── Piezas ───────── */

/** Dato vital: el valor va grande, la etiqueta pequeña. `alert` resalta lo crítico (alergias). */
const StatItem = ({ icon: Icon, label, value, tone = 'gray', alert = false, compact = false }) => (
  <div
    className={`flex items-start gap-3 rounded-xl border ${compact ? 'p-2.5' : 'p-3.5'} ${
      alert ? 'border-amber-300 bg-amber-50' : 'border-border bg-white'
    }`}
  >
    <span
      className={`flex flex-shrink-0 items-center justify-center rounded-lg border ${TONES[tone]} ${
        compact ? 'h-8 w-8' : 'h-10 w-10'
      }`}
    >
      <Icon className={compact ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
    </span>
    <div className="min-w-0">
      <p className={`font-medium ${alert ? 'text-amber-800' : 'text-text-secondary'} ${compact ? 'text-[11px]' : 'text-xs'}`}>
        {label}
      </p>
      <p
        className={`break-words font-semibold leading-snug text-neutral-900 ${
          compact ? 'mt-0.5 text-sm' : 'mt-0.5 text-base'
        }`}
      >
        {value}
      </p>
    </div>
  </div>
);

const SectionCard = ({ icon: Icon, title, aside, children, className = '' }) => (
  <motion.section variants={item} className={`${panel} p-4 sm:p-5 ${className}`} aria-label={title}>
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-sm font-semibold uppercase tracking-wider text-neutral-900">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/10 text-brand-500 ring-1 ring-brand-500/15">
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
 * Botón de acción rápida.
 * variant="card": botón ancho con el número grande a la derecha.
 * variant="bar": barra fija inferior en móvil.
 */
const QuickActionButton = ({ href, icon: Icon, label, sublabel, value, tone = 'brand', variant = 'card' }) => {
  const toneStyles = {
    brand: 'bg-brand-500 shadow-[0_16px_40px_-16px_rgba(159,18,57,0.7)] hover:bg-brand-600',
    rose: 'bg-rose-600 shadow-[0_16px_40px_-16px_rgba(225,29,72,0.7)] hover:bg-rose-700',
  };
  const isBar = variant === 'bar';
  return (
    <a
      href={href}
      className={`focus-ring group flex rounded-2xl text-white ring-1 ring-white/20 transition-all hover:-translate-y-0.5 active:scale-[0.99] ${toneStyles[tone]} ${
        isBar
          ? 'flex-1 items-center justify-center gap-2 p-3.5'
          : 'items-center justify-between gap-3 p-4'
      }`}
    >
      <span className="flex items-center gap-3">
        <span
          className={`flex flex-shrink-0 items-center justify-center rounded-xl bg-white/20 ${
            isBar ? 'h-8 w-8' : 'h-11 w-11'
          }`}
        >
          <Icon className={isBar ? 'h-4 w-4' : 'h-5 w-5'} aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <strong className={`block font-extrabold leading-tight ${isBar ? 'text-sm' : 'text-base'}`}>{label}</strong>
          {sublabel && !isBar && <span className="block truncate text-xs text-white/85">{sublabel}</span>}
        </span>
      </span>
      {value && !isBar && (
        <span className="text-3xl font-extrabold tabular-nums" aria-hidden="true">
          {value}
        </span>
      )}
    </a>
  );
};

/** Acciones de contacto (llamar / WhatsApp / correo). */
const ContactActions = ({ c, displayName, phone, hasPhone, hasEmail }) => {
  const message = `Hola ${c.name}, te escribo de parte de ${displayName}. Estás registrado como contacto de emergencia en Tu QR te Cuida (${window.location.origin}). Por favor, atiende lo antes posible. Gracias.`;
  return (
    <div className="grid grid-cols-2 gap-2">
      {hasPhone && (
        <a
          href={`tel:${phone}`}
          className="focus-ring flex items-center justify-center gap-2 rounded-xl bg-brand-500 py-3 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-brand-600 active:scale-[0.98]"
        >
          <Phone className="h-4 w-4" aria-hidden="true" /> Llamar
        </a>
      )}
      {hasPhone && (
        <a
          href={`https://wa.me/${phone.replace('+', '')}?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="focus-ring flex items-center justify-center gap-2 rounded-xl border border-emerald-500 bg-emerald-50 py-3 text-sm font-semibold text-emerald-700 transition-all hover:-translate-y-0.5 hover:bg-emerald-100 active:scale-[0.98]"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
        </a>
      )}
      {hasEmail && (
        <a
          href={`mailto:${c.email}`}
          className="focus-ring col-span-2 flex items-center justify-center gap-2 rounded-xl border border-border bg-white py-2 text-xs font-medium text-neutral-900 transition-all hover:border-brand-500/50 hover:bg-brand-50"
        >
          <Mail className="h-3.5 w-3.5" aria-hidden="true" /> Enviar correo
        </a>
      )}
      {!hasPhone && !hasEmail && (
        <div className="col-span-2 flex items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-brand-50/50 py-3 text-xs font-medium text-text-secondary">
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
      className={`rounded-xl border p-3.5 transition-all duration-300 hover:border-brand-500/50 hover:shadow-card ${
        isPrimary ? 'border-brand-500/30 bg-brand-500/5' : 'border-border bg-white'
      }`}
    >
      <div className="mb-2.5 flex items-center gap-3">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-brand-500/10 text-brand-500 ring-1 ring-brand-500/20">
          <User className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold text-neutral-900">{c.name}</p>
          <p className="truncate text-xs text-text-secondary">
            {[c.relationship, hasPhone ? c.phone : null].filter(Boolean).join(' · ')}
          </p>
        </div>
        {isPrimary && (
          <span className="flex-none rounded-full border border-brand-500/30 bg-brand-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-500">
            Principal
          </span>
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

  /* En móvil, cuando las acciones rápidas salen de pantalla aparece una barra fija abajo */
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

  return (
    <Shell withBar>
      <motion.div
        variants={container}
        initial="hidden"
        animate="show"
        className={`grid gap-3 sm:gap-4 lg:gap-6 lg:items-start lg:[grid-template-rows:auto_auto] lg:max-w-[1200px] lg:mx-auto ${hasExtra ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}
      >
        {/* ───────── COLUMNA 1 · 1) Quién es · 2) A quién llamar ───────── */}
        <div className="space-y-3 sm:space-y-4">
          {/* IDENTIDAD + GRUPO SANGUÍNEO */}
          <motion.section
            variants={item}
            aria-label="Titular del perfil"
            className="relative overflow-hidden rounded-2xl border border-white/20 bg-gradient-to-br from-brand-500 via-brand-700 to-brand-900 p-4 text-white shadow-glow ring-1 ring-black/5 sm:p-5"
          >
            <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0 opacity-30" />
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-3xl animate-float" />

            <div className="relative flex items-start gap-3 sm:gap-4">
              {profile.photo_url ? (
                <img
                  src={profile.photo_url}
                  alt="Fotografía del titular"
                  className="h-16 w-16 flex-shrink-0 rounded-full border-[3px] border-white/90 object-cover shadow-lg sm:h-20 sm:w-20"
                />
              ) : (
                <span className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full bg-white/15 ring-4 ring-white/25 sm:h-20 sm:w-20">
                  <User className="h-7 w-7 sm:h-9 sm:w-9" aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="mb-1 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/90">
                  <span className="relative flex h-2 w-2" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-white animate-pulse-ring" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                  </span>
                  Perfil de emergencia
                </p>
                <h1 className="break-words text-2xl font-extrabold leading-tight tracking-tight [text-wrap:balance] sm:text-3xl">
                  {displayName}
                </h1>
                {dob.age !== null && <p className="mt-0.5 text-sm text-white/80">{dob.age} años</p>}
              </div>
              <button
                type="button"
                onClick={handleShare}
                aria-label={copied ? 'Enlace copiado' : 'Compartir perfil'}
                className="focus-ring flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-white/30 text-white transition-all hover:bg-white/10 active:scale-95"
              >
                {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Share2 className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>

            {profile.blood_type && (
              <div className="relative mt-3 flex flex-wrap gap-2.5 sm:mt-4">
                {profile.blood_type && (
                  <div className="flex flex-1 items-center gap-3 rounded-xl bg-white px-4 py-2 text-brand-500 shadow-soft">
                    <Droplet className="h-6 w-6" aria-hidden="true" />
                    <div className="leading-none">
                      <p className="text-[11px] font-medium text-text-secondary">Grupo sanguíneo</p>
                      <p className="mt-1 text-3xl font-extrabold tracking-tight">{profile.blood_type}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </motion.section>

          {/* 2) CONTACTOS: el principal va primero */}
          {hasContacts && (
            <SectionCard
              icon={Users}
              title="Contactos"
              aside={
                <span className="rounded-full bg-brand-500/10 px-2.5 py-0.5 text-xs font-semibold text-brand-500">
                  {contacts.length}
                </span>
              }
            >
              <div className="space-y-2.5">
                {orderedContacts.map((c, i) => (
                  <ContactCard key={c.id ?? i} c={c} displayName={displayName} isPrimary={c === primaryContact} />
                ))}
              </div>
            </SectionCard>
          )}

          {isEmpty && (
            <motion.div variants={item} className={`${panel} p-8 text-center text-sm text-text-secondary`}>
              <AlertCircle className="mx-auto mb-3 h-6 w-6 opacity-50" aria-hidden="true" />
              <p>El titular no ha compartido información pública.</p>
              <p className="mt-2 text-xs">Si es una emergencia, llama al {EMERGENCY_NUMBER}.</p>
            </motion.div>
          )}
        </div>

        {/* ───────── COLUMNA 2 · 3) Nota · 4) Datos médicos · 5) Llamar al 123 ───────── */}
        <div className="space-y-3 sm:space-y-4">
          {profile.emergency_note && (
            <motion.div
              variants={item}
              role="note"
              className="flex items-start gap-3 rounded-2xl border border-amber-300/70 bg-amber-50 p-3.5 sm:p-4"
            >
              <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <Bell className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="mb-0.5 text-xs font-bold uppercase tracking-wider text-amber-800">Nota importante</p>
                <p className="break-words text-base leading-snug text-neutral-900">{profile.emergency_note}</p>
              </div>
            </motion.div>
          )}

          {hasVitals && (
            <SectionCard icon={Stethoscope} title="Datos médicos">
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                {medical.allergies && (
                  <div className="sm:col-span-2 lg:col-span-1">
                    <StatItem icon={AlertTriangle} label="Alergias" value={medical.allergies} tone="amber" alert />
                  </div>
                )}
                {medical.medical_conditions && (
                  <StatItem icon={Stethoscope} label="Condiciones médicas" value={medical.medical_conditions} tone="sky" />
                )}
                {medical.medications && (
                  <StatItem icon={Pill} label="Medicamentos" value={medical.medications} tone="emerald" />
                )}
                {medical.medical_devices && (
                  <StatItem icon={Settings} label="Dispositivos médicos" value={medical.medical_devices} tone="gray" />
                )}
                {isPregnant && <StatItem icon={Baby} label="Embarazo" value="Sí" tone="pink" />}
              </div>
            </SectionCard>
          )}

          {/* 5) LLAMAR AL 123 */}
          <motion.div variants={item} ref={quickRef}>
            <QuickActionButton
              href={`tel:${EMERGENCY_NUMBER}`}
              icon={PhoneCall}
              label={`Llamar al ${EMERGENCY_NUMBER}`}
              sublabel="Línea de emergencias"
              value={EMERGENCY_NUMBER}
              tone="rose"
            />
          </motion.div>
        </div>

        {/* ───────── COLUMNA 3 · Información complementaria ───────── */}
        {hasExtra && (
          <div className="space-y-3 sm:space-y-4">
            {profile.additional_info && (
              <SectionCard icon={FileText} title="Información adicional">
                <p className="break-words rounded-xl border border-border bg-brand-50/50 p-3.5 text-sm leading-relaxed text-neutral-900">
                  {profile.additional_info}
                </p>
              </SectionCard>
            )}

            {hasOther && (
              <SectionCard icon={IdCard} title="Otros datos">
                <div className="grid gap-2 sm:grid-cols-2">
                  {profile.date_of_birth && (
                    <StatItem compact icon={Calendar} label="Fecha de nacimiento" value={dob.text} />
                  )}
                  {profile.document_number && (
                    <StatItem compact icon={IdCard} label="Documento" value={profile.document_number} />
                  )}
                  {profile.insurance_company && (
                    <StatItem compact icon={Shield} label="Seguro médico" value={profile.insurance_company} tone="blue" />
                  )}
                  {profile.insurance_policy_number && (
                    <StatItem compact icon={IdCard} label="Póliza de seguro" value={profile.insurance_policy_number} tone="blue" />
                  )}
                  {profile.primary_doctor_name && (
                    <StatItem compact icon={User} label="Médico tratante" value={profile.primary_doctor_name} tone="emerald" />
                  )}
                  {profile.primary_doctor_phone && (
                    <StatItem compact icon={Phone} label="Teléfono del médico" value={profile.primary_doctor_phone} tone="emerald" />
                  )}
                  {hasHeight && (
                    <StatItem compact icon={Ruler} label="Estatura" value={`${medical.height_cm} cm`} tone="blue" />
                  )}
                  {hasWeight && (
                    <StatItem compact icon={Scale} label="Peso" value={`${medical.weight_kg} kg`} tone="indigo" />
                  )}
                </div>
              </SectionCard>
            )}
          </div>
        )}
      </motion.div>

      {/* Barra fija en móvil: aparece cuando las acciones rápidas ya no se ven */}
      <AnimatePresence>
        {showBar && (
          <motion.div
            role="region"
            aria-label="Acciones de emergencia"
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-neutral-950/90 px-3 pt-3 backdrop-blur-xl sm:hidden"
            style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
          >
            <div className="mx-auto flex max-w-3xl gap-2">
              <QuickActionButton
                variant="bar"
                href={`tel:${EMERGENCY_NUMBER}`}
                icon={PhoneCall}
                label={`Llamar al ${EMERGENCY_NUMBER}`}
                tone="rose"
              />
              {primaryPhone && (
                <QuickActionButton
                  variant="bar"
                  href={`tel:${cleanPhone(primaryPhone)}`}
                  icon={Phone}
                  label="Contacto"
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