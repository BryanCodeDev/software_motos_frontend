import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { routes } from '../../utils/routes';
import { Button, Input, Label } from '../../components/ui';
import { GoogleLoginButton } from '../../components/GoogleLoginButton';
import { CheckField } from '../../components/DashPage';
import PasswordStrength from '../../components/PasswordStrength';
import {
  UserPlus, User, Mail, Lock, Loader2, ClipboardList, ShieldCheck, ArrowRight, ArrowLeft, Check,
} from 'lucide-react';
import { useAuth } from '../../contexts/useAuth';
import { useToast } from '../../components/useToast';
import { showApiError } from '../../utils/errors';
import Seo from '../../components/Seo';
import AuthShell from '../../components/AuthShell';

const ASIDE = {
  badge: 'Cuenta gratis',
  line1: 'Crea tu cuenta y',
  accent: 'ten tu información lista.',
  text: 'Configura tu perfil una vez y compártelo con un QR.',
  items: [
    { icon: UserPlus, title: 'Crea tu cuenta', desc: 'Solo necesitas tu correo' },
    { icon: ClipboardList, title: 'Completa tu perfil', desc: 'Contactos y datos, si quieres' },
    { icon: ShieldCheck, title: 'Pide tus stickers', desc: 'El QR definitivo se asigna al comprar' },
  ],
};

const CONSENTS = [
  {
    key: 'terms',
    label: 'Acepto los Términos y Condiciones de Uso',
    hint: 'Reglas de uso, compras, pagos y responsabilidad.',
    required: true,
    link: routes.terms,
    linkText: 'Leer Términos y Condiciones',
  },
  {
    key: 'privacy',
    label: 'Conozco la Política de Privacidad y Tratamiento de Datos',
    hint: 'Cómo se recopilan, usan y protegen tus datos.',
    required: true,
    link: routes.privacyPolicy,
    linkText: 'Leer Política de Privacidad',
  },
  {
    key: 'data_processing',
    label: 'Autorizo el tratamiento de mis datos personales',
    hint: 'Los necesarios para operar el servicio: cuenta, perfil, contactos y pagos.',
    required: true,
  },
];

const STEPS = ['Tu cuenta', 'Autorizaciones'];

const rise = 'opacity-0 animate-slide-up';
const delay = (ms) => ({ animationDelay: `${ms}ms` });
const fieldIcon =
  'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500';
const inputCls = 'h-11 pl-10 text-base sm:text-sm';

