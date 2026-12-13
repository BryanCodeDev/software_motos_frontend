import { Check, X } from 'lucide-react';

const LEVELS = [
  null,
  { label: 'Débil', bar: 'bg-orange-500', text: 'text-orange-700' },
  { label: 'Aceptable', bar: 'bg-amber-500', text: 'text-amber-700' },
  { label: 'Buena', bar: 'bg-lime-500', text: 'text-lime-700' },
  { label: 'Excelente', bar: 'bg-green-600', text: 'text-green-700' },
];

export const getStrength = (p) => {
  if (!p) return 0;
  let s = 0;
  if (p.length >= 8) s++;
  if (/[a-z]/.test(p) && /[A-Z]/.test(p)) s++;
  if (/\d/.test(p)) s++;
  if (/[^A-Za-z0-9]/.test(p)) s++;
  return Math.max(s, 1);
};

/**
 * Medidor de fortaleza reutilizable (registro y restablecer contraseña).
 * No cambia ninguna regla: solo muestra el estado de lo que escribe la persona.
 */
export const PasswordStrength = ({ password }) => {
  const strength = getStrength(password);
  const level = LEVELS[strength];
  const longEnough = password.length >= 8;

  if (!password) return null;

  return (
    <div className="mt-2.5" aria-live="polite">
      <div
        className="flex gap-1.5"
        role="meter"
        aria-label="Fortaleza de la contraseña"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={strength}
        aria-valuetext={level?.label}
      >
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
              level && i <= strength ? level.bar : 'bg-border'
            }`}
          />
        ))}
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3 text-xs">
        <span className={`flex items-center gap-1.5 ${longEnough ? 'text-green-700' : 'text-text-secondary'}`}>
          {longEnough ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
          Mínimo 8 caracteres
        </span>
        {level && <span className={`animate-fade-in font-semibold ${level.text}`}>{level.label}</span>}
      </div>
    </div>
  );
};

export default PasswordStrength;