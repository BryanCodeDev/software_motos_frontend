import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/client';
import { routes } from '../../utils/routes';
import { showApiError } from '../../utils/errors';
import { useToast } from '../../components/useToast';
import { Button } from '../../components/ui';
import { PageTitle, PageLoader } from '../../components/DashPage';
import {
  User, Image as ImageIcon, AlertTriangle, Stethoscope, Pill, FileText, Save, EyeOff, Eye,
  Calendar, Ruler, Scale, Baby, Settings, Phone, Shield, IdCard, Heart, Droplet, Bell,
  Sparkles, ArrowRight, RotateCcw, Building, Briefcase, Mail,
} from 'lucide-react';

const panel = 'rounded-2xl border border-border bg-white shadow-[0_12px_40px_-20px_rgba(159,18,57,0.25)]';

/* ───────── Datos ───────── */
/* Las claves deben coincidir con las de ProfilePage y con el backend */
const fieldDefs = [
  { key: 'photo_url', label: 'Fotografía', icon: ImageIcon, category: 'Identificación', sensitive: false },
  { key: 'display_name', label: 'Nombre', icon: User, category: 'Identificación', sensitive: false },
  { key: 'blood_type', label: 'Tipo de sangre', icon: Droplet, category: 'Identificación', sensitive: true },
  { key: 'date_of_birth', label: 'Fecha de nacimiento', icon: Calendar, category: 'Identificación', sensitive: false },
  { key: 'document_number', label: 'Número de documento', icon: IdCard, category: 'Identificación', sensitive: true },
  { key: 'allergies', label: 'Alergias', icon: AlertTriangle, category: 'Salud', sensitive: true },
  { key: 'medical_conditions', label: 'Condiciones médicas', icon: Stethoscope, category: 'Salud', sensitive: true },
  { key: 'medications', label: 'Medicamentos', icon: Pill, category: 'Salud', sensitive: true },
  { key: 'height_cm', label: 'Estatura', icon: Ruler, category: 'Salud', sensitive: true },
  { key: 'weight_kg', label: 'Peso', icon: Scale, category: 'Salud', sensitive: true },
  { key: 'is_pregnant', label: 'Embarazo', icon: Baby, category: 'Salud', sensitive: true },
  { key: 'medical_devices', label: 'Dispositivos médicos', icon: Settings, category: 'Salud', sensitive: true },
  { key: 'primary_doctor_name', label: 'Médico tratante', icon: User, category: 'Salud', sensitive: true },
  { key: 'primary_doctor_phone', label: 'Teléfono del médico', icon: Phone, category: 'Salud', sensitive: true },
  { key: 'insurance_company', label: 'EPS o aseguradora', icon: Shield, category: 'Seguro y notas', sensitive: true },
  { key: 'insurance_policy_number', label: 'Afiliación o póliza', icon: IdCard, category: 'Seguro y notas', sensitive: true },
  { key: 'additional_info', label: 'Información adicional', icon: FileText, category: 'Seguro y notas', sensitive: false },
  { key: 'emergency_note', label: 'Nota de emergencia', icon: Bell, category: 'Seguro y notas', sensitive: false },

  /* Perfil empresarial (presentación y operación) */
  { key: 'company_name', label: 'Empresa o razón social', icon: Building, category: 'Empresa y operación', sensitive: false },
  { key: 'job_title', label: 'Cargo o función', icon: Briefcase, category: 'Empresa y operación', sensitive: false },
  { key: 'department', label: 'Área o departamento', icon: Briefcase, category: 'Empresa y operación', sensitive: false },
  { key: 'employee_code', label: 'Código interno del empleado', icon: IdCard, category: 'Empresa y operación', sensitive: true },
  { key: 'work_location', label: 'Sede o lugar de trabajo', icon: Building, category: 'Empresa y operación', sensitive: false },
  { key: 'mobile_phone', label: 'Número de móvil', icon: Phone, category: 'Empresa y operación', sensitive: true },
  { key: 'vehicle_plate', label: 'Placa del vehículo', icon: IdCard, category: 'Empresa y operación', sensitive: false },
  { key: 'vehicle_type', label: 'Tipo de vehículo', icon: Briefcase, category: 'Empresa y operación', sensitive: false },
  { key: 'vehicle_internal_id', label: 'Identificación interna del vehículo', icon: IdCard, category: 'Empresa y operación', sensitive: false },
  { key: 'corporate_phone', label: 'Teléfono corporativo', icon: Phone, category: 'Empresa y operación', sensitive: false },
  { key: 'corporate_email', label: 'Correo corporativo', icon: Mail, category: 'Empresa y operación', sensitive: false },
  { key: 'company_contact_person', label: 'Contacto o responsable de la empresa', icon: User, category: 'Empresa y operación', sensitive: true },
  { key: 'operational_notes', label: 'Observaciones operativas', icon: FileText, category: 'Empresa y operación', sensitive: false },
];

const categories = ['Identificación', 'Salud', 'Seguro y notas', 'Empresa y operación'];