export const Register = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { register } = useAuth();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [consents, setConsents] = useState(() => Object.fromEntries(CONSENTS.map((c) => [c.key, false])));
  const topRef = useRef(null);
  const firstRender = useRef(true);

  const allRequiredConsents = CONSENTS.filter((c) => c.required).every((c) => consents[c.key] === true);

  const toggleConsent = (key) => setConsents((prev) => ({ ...prev, [key]: !prev[key] }));
  const setField = (key) => (e) => setForm((prev) => ({ ...prev, [key]: e.target.value }));

  // Al cambiar de paso, lleva la vista y el foco al inicio del formulario (clave en móvil).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    topRef.current?.focus({ preventScroll: true });
  }, [step]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (step === 1) {
      setStep(2);
      return;
    }
    if (!allRequiredConsents) {
      toast.error('Debes aceptar las autorizaciones obligatorias para continuar.');
      return;
    }
    setLoading(true);
    try {
      await register({
        ...form,
        role: 'user',
        profile_type: 'person',
        consents,
        display_name: form.name,
      });
      toast.success('¡Cuenta creada! Ahora completa tu perfil');
      navigate(routes.dashboard);
    } catch (error) {
      try {
        showApiError(error);
      } catch (err) {
        toast.error(err.message || 'No pudimos crear tu cuenta. Intenta de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell aside={ASIDE} bgImage="/herosection-login.webp" showFooter={false}>
      <Seo title="Crear cuenta" noindex />

      <div ref={topRef} tabIndex={-1} className={`mb-5 scroll-mt-4 outline-none ${rise}`}>
        <Link
          to={routes.login}
          className="inline-flex items-center gap-2 text-sm font-medium text-brand-500 hover:underline"
          aria-label="Volver al inicio de sesión"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Volver al inicio de sesión
        </Link>
        <h1 className="mt-3 text-3xl font-extrabold leading-tight text-neutral-900">Crea tu cuenta gratis</h1>
        <p className="mt-2 text-sm text-text-secondary">Solo necesitas tu correo.</p>
      </div>

      {/* Progreso */}
      <div className={`mb-6 ${rise}`} style={delay(80)}>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-border"
          role="progressbar"
          aria-label="Progreso del registro"
          aria-valuemin={1}
          aria-valuemax={2}
          aria-valuenow={step}
          aria-valuetext={`Paso ${step} de 2: ${STEPS[step - 1]}`}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-400 transition-all duration-500 ease-out"
            style={{ width: step === 1 ? '50%' : '100%' }}
          />
        </div>
        <ol className="mt-2.5 flex justify-between text-xs font-semibold">
          {STEPS.map((label, i) => {
            const n = i + 1;
            const done = step > n;
            const active = step === n;
            return (
              <li
                key={label}
                aria-current={active ? 'step' : undefined}
                className={`flex items-center gap-2 transition-colors ${
                  active || done ? 'text-brand-500' : 'text-text-secondary'
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] transition-colors ${
                    active || done ? 'bg-brand-500 text-white' : 'bg-border text-text-secondary'
                  }`}
                >
                  {done ? <Check size={12} aria-hidden="true" /> : n}
                </span>
                {label}
              </li>
            );
          })}
        </ol>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {step === 1 && (
          <div key="step-1" className="space-y-5">
            <div className={rise} style={delay(0)}>
              <Label htmlFor="name">Nombre completo</Label>
              <div className="group relative">
                <User size={18} className={fieldIcon} aria-hidden="true" />
                <Input
                  id="name"
                  autoComplete="name"
                  required
                  value={form.name}
                  onChange={setField('name')}
                  placeholder="Tu nombre"
                  className={inputCls}
                />
              </div>
            </div>

            <div className={rise} style={delay(70)}>
              <Label htmlFor="email">Correo electrónico</Label>
              <div className="group relative">
                <Mail size={18} className={fieldIcon} aria-hidden="true" />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  value={form.email}
                  onChange={setField('email')}
                  placeholder="tucorreo@ejemplo.com"
                  className={inputCls}
                />
              </div>
            </div>

            <div className={rise} style={delay(140)}>
              <Label htmlFor="password">Contraseña</Label>
              <div className="group relative">
                <Lock size={18} className={fieldIcon} aria-hidden="true" />
                {/* Input ya incluye el botón de mostrar/ocultar para type="password" */}
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={setField('password')}
                  placeholder="Mínimo 8 caracteres"
                  className={inputCls}
                />
              </div>
              <PasswordStrength password={form.password} />
            </div>

            <div className={rise} style={delay(210)}>
              <Button type="submit" variant="primary" className="group h-12 w-full text-base">
                Continuar
                <ArrowRight size={18} className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div key="step-2" className="space-y-5">
            <div className={`space-y-4 rounded-2xl border border-border bg-white p-4 shadow-soft ${rise}`}>
              {CONSENTS.map((c, i) => (
                <div key={c.key} className={`space-y-1 ${rise}`} style={delay(60 + i * 60)}>
                  <CheckField
                    id={`consent-${c.key}`}
                    checked={consents[c.key] === true}
                    onChange={() => toggleConsent(c.key)}
                    label={c.label}
                    hint={c.hint}
                    required={c.required}
                  />
                  {c.link && (
                    <p className="ml-8 text-xs">
                      <Link
                        to={c.link}
                        className="inline-flex min-h-[32px] items-center font-medium text-brand-500 hover:underline"
                      >
                        {c.linkText}
                      </Link>
                    </p>
                  )}
                </div>
              ))}
              <p className="border-t border-border pt-3 text-xs text-text-secondary">
                Ninguna casilla viene marcada de antemano.
              </p>
            </div>

            <div className={`grid grid-cols-[auto_1fr] gap-3 ${rise}`} style={delay(260)}>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep(1)}
                disabled={loading}
                className="h-12 w-12 px-0 text-neutral-900"
                aria-label="Volver al paso anterior"
              >
                <ArrowLeft size={18} aria-hidden="true" />
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={loading || !allRequiredConsents}
                className="h-12 text-base"
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Creando...
                  </>
                ) : (
                  'Crear mi perfil'
                )}
              </Button>
            </div>

            <p className="flex items-center justify-center gap-2 text-center text-xs text-text-secondary">
              <ShieldCheck size={14} className="flex-shrink-0 text-brand-500" aria-hidden="true" />
              <span>
                Tú decides qué datos se muestran.{' '}
                <Link to={routes.privacy} className="font-medium text-brand-500 hover:underline">
                  Cómo los protegemos
                </Link>
              </span>
            </p>
          </div>
        )}
      </form>

      <p className="mt-6 border-t border-border pt-5 text-center text-sm text-text-secondary">
        ¿Ya tienes cuenta?{' '}
        <Link to={routes.login} className="font-semibold text-brand-500 hover:underline">
          Iniciar sesión
        </Link>
      </p>

      <div className={`mt-6 ${rise}`} style={delay(420)}>
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border"></span>
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-2 text-text-secondary">o regístrate con Google</span>
          </div>
        </div>
        <div className="mt-3 flex justify-center">
          <GoogleLoginButton onSuccess={() => navigate(routes.dashboard)} />
        </div>
      </div>
    </AuthShell>
  );
};

export default Register;