import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { routes } from '../../utils/routes';
import { Button, Input, Label } from '../../components/ui';
import { GoogleLoginButton } from '../../components/GoogleLoginButton';
import {
  Mail, Lock, Loader2, QrCode, Users, UserRound, ArrowRight, UserPlus,
} from 'lucide-react';
import { useAuth } from '../../contexts/useAuth';
import { useToast } from '../../components/useToast';
import { showApiError } from '../../utils/errors';
import Seo from '../../components/Seo';
import AuthShell from '../../components/AuthShell';

const emailSchema = z.string().email('Ingresa un correo válido');

const ASIDE = {
  badge: 'Tu QR te cuida',
  line1: 'Qué bueno verte,',
  accent: 'tu perfil te espera.',
  text: 'Mantén tu información al día.',
  items: [
    { icon: QrCode, title: 'Tu QR', desc: 'Descárgalo o desactívalo cuando quieras' },
    { icon: UserRound, title: 'Tu perfil', desc: 'Datos siempre actualizados' },
    { icon: Users, title: 'Tus contactos', desc: 'A quién avisar' },
  ],
};

const rise = 'opacity-0 animate-slide-up';
const delay = (ms) => ({ animationDelay: `${ms}ms` });
const fieldIcon =
  'pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary transition-colors group-focus-within:text-brand-500';
const inputCls = 'h-11 pl-10 text-base sm:text-sm';

const FieldError = ({ id, children }) =>
  children ? (
    <p id={id} role="alert" className="mt-1.5 animate-fade-in text-xs font-medium text-rose-700">
      {children}
    </p>
  ) : null;

export const Login = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ mode: 'onBlur' });

  const onSubmit = async (data) => {
    setLoading(true);
    try {
      await login(data);
      toast.success('Sesión iniciada');
      navigate(routes.dashboard);
    } catch (error) {
      try {
        showApiError(error);
      } catch (err) {
        toast.error(err.message || 'Correo o contraseña incorrectos');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell aside={ASIDE} bgImage="/herosection-login.webp" showFooter={false}>
      <Seo title="Iniciar sesión" noindex />

      <div className={`mb-7 ${rise}`}>
        <h1 className="text-3xl font-extrabold leading-tight text-neutral-900">Iniciar sesión</h1>
        <p className="mt-2 text-sm text-text-secondary">Entra para gestionar tu perfil y tu QR.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <div className={rise} style={delay(100)}>
          <Label htmlFor="email">Correo electrónico</Label>
          <div className="group relative">
            <Mail size={18} className={fieldIcon} aria-hidden="true" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              placeholder="tucorreo@ejemplo.com"
              className={inputCls}
              error={!!errors.email}
              aria-describedby={errors.email ? 'email-error' : undefined}
              {...register('email', {
                validate: (v) => emailSchema.safeParse(v).success || 'Ingresa un correo válido',
              })}
            />
          </div>
          <FieldError id="email-error">{errors.email?.message}</FieldError>
        </div>

        <div className={rise} style={delay(180)}>
          <div className="mb-1.5 flex items-center justify-between gap-3">
            <Label htmlFor="password" className="!mb-0">Contraseña</Label>
            <Link
              to={routes.forgotPassword}
              className="-my-2 inline-flex min-h-[44px] items-center text-sm font-medium text-brand-500 hover:underline"
            >
              ¿La olvidaste?
            </Link>
          </div>
          <div className="group relative">
            <Lock size={18} className={fieldIcon} aria-hidden="true" />
            {/* Input ya incluye el botón de mostrar/ocultar para type="password" */}
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Tu contraseña"
              className={inputCls}
              error={!!errors.password}
              aria-describedby={errors.password ? 'password-error' : undefined}
              {...register('password', { required: 'Escribe tu contraseña' })}
            />
          </div>
          <FieldError id="password-error">{errors.password?.message}</FieldError>
        </div>

        <div className={rise} style={delay(260)}>
          <Button type="submit" variant="primary" disabled={loading} className="group h-12 w-full text-base">
            {loading ? (
              <>
                <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Entrando...
              </>
            ) : (
              <>
                Iniciar sesión
                <ArrowRight size={18} className="transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
              </>
            )}
          </Button>
        </div>

        <div className={rise} style={delay(320)}>
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border"></span>
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2 text-text-secondary">o continuar con Google</span>
            </div>
          </div>
          <div className="mt-3 flex justify-center">
            <GoogleLoginButton onSuccess={() => navigate(routes.dashboard)} />
          </div>
        </div>
      </form>

      <div className={`mt-6 border-t border-border pt-5 text-center text-sm text-text-secondary ${rise}`} style={delay(340)}>
        ¿Aún no tienes cuenta?
        <Link to={routes.register} className="btn-outline mt-3 h-12 w-full">
          <UserPlus size={18} className="text-brand-500" aria-hidden="true" />
          Crear mi perfil
        </Link>
      </div>
    </AuthShell>
  );
};

export default Login;