const ESSENTIAL_KEYS = [
  'display_name', 'blood_type', 'allergies', 'medical_conditions', 'medications', 'medical_devices', 'emergency_note',
];
const ALL_KEYS = fieldDefs.map((f) => f.key);

const presets = [
  { id: 'none', title: 'Todo oculto', icon: EyeOff, keys: [] },
  { id: 'essential', title: 'Solo lo esencial', icon: Sparkles, keys: ESSENTIAL_KEYS, recommended: true },
  { id: 'all', title: 'Todo visible', icon: Eye, keys: ALL_KEYS },
];

const sameSet = (a, b) => a.length === b.length && a.every((k) => b.includes(k));

/* Valor tal como se vería en pantalla; null si no hay dato */
const valueOf = (key, p) => {
  const v = p?.[key];
  if (v === null || v === undefined || v === '') return key.startsWith('is_') ? (p ? 'No' : null) : null;
  if (typeof v === 'boolean') return v ? 'Sí' : 'No';
  if (key === 'date_of_birth') {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });
  }
  if (key === 'height_cm') return `${v} cm`;
  if (key === 'weight_kg') return `${v} kg`;
  return String(v);
};

/* ───────── Piezas ───────── */
const Switch = ({ checked, onChange, label, danger = false }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onChange}
    className={`flex h-6 w-11 flex-none items-center rounded-full p-0.5 transition-colors focus-ring ${
      checked ? (danger ? 'bg-rose-600' : 'bg-brand-500') : 'bg-slate-300'
    }`}
  >
    <span className={`h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-5' : 'translate-x-0'}`} />
  </button>
);

const FieldRow = ({ field, pub, onToggle }) => {
  const Icon = field.icon;
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span
        className={`flex h-9 w-9 flex-none items-center justify-center rounded-lg ${
          pub ? 'bg-brand-500/10 text-brand-500' : 'bg-neutral-100 text-text-secondary'
        }`}
      >
        <Icon size={16} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-neutral-900">{field.label}</span>
        {field.sensitive && <span className="block text-xs text-rose-700">Dato sensible</span>}
      </span>
      <span className="w-14 flex-none text-right text-xs text-text-secondary">{pub ? 'Visible' : 'Oculto'}</span>
      <Switch checked={pub} onChange={onToggle} danger={field.sensitive} label={`${field.label}: ${pub ? 'visible al escanear' : 'oculto'}`} />
    </li>
  );
};

