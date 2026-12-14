import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { routes } from '../../utils/routes';
import {
  Lock, ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck, ShieldAlert, Loader2, KeyRound, Check, X, Link2Off,
} from 'lucide-react';
import { Button, Input, Label } from '../../components/ui';
import PasswordStrength from '../../components/PasswordStrength';
import { useToast } from '../../components/useToast';
import api from '../../api/client';
import { showApiError } from '../../utils/errors';
import Seo from '../../components/Seo';
import AuthShell from '../../components/AuthShell';

const ASIDE = {
  badge: 'Último paso',
  line1: 'Crea una contraseña',
  accent: 'nueva y segura.',
  text: 'Elige una que no uses en otros sitios.',
  items: [
    { icon: Lock, title: 'Mínimo 8 caracteres', desc: 'Mezcla letras, números y símbolos' },
    { icon: ShieldAlert, title: 'No la repitas', desc: 'Distinta a la de tus otras cuentas' },
    { icon: ShieldCheck, title: 'Enlace de un solo uso', desc: 'Deja de funcionar al cambiarla' },
  ],
};

// motion-reduce: sin animación el contenido debe verse igual (opacity-0 lo dejaría invisible).
const rise = 'opacity-0 animate-slide-up motion-reduce:animate-none motion-reduce:opacity-100';
const floaty = 'animate-float motion-reduce:animate-none';
const pulse = 'animate-pulse-ring motion-reduce:animate-none';
const REDIRECT_SECONDS = 5;

/**
 * ¿El error significa «enlace vencido/usado»? 401 y 410 sí. Un 400 también puede ser
 * «contraseña muy débil»: ahí NO se debe mostrar «este enlace ya no sirve», porque el
 * usuario perdería su formulario aunque el enlace siga vigente.
 */
const isTokenError = (error) => {
  const status = error?.response?.status;
  if (status === 401 || status === 410) return true;
  if (status !== 400) return false;
  const data = error?.response?.data || {};
  const text = `${data.code || ''} ${data.message || ''} ${data.error || ''}`;
  if (/contrase|password/i.test(text) && !/token/i.test(text)) return false;
  return /token|enlace|link|expir|venc|usad|used|inv[aá]lid/i.test(text);
};
const delay = (ms) => ({ animationDelay: `${ms}ms` });
const fieldIcon =
  'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500';
const inputCls = 'h-11 pl-10 text-base sm:text-sm';

