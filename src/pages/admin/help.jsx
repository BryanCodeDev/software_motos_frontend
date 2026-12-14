import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Compass,
  UserRound,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Settings,
  ScanLine,
  Search,
  SearchX,
  X,
  ChevronDown,
  Mail,
  ArrowRight,
  Smartphone,
  Link2,
  HeartPulse,
  Phone,
  LayoutGrid,
} from 'lucide-react';
import { PageTitle } from '../../components/DashPage';
import { useAuth } from '../../contexts/useAuth';
import { routes } from '../../utils/routes';

/* ------------------------------------------------------------------ */
/* Contenido de la ayuda (editar aquí)                                 */
/* Respuestas cortas y en lenguaje cotidiano. Sin términos técnicos.   */
/* ------------------------------------------------------------------ */

const CATEGORIES = [
  { id: 'inicio', label: 'Primeros pasos', icon: Compass },
  { id: 'perfiles', label: 'Perfiles', icon: UserRound },
  { id: 'qr', label: 'QR y stickers', icon: QrCode },
  { id: 'privacidad', label: 'Privacidad', icon: ShieldCheck },
  { id: 'compras', label: 'Compras y pedidos', icon: ShoppingBag },
];

const ADMIN_CATEGORY = { id: 'admin', label: 'Administración', icon: Settings };

/* Cada pregunta: q (pregunta), a (respuesta corta) y, opcional, steps (pasos numerados). */
const ARTICLES = [
  /* ───── Primeros pasos ───── */
  {
    cat: 'inicio',
    q: '¿Qué es Tu QR te Cuida?',
    a: 'Es una forma de identificar a personas y mascotas con un sticker QR. Quien lo escanee con su celular puede ver los contactos de emergencia y la información que tú decidiste compartir.',
  },
  {
    cat: 'inicio',
    q: '¿Cómo funciona?',
    steps: [
      'Crea tu cuenta y tu perfil.',
      'Agrega tus contactos y elige qué información se muestra.',
      'Pide tus stickers con el diseño que prefieras.',
      'Pega el sticker. Quien lo escanee verá solo lo que autorizaste.',
    ],
  },
  {
    cat: 'inicio',
    q: '¿Cómo empiezo?',
    steps: [
      'Crea tu cuenta con tu correo y una contraseña.',
      'Entra a tu panel y completa tu perfil.',
      'Elige tu plan y el diseño de tus stickers.',
      'Paga y sigue el estado de tu pedido desde "Mis pedidos".',
    ],
  },
  {
    cat: 'inicio',
    q: '¿Tengo que completar todo mi perfil?',
    a: 'No. Solo agrega lo que quieras compartir. La información médica, la foto y los contactos adicionales son opcionales.',
  },

  /* ───── Perfiles ───── */
  {
    cat: 'perfiles',
    q: '¿Qué tipos de perfil puedo tener?',
    a: 'Puedes crear perfiles para personas y para mascotas. Con los planes familiares puedes tener varios perfiles, cada uno con su propio QR.',
  },
  {
    cat: 'perfiles',
    q: '¿Cómo registro a una mascota?',
    a: 'Elige un plan para mascota y completa su perfil desde tu panel, con los datos de contacto de quien debe ser avisado.',
  },
  {
    cat: 'perfiles',
    q: '¿Cómo cambio la información de un perfil?',
    a: 'Entra a tu panel, abre el perfil y edita lo que necesites. Puedes hacerlo cuando quieras, incluso después de recibir tus stickers.',
  },
  {
    cat: 'perfiles',
    q: '¿Mis stickers siguen funcionando si cambio mis datos?',
    a: 'Sí. Tu QR no cambia: al escanearlo se muestra la información actualizada.',
  },
  {
    cat: 'perfiles',
    q: '¿Cómo agrego contactos de emergencia?',
    a: 'Desde tu perfil agrega a las personas que deben ser avisadas. Puedes ordenarlas por prioridad: se muestra primero a quien debe llamarse antes.',
  },

  /* ───── QR y stickers ───── */
  {
    cat: 'qr',
    q: '¿Cómo funciona mi código QR?',
    a: 'Tu QR solo guarda un código aleatorio, no tus datos. Al escanearlo se abre una página con tu perfil, que muestra únicamente los campos que marcaste como públicos.',
  },
  {
    cat: 'qr',
    q: '¿Dónde pego mi sticker?',
    a: 'En un lugar visible y que no se moje ni se dañe fácilmente: el casco, la moto, la bicicleta, la mochila, el collar de tu mascota, entre otros.',
  },
  {
    cat: 'qr',
    q: '¿El QR cambia si edito mi información?',
    a: 'No. Tu QR es permanente. Puedes editar tu perfil o pedir un diseño nuevo sin cambiar el código.',
  },
  {
    cat: 'qr',
    q: '¿Las copias de un perfil usan el mismo QR?',
    a: 'Sí. Todos los stickers de un mismo perfil llevan el mismo QR y abren el mismo perfil.',
  },
  {
    cat: 'qr',
    q: '¿Puedo pedir más stickers?',
    a: 'Sí. Desde "Mis pedidos" puedes comprar stickers adicionales. Seguirán usando tu mismo QR.',
  },
  {
    cat: 'qr',
    q: '¿Qué hago si pierdo un sticker?',
    a: 'Desactívalo desde tu cuenta para que deje de mostrar tu información y pide uno nuevo. Tu perfil se mantiene.',
  },

  /* ───── Privacidad ───── */
  {
    cat: 'privacidad',
    q: '¿Qué información ve quien escanea mi QR?',
    a: 'Solo los campos que tú marcaste como públicos. No necesita crear cuenta ni instalar nada. Lo que dejes privado nunca se muestra.',
  },
  {
    cat: 'privacidad',
    q: '¿Quién decide qué se muestra?',
    a: 'Tú. Cada dato se configura como público o privado, uno por uno, desde tu centro de privacidad. Puedes cambiarlo cuando quieras.',
  },
  {
    cat: 'privacidad',
    q: '¿Puedo ocultar o eliminar información?',
    a: 'Sí. Puedes ocultar cualquier dato, editarlo o solicitar la eliminación de tus datos desde los controles de privacidad.',
  },
  {
    cat: 'privacidad',
    q: '¿Cómo se protege mi información?',
    a: 'Tu QR no contiene datos personales, solo un código aleatorio. Los datos privados no viajan en el QR ni en el enlace público, y cada escaneo queda registrado.',
    link: { to: routes.privacy, label: 'Leer más sobre privacidad' },
  },

  /* ───── Compras y pedidos ───── */
  {
    cat: 'compras',
    q: '¿Cómo compro mis stickers?',
    steps: [
      'Entra a "Productos" y elige tu plan.',
      'Selecciona el diseño de tus stickers.',
      'Confirma tu dirección de envío.',
      'Realiza el pago.',
    ],
  },
  {
    cat: 'compras',
    q: '¿Cómo se paga?',
    a: 'El pago se hace en línea, una sola vez y sin suscripción. Te llevamos a la pasarela de pago y, al aprobarse, tu QR se activa.',
  },
  {
    cat: 'compras',
    q: '¿Cómo veo el estado de mi pedido?',
    a: 'En "Mis pedidos" puedes ver cada paso: pagado, preparando, enviado y entregado. Cuando tu pedido sale, también verás la guía de envío.',
  },
  {
    cat: 'compras',
    q: '¿Tengo un problema con mi compra?',
    a: 'Escríbenos desde la página de contacto con tu número de pedido y te ayudamos.',
    link: { to: routes.contact, label: 'Ir a contacto' },
  },
];

/* Solo se muestra a cuentas de administrador. */
const ADMIN_ARTICLES = [
  {
    cat: 'admin',
    q: '¿Cómo actualizo un pedido?',
    a: 'Desde el panel administrativo, abre el pedido y cambia su estado: pagado, preparando, enviado y entregado. Al enviarlo, registra la transportadora, el número de guía y el enlace de seguimiento. También puedes cancelar o reembolsar.',
  },
  {
    cat: 'admin',
    q: '¿Qué significan los estados de un QR?',
    a: 'Pendiente de activación (aún sin pago), activo, desactivado y desvinculado. Solo un administrador puede cambiarlos.',
  },
  {
    cat: 'admin',
    q: '¿Cómo asigno un diseño a varios QR?',
    a: 'En la administración de QR, selecciona uno a uno o toda la página, elige el diseño y aplícalo. Se asigna a todos los seleccionados en una sola operación.',
  },
  {
    cat: 'admin',
    q: '¿Cómo exporto QR para imprimir?',
    a: 'Selecciona los QR y exporta en CSV, ZIP o PDF. Con "Diseño + PDF" asignas el diseño y generas un solo PDF listo para imprimir.',
  },
  {
    cat: 'admin',
    q: '¿Puedo eliminar un QR?',
    a: 'Solo si no está vinculado a un usuario. Los QR vinculados se pueden desvincular, pero no eliminar.',
  },
  {
    cat: 'admin',
    q: '¿Qué hago si un pago no se confirma solo?',
    a: 'Si el pedido queda pendiente de pago y el pago manual está habilitado, puedes confirmarlo desde el panel de pedidos.',
  },
];

/* "¿Encontraste un sticker?": guía para quien escanea. Siempre visible. */
const SCAN_STEPS = [
  { icon: Smartphone, t: 'Abre la cámara', d: 'De tu celular.' },
  { icon: ScanLine, t: 'Apunta al QR', d: 'Del sticker.' },
  { icon: Link2, t: 'Abre el enlace', d: 'Que aparece en pantalla.' },
  { icon: HeartPulse, t: 'Consulta el perfil', d: 'Solo verás lo que el dueño compartió.' },
  { icon: Phone, t: 'Llama a su contacto', d: 'Si hace falta, desde el mismo perfil.' },
];

/* ------------------------------------------------------------------ */
/* Piezas de interfaz                                                  */
/* ------------------------------------------------------------------ */

const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const panel = 'rounded-2xl border border-border bg-white shadow-sm';

const Article = ({ item, open, onToggle, id }) => (
  <li className={`${panel} overflow-hidden transition-colors ${open ? 'border-brand-500/40' : ''}`}>
    <h3>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        id={`${id}-btn`}
        className="focus-ring flex min-h-[56px] w-full items-center gap-3 px-4 py-3.5 text-left sm:px-5"
      >
        <span className="flex-1 text-sm font-semibold text-neutral-900 sm:text-base">{item.q}</span>
        <ChevronDown
          className={`h-5 w-5 flex-none text-text-secondary transition-transform duration-300 ${open ? 'rotate-180 text-brand-500' : ''}`}
          aria-hidden="true"
        />
      </button>
    </h3>
    <div
      id={`${id}-panel`}
      role="region"
      aria-labelledby={`${id}-btn`}
      className={`grid transition-all duration-300 ease-out motion-reduce:transition-none ${open ? 'visible grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0'}`}
    >
      <div className="overflow-hidden">
        <div className="px-4 pb-4 text-sm leading-relaxed text-text-secondary sm:px-5 sm:pb-5">
          {item.a && <p>{item.a}</p>}
          {item.steps && (
            <ol className="space-y-2.5">
              {item.steps.map((step, i) => (
                <li key={step} className="flex items-start gap-3">
                  <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
          )}
          {item.link && (
            <Link to={item.link.to} className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-brand-500 hover:text-brand-600">
              {item.link.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </div>
  </li>
);

/* ------------------------------------------------------------------ */
/* Página                                                              */
/* ------------------------------------------------------------------ */

const Help = () => {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const categories = useMemo(() => [{ id: 'all', label: 'Todo', icon: LayoutGrid }, ...CATEGORIES, ...(isAdmin ? [ADMIN_CATEGORY] : [])], [isAdmin]);
  const articles = useMemo(() => (isAdmin ? [...ARTICLES, ...ADMIN_ARTICLES] : ARTICLES), [isAdmin]);

  const [cat, setCat] = useState('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);

  const q = norm(query.trim());
  const filtered = useMemo(
    () =>
      articles.filter((item) => {
        if (!q && cat !== 'all' && item.cat !== cat) return false;
        if (!q) return true;
        return norm(`${item.q} ${item.a || ''} ${(item.steps || []).join(' ')}`).includes(q);
      }),
    [articles, cat, q]
  );

  const labelOf = (id) => categories.find((c) => c.id === id)?.label;
  const showGroups = !q && cat === 'all';

  const renderList = (list) => (
    <ul className="space-y-2.5">
      {list.map((item) => {
        const id = `help-${articles.indexOf(item)}`;
        return <Article key={id} id={id} item={item} open={openId === id} onToggle={() => setOpenId(openId === id ? null : id)} />;
      })}
    </ul>
  );

  return (
    <div className="space-y-6">
      <PageTitle title="Ayuda" description="Respuestas cortas para usar tu QR, tus perfiles y tus pedidos." />

      {/* ¿Encontraste un sticker? */}
      <section aria-labelledby="scan-help" className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-500 p-5 text-white shadow-glow sm:p-7">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-30" aria-hidden="true" />
        <div className="relative">
          <h2 id="scan-help" className="flex items-center gap-2.5 text-lg font-bold sm:text-xl">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </span>
            ¿Encontraste un sticker?
          </h2>
          <p className="mt-1.5 text-sm text-white/80">Así puedes ver la información que su dueño decidió compartir.</p>
          <ol className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {SCAN_STEPS.map(({ icon: Icon, t, d }, i) => (
              <li key={t} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/10 p-3 backdrop-blur-sm lg:flex-col lg:items-start lg:gap-2">
                <span className="relative flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-white text-brand-500">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand-500 text-[11px] font-bold text-white ring-2 ring-white" aria-hidden="true">
                    {i + 1}
                  </span>
                </span>
                <span>
                  <span className="block text-sm font-semibold">{t}</span>
                  <span className="block text-xs leading-snug text-white/75">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs leading-relaxed text-white/70">
            El QR no llama solo ni garantiza atención inmediata. Si hay una emergencia, llama primero a la línea oficial (en Colombia, 123).
          </p>
        </div>
      </section>

      {/* Buscador */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Busca una palabra: QR, pedido, privacidad…"
          aria-label="Buscar en la ayuda"
          className="input !py-3.5 !pl-12 !pr-12 !text-base"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Borrar búsqueda"
            className="focus-ring absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-text-secondary transition-colors hover:bg-brand-50 hover:text-brand-500"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Categorías: chips en móvil, columna fija en escritorio */}
      <div className="grid gap-6 lg:grid-cols-[220px_1fr] lg:gap-8">
        <nav aria-label="Temas de ayuda" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="custom-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0">
            {categories.map(({ id, label, icon: Icon }) => {
              const active = !q && cat === id;
              return (
                <li key={id} className="flex-none">
                  <button
                    type="button"
                    onClick={() => {
                      setCat(id);
                      setQuery('');
                      setOpenId(null);
                    }}
                    aria-pressed={active}
                    className={`focus-ring flex min-h-[44px] w-full items-center gap-2.5 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors lg:rounded-xl lg:px-3 ${
                      active
                        ? 'border-brand-500 bg-brand-500 text-white shadow-soft'
                        : 'border-border bg-white text-text-secondary hover:border-brand-500/40 hover:text-neutral-900'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-white' : 'text-brand-500'}`} aria-hidden="true" />
                    {label}
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="min-w-0">
          <p className="mb-3 text-xs font-medium text-text-secondary" aria-live="polite">
            {q ? `${filtered.length} resultado${filtered.length === 1 ? '' : 's'}` : `${filtered.length} ${filtered.length === 1 ? 'pregunta' : 'preguntas'}`}
          </p>

          {filtered.length === 0 && (
            <div className={`${panel} p-8 text-center`}>
              <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-500/10 text-brand-500">
                <SearchX className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mb-1 font-semibold text-neutral-900">No encontramos esa palabra</p>
              <p className="mb-5 text-sm text-text-secondary">Prueba con otra o escríbenos tu duda.</p>
              <Link to={routes.contact} className="btn-primary min-h-[48px] px-5 text-sm">
                Contáctanos <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}

          {filtered.length > 0 && showGroups && (
            <div className="space-y-8">
              {categories
                .filter((c) => c.id !== 'all')
                .map((c) => {
                  const list = filtered.filter((a) => a.cat === c.id);
                  if (list.length === 0) return null;
                  const Icon = c.icon;
                  return (
                    <section key={c.id} aria-labelledby={`cat-${c.id}`}>
                      <h2 id={`cat-${c.id}`} className="mb-3 flex items-center gap-2.5 text-base font-bold text-neutral-900 sm:text-lg">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500/10 text-brand-500">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        {c.label}
                      </h2>
                      {renderList(list)}
                    </section>
                  );
                })}
            </div>
          )}

          {filtered.length > 0 && !showGroups && (
            <div>
              {q && <p className="mb-3 text-sm text-text-secondary">Resultados en todos los temas.</p>}
              {renderList(filtered)}
              {q && filtered.length > 0 && (
                <p className="mt-3 text-xs text-text-secondary">
                  Temas: {[...new Set(filtered.map((f) => labelOf(f.cat)))].filter(Boolean).join(', ')}.
                </p>
              )}
            </div>
          )}

          {/* ¿Sigues con dudas? */}
          <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-500 p-5 text-white shadow-glow sm:flex-row sm:items-center sm:p-6">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-white/15">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="font-bold">¿Sigues con dudas?</p>
                <p className="text-sm text-white/80">Escríbenos y te respondemos.</p>
              </div>
            </div>
            <Link to={routes.contact} className="btn min-h-[48px] w-full bg-white px-5 text-sm text-brand-500 hover:bg-brand-50 sm:w-auto">
              Contactar <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Help;