/* ───────── Página ───────── */
export const PrivacyPage = () => {
  const toast = useToast();
  const toastRef = useRef(toast);
  useEffect(() => { toastRef.current = toast; });
  const savedRef = useRef({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toggles, setToggles] = useState({});
  const [dirty, setDirty] = useState(false);
  const [profile, setProfile] = useState(null);
  const [contacts, setContacts] = useState([]);

  const loadPrivacy = useCallback(async () => {
    try {
      const [privRes, profRes, contactsRes] = await Promise.allSettled([
        api.get('/privacy/me'),
        api.get('/profiles/me/profiles'),
        api.get('/contacts'),
      ]);

      if (privRes.status === 'fulfilled') {
        const data = privRes.value.data.settings || privRes.value.data || [];
        const map = {};
        if (Array.isArray(data)) {
          data.forEach((s) => { if (s.field_name) map[s.field_name] = s.is_public; });
        }
        setToggles(map);
        savedRef.current = map;
        setDirty(false);
      } else if (!(privRes.reason?.response && privRes.reason.response.status === 404)) {
        toastRef.current.error('No pudimos cargar tu privacidad. Recarga la página.');
      }

      if (profRes.status === 'fulfilled') {
        const profiles = profRes.value.data?.profiles || profRes.value.data || [];
        setProfile(Array.isArray(profiles) ? profiles[0] || null : null);
      }
      if (contactsRes.status === 'fulfilled') setContacts(contactsRes.value.data.contacts || contactsRes.value.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { loadPrivacy(); }, 0);
    return () => clearTimeout(t);
  }, [loadPrivacy]);

  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const save = useCallback(async () => {
    if (!profile) {
      toastRef.current.error('No hay un perfil creado. Crea un perfil antes de guardar la privacidad.');
      return;
    }
    setSaving(true);
    try {
      await api.patch('/privacy/me', {
        settings: Object.entries(toggles).map(([field_name, is_public]) => ({
          profile_id: profile?.id,
          field_name,
          is_public,
        })),
      });
      savedRef.current = toggles;
      setDirty(false);
      toastRef.current.success('Privacidad guardada');
    } catch (error) {
      const message = showApiError(error) || 'No pudimos guardar los cambios.';
      toastRef.current.error(message);
    } finally {
      setSaving(false);
    }
  }, [toggles, profile]);

  /* Ctrl/Cmd + S guarda */
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (dirty && !saving) save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dirty, saving, save]);

  const isPublic = (key) => toggles[key] === true;

  const toggle = (key) => {
    setToggles((prev) => ({ ...prev, [key]: !prev[key] }));
    setDirty(true);
  };

  const applyKeys = (keys) => {
    setToggles(Object.fromEntries(ALL_KEYS.map((k) => [k, keys.includes(k)])));
    setDirty(true);
  };

  const setCategory = (name, value) => {
    setToggles((prev) => {
      const next = { ...prev };
      fieldDefs.filter((f) => f.category === name).forEach((f) => { next[f.key] = value; });
      return next;
    });
    setDirty(true);
  };

  const discard = () => {
    setToggles(savedRef.current);
    setDirty(false);
    toastRef.current.info('Cambios descartados');
  };

  if (loading) return <PageLoader />;

  const visibleDefs = fieldDefs.filter((f) => isPublic(f.key));
  const hiddenCount = fieldDefs.length - visibleDefs.length;
  const publicKeys = visibleDefs.map((f) => f.key);
  const activePreset = presets.find((p) => sameSet(p.keys, publicKeys));
  const sensitiveVisible = visibleDefs.filter((f) => f.sensitive).length;

  return (
    <div className="animate-fade-in space-y-5 pb-44 lg:space-y-6 lg:pb-28">
      <PageTitle title="Privacidad" description="Tú decides qué ve quien escanee tu QR." />

      <div className="space-y-5 lg:grid-cols-1">
        <div className="space-y-5">
          <section aria-label="Atajos" className="grid gap-3 sm:grid-cols-3">
            {presets.map((p) => {
              const Icon = p.icon;
              const selected = activePreset?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyKeys(p.keys)}
                  aria-pressed={selected}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors focus-ring ${
                    selected ? 'border-brand-500/60 bg-brand-500/5' : 'border-border bg-white hover:border-brand-500/30'
                  }`}
                >
                  <span className={`flex h-9 w-9 flex-none items-center justify-center rounded-lg ${selected ? 'bg-brand-500 text-white' : 'bg-brand-500/10 text-brand-500'}`}>
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-neutral-900">{p.title}</span>
                    {p.recommended && <span className="block text-xs text-brand-500">Recomendado</span>}
                  </span>
                </button>
              );
            })}
          </section>

          {sensitiveVisible > 0 && (
            <p className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 flex-none" aria-hidden="true" />
              Quien escanee tu QR verá {sensitiveVisible === 1 ? '1 dato sensible' : `${sensitiveVisible} datos sensibles`}. Muéstralos solo si te parece útil.
            </p>
          )}

          {categories.map((name) => {
            const list = fieldDefs.filter((f) => f.category === name);
            const count = list.filter((f) => isPublic(f.key)).length;
            const allOn = count === list.length;
            return (
              <section key={name} className={`${panel} p-4 sm:p-5`} aria-labelledby={`cat-${name}`}>
                <div className="flex items-center justify-between gap-3">
                  <h2 id={`cat-${name}`} className="text-base font-semibold text-neutral-900">
                    {name} <span className="block text-sm font-normal text-text-secondary sm:inline">{count} de {list.length} visibles</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setCategory(name, !allOn)}
                    className="rounded text-xs font-semibold text-brand-500 hover:text-brand-600 focus-ring"
                  >
                    {allOn ? 'Ocultar todos' : 'Mostrar todos'}
                  </button>
                </div>
                <ul className="mt-2 divide-y divide-border/70">
                  {list.map((f) => (
                    <FieldRow key={f.key} field={f} pub={isPublic(f.key)} onToggle={() => toggle(f.key)} />
                  ))}
                </ul>
              </section>
            );
          })}

          {/* Guardado dentro del flujo: siempre alcanzable en móvil, aunque la barra flotante quede tapada */}
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Link to={routes.dashboardQr} className="btn-outline justify-center px-4 py-3 text-sm sm:py-2">
              Siguiente: mi QR <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Button
              type="button"
              variant="primary"
              onClick={save}
              disabled={!dirty || saving}
              className="h-12 w-full text-base sm:h-auto sm:w-auto sm:text-sm"
            >
              <Save size={16} aria-hidden="true" /> {saving ? 'Guardando...' : dirty ? 'Guardar cambios' : 'Todo guardado'}
            </Button>
          </div>
        </div>
      </div>

      {/* Barra flotante: aparece solo con cambios pendientes. En móvil sube para no quedar bajo el menú inferior */}
      {dirty && (
        <div
          role="region"
          aria-label="Guardar cambios"
          className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-[60] animate-slide-up px-4 lg:bottom-4"
        >
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 rounded-2xl border border-border bg-white/95 p-3 pl-4 shadow-card backdrop-blur sm:pl-5">
            <p className="flex min-w-0 items-center gap-2 text-sm font-medium text-neutral-900">
              <span className="h-2.5 w-2.5 flex-none rounded-full bg-amber-500" aria-hidden="true" />
              <span className="truncate">Cambios sin guardar</span>
            </p>
            <div className="flex flex-none items-center gap-2">
              <Button type="button" variant="ghost" onClick={discard} disabled={saving} className="px-3 py-2 text-sm">
                <RotateCcw size={15} /> <span className="hidden sm:inline">Descartar</span>
              </Button>
              <Button type="button" variant="primary" onClick={save} disabled={saving} className="px-4 py-2 text-sm">
                <Save size={16} /> {saving ? 'Guardando...' : 'Guardar'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PrivacyPage;