export const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const toast = useToast();
  const navigate = useNavigate();
  const submitting = useRef(false);
  const [seconds, setSeconds] = useState(REDIRECT_SECONDS);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [expired, setExpired] = useState(false);
  const [form, setForm] = useState({ password: '', confirm: '' });

  const matches = form.confirm.length > 0 && form.password === form.confirm;
  const mismatch = form.confirm.length > 0 && form.password !== form.confirm;

  // Tras guardar, cuenta regresiva y envío automático al login (el enlace es de un solo uso).
  useEffect(() => {
    if (!done) return undefined;
    if (seconds <= 0) {
      navigate(routes.login, { replace: true });
      return undefined;
    }
    const t = setTimeout(() => setSeconds((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [done, seconds, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting.current) return; // evita doble envío (doble clic / Enter repetido)
    if (form.password.length < 8) {
      toast.error('La contraseña debe tener al menos 8 caracteres');
      return;
    }
    if (form.password !== form.confirm) {
      toast.error('Las contraseñas no coinciden');
      return;
    }
    submitting.current = true;
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, password: form.password });
      setDone(true);
      toast.success('Contraseña actualizada');
    } catch (error) {
      // Token vencido o usado: aviso fijo con salida clara. Otros errores (p. ej. contraseña débil) se muestran como toast.
      if (isTokenError(error)) setExpired(true);
      try {
        showApiError(error);
      } catch (err) {
        toast.error(err.message || 'El enlace venció o ya se usó. Pide uno nuevo.');
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  // Enlace inválido o vencido: mensaje fijo (no un toast que desaparece).
  if (!token || expired) {
    return (
      <AuthShell aside={ASIDE}>
        <Seo title="Enlace no válido" noindex />
        <div className="text-center" role="alert">
          <div className={`relative mx-auto mb-6 h-16 w-16 ${rise}`}>
            <span className={`relative flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-700 ring-8 ring-amber-50 ${floaty}`}>
              <Link2Off size={28} aria-hidden="true" />
            </span>
          </div>
          <h1 className={`text-3xl font-extrabold text-neutral-900 ${rise}`} style={delay(100)}>
            Este enlace ya no sirve
          </h1>
          <p className={`mt-3 text-sm leading-relaxed text-text-secondary ${rise}`} style={delay(180)}>
            Pudo vencer o ya fue usado. Pide uno nuevo y te lo enviamos por correo.
          </p>
          <div className={`mt-8 grid gap-3 ${rise}`} style={delay(260)}>
            <Link to={routes.forgotPassword} className="btn-primary h-12 w-full">
              Solicitar un enlace nuevo
            </Link>
            <Link to={routes.login} className="btn-ghost h-11 w-full">
              Volver a iniciar sesión
            </Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell aside={ASIDE}>
        <Seo title="Contraseña actualizada" noindex />
        <div className="text-center" role="status" aria-live="polite">
          <div className={`relative mx-auto mb-6 h-16 w-16 ${rise}`}>
            <span className={`absolute inset-0 rounded-full bg-green-500/30 ${pulse}`} />
            <span className={`relative flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-green-600 ring-8 ring-green-50 ${floaty}`}>
              <CheckCircle2 size={28} aria-hidden="true" />
            </span>
          </div>
          <h1 className={`text-3xl font-extrabold text-neutral-900 ${rise}`} style={delay(100)}>
            ¡Contraseña actualizada!
          </h1>
          <p className={`mt-3 text-sm text-text-secondary ${rise}`} style={delay(180)}>
            Ya puedes iniciar sesión con tu nueva contraseña.
          </p>
          <p className={`mt-2 text-xs text-text-secondary ${rise}`} style={delay(220)}>
            Te llevamos al inicio de sesión en {Math.max(seconds, 0)} s…
          </p>
          <Link to={routes.login} className={`btn-primary mt-8 h-12 w-full ${rise}`} style={delay(260)}>
            Iniciar sesión
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell aside={ASIDE}>
      <Seo title="Restablecer contraseña" noindex />

      <Link
        to={routes.login}
        className={`group inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-text-secondary transition-colors hover:text-brand-500 ${rise}`}
      >
        <ArrowLeft size={16} className="transition-transform duration-200 group-hover:-translate-x-1" aria-hidden="true" />
        Volver
      </Link>

      <div className={`mb-8 mt-2 text-center ${rise}`} style={delay(80)}>
        <div className="relative mx-auto mb-5 h-14 w-14">
          <span className={`absolute inset-0 rounded-2xl bg-brand-500/40 ${pulse}`} />
          <span className={`relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-glow ${floaty}`}>
            <KeyRound size={24} aria-hidden="true" />
          </span>
        </div>
        <h1 className="text-3xl font-extrabold text-neutral-900">Nueva contraseña</h1>
        <p className="mt-2 text-sm text-text-secondary">Escríbela dos veces para confirmarla.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className={rise} style={delay(160)}>
          <Label htmlFor="password">Contraseña nueva</Label>
          <div className="group relative">
            <Lock size={18} className={fieldIcon} aria-hidden="true" />
            {/* Input ya incluye el botón de mostrar/ocultar para type="password" */}
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              autoFocus
              required
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Mínimo 8 caracteres"
              className={inputCls}
            />
          </div>
          <PasswordStrength password={form.password} />
        </div>

        <div className={rise} style={delay(220)}>
          <Label htmlFor="confirm">Repite la contraseña</Label>
          <div className="group relative">
            <Lock size={18} className={fieldIcon} aria-hidden="true" />
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              required
              value={form.confirm}
              onChange={(e) => setForm({ ...form, confirm: e.target.value })}
              placeholder="Escríbela de nuevo"
              className={inputCls}
              error={mismatch}
              aria-describedby="confirm-status"
            />
          </div>
          <div id="confirm-status" aria-live="polite">
            {matches && (
              <p className="mt-1.5 flex animate-fade-in items-center gap-1.5 text-xs font-medium text-green-700">
                <Check size={14} aria-hidden="true" /> Las contraseñas coinciden
              </p>
            )}
            {mismatch && (
              <p className="mt-1.5 flex animate-fade-in items-center gap-1.5 text-xs font-medium text-rose-700">
                <X size={14} aria-hidden="true" /> Las contraseñas no coinciden
              </p>
            )}
          </div>
        </div>

        <div className={rise} style={delay(300)}>
          <Button type="submit" variant="primary" disabled={loading || mismatch} className="group h-12 w-full text-base">
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Guardando...
              </>
            ) : (
              <>
                Guardar contraseña
                <ArrowRight size={18} className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
              </>
            )}
          </Button>
        </div>
      </form>
    </AuthShell>
  );
};

export default ResetPassword;