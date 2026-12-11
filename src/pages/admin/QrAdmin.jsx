import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Clock, Copy, Download, ExternalLink,
  FileText, History, Image as ImageIcon, Layers, Link2, Loader2, Minus, Package, Palette, Plus, Power, PowerOff,
  QrCode, RefreshCw, Search, Trash2, Unlink, User, X,
} from 'lucide-react';
import api from '../../api/client';
import { PageTitle } from '../../components/DashPage';
import { useToast } from '../../components/useToast';
import { Badge } from '../../components/ui-kit';
import Modal from '../../components/Modal';
import StickerExportModal from '../../components/StickerExportModal';
import StickerBulkExportModal from '../../components/StickerBulkExportModal';
import { useAdminSync } from '../../contexts/useAdminSync';

const PAGE_SIZE = 24;
const panel = 'rounded-2xl border border-border bg-white';
const rise = 'opacity-0 animate-slide-up';

const QR_STATUS = {
  pending_activation: ['Pendiente de activación', 'warn'],
  active: ['Activo', 'success'],
  disabled: ['Deshabilitado', 'danger'],
  deactivated: ['Desvinculado', 'neutral'],
  replaced: ['Reemplazado', 'neutral'],
  retired: ['Retirado', 'neutral'],
};
const PRINT_STATUS = {
  pending_print: ['Por imprimir', 'neutral'],
  sent_to_print: ['En impresión', 'info'],
  printed: ['Impreso', 'success'],
  dispatched: ['Despachado', 'success'],
  delivered: ['Entregado', 'success'],
  cancelled: ['Cancelado', 'neutral'],
};

/* Franja de color superior de cada tarjeta, según el estado del QR */
const STATUS_ACCENT = {
  active: 'from-emerald-500 to-emerald-300',
  pending_activation: 'from-amber-500 to-amber-300',
  disabled: 'from-rose-500 to-rose-300',
  default: 'from-neutral-200 to-neutral-100',
};

/* Cada tarjeta de resumen es también un filtro */
const VIEWS = [
  { id: 'all', label: 'Todos', hint: 'Inventario completo', icon: Layers, params: {}, count: (s) => s.total },
  { id: 'active', label: 'Activos', hint: 'En uso por usuarios', icon: CheckCircle2, params: { status: 'active' }, count: (s) => s.by_status?.active },
  { id: 'pending', label: 'Por activar', hint: 'Esperando activación', icon: Clock, params: { status: 'pending_activation' }, count: (s) => s.by_status?.pending_activation },
  { id: 'unlinked', label: 'Sin vincular', hint: 'Listos para asignar', icon: Unlink, params: { linked: 'false' }, count: (s) => s.unlinked },
];

/* Acciones sobre un QR: una sola definición para tarjeta individual y lote */
const CALLS = {
  activate: (id) => api.post(`/admin/qrs/${id}/activate`),
  deactivate: (id) => api.post(`/admin/qrs/${id}/deactivate`),
  delete: (id) => api.delete(`/admin/qrs/${id}`),
};
const BULK_WORDS = {
  activate: ['activado', 'activar'],
  deactivate: ['desactivado', 'desactivar'],
  delete: ['eliminado', 'eliminar'],
};

const EXPORT_FORMATS = [
  { id: 'pdf', label: 'PDF', desc: 'Hoja lista para imprimir', icon: FileText },
  { id: 'csv', label: 'CSV', desc: 'Listado para Excel', icon: FileText },
  { id: 'zip', label: 'ZIP', desc: 'Imágenes PNG + CSV', icon: Download },
];

const HISTORY_LABELS = {
  'identifier.create.auto': 'QR creado automáticamente',
  'identifier.create.active': 'QR creado y activado',
  'identifier.create.profile': 'QR creado para un perfil',
  'identifier.activate': 'QR activado',
  'identifier.activate.available': 'QR asignado y activado',
  'identifier.activate.profile': 'QR activado',
  'identifier.deactivate': 'QR desactivado',
  'identifier.replace': 'QR reemplazado',
  'qr.create.available': 'QR creado (sin asignar)',
  'qr.link_to_user': 'Vinculado a un usuario',
  'qr.unlink_from_user': 'Desvinculado del usuario',
  'qr.status_active': 'QR activado',
  'qr.status_disabled': 'QR deshabilitado',
  'qr.print_status_change': 'Cambió el estado de impresión',
  'qr.archive': 'QR archivado',
  'qr.delete': 'QR eliminado',
};

const fmtDate = (d) =>
  d ? new Date(d).toLocaleString('es-CO', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const fmtDay = (d) =>
  d ? new Date(d).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const publicUrl = (v) => `${window.location.origin}/e/${v}`;

const parseMeta = (m) => {
  if (!m) return {};
  if (typeof m === 'object') return m;
  try { return JSON.parse(m); } catch { return {}; }
};
const historyLabel = (h) => {
  const base = HISTORY_LABELS[h.action] || h.action;
  if (h.action === 'qr.print_status_change') {
    const next = PRINT_STATUS[parseMeta(h.metadata).new_print_status]?.[0];
    return next ? `${base} → ${next}` : base;
  }
  return base;
};

const saveBlob = (blob, fileName) => {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
};

const downloadBlob = async (url, fileName) => {
  const res = await api.get(url, { responseType: 'blob' });
  saveBlob(new Blob([res.data], { type: res.headers['content-type'] || 'application/octet-stream' }), fileName);
};

/* ───────── Piezas pequeñas ───────── */

const StatusBadge = ({ map, value }) => {
  const [label, tone] = map[value] || [value || '—', 'neutral'];
  return <Badge tone={tone} size="sm">{label}</Badge>;
};

const Field = ({ label, children, wide = false }) => (
  <div className={wide ? 'sm:col-span-2' : ''}>
    <dt className="text-xs text-text-secondary">{label}</dt>
    <dd className="mt-0.5 text-sm font-medium text-neutral-900">{children}</dd>
  </div>
);

const TONES = {
  neutral: 'text-text-secondary hover:bg-brand-50 hover:text-brand-600',
  success: 'text-text-secondary hover:bg-emerald-50 hover:text-emerald-700',
  warn: 'text-text-secondary hover:bg-amber-50 hover:text-amber-700',
  danger: 'text-text-secondary hover:bg-rose-50 hover:text-rose-700',
};

const IconButton = ({ icon: Icon, label, onClick, tone = 'neutral', busy = false, disabled = false }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={busy || disabled}
    aria-label={label}
    title={label}
    className={`focus-ring flex h-8 w-8 flex-none items-center justify-center rounded-lg transition-all duration-150 active:scale-90 disabled:cursor-not-allowed disabled:opacity-50 ${TONES[tone]}`}
  >
    {busy ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Icon size={15} aria-hidden="true" />}
  </button>
);

/* Número que cuenta hasta su valor (respeta «reducir movimiento») */
const CountUp = ({ value }) => {
  const target = value === null || value === undefined || value === '' ? null : Number(value);
  const valid = target !== null && Number.isFinite(target);
  const [shown, setShown] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (!valid) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const duration = reduce ? 0 : 650;
    const from = fromRef.current;
    const start = performance.now();
    let raf;
    const step = (now) => {
      const t = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      const v = Math.round(from + (target - from) * eased);
      fromRef.current = v;
      setShown(v);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, valid]);

  return valid ? <>{shown}</> : <>—</>;
};

/* «emg_» atenuado + resto del código resaltado */
const CodeLabel = ({ value }) => {
  const i = value.indexOf('_');
  if (i < 0) return <>{value}</>;
  return (
    <>
      <span className="text-text-muted">{value.slice(0, i + 1)}</span>
      {value.slice(i + 1)}
    </>
  );
};

const InfoRow = ({ icon: Icon, label, children }) => (
  <div className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
    <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-brand-50 text-brand-500">
      <Icon size={15} aria-hidden="true" />
    </span>
    <div className="min-w-0 flex-1">
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">{label}</dt>
      <dd className="truncate text-sm font-medium text-neutral-900">{children}</dd>
    </div>
  </div>
);

const CardSkeleton = () => (
  <li className="overflow-hidden rounded-2xl border border-border bg-white" aria-hidden="true">
    <div className="h-1 w-full bg-neutral-100" />
    <div className="animate-pulse space-y-4 p-4">
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-xl bg-neutral-100" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-3/4 rounded bg-neutral-100" />
          <div className="h-3 w-1/3 rounded bg-neutral-100" />
        </div>
      </div>
      <div className="flex gap-2">
        <div className="h-5 w-24 rounded-full bg-neutral-100" />
        <div className="h-5 w-20 rounded-full bg-neutral-100" />
      </div>
      <div className="space-y-3 rounded-xl border border-border p-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-lg bg-neutral-100" />
            <div className="flex-1 space-y-1.5">
              <div className="h-2 w-12 rounded bg-neutral-100" />
              <div className="h-3 w-2/3 rounded bg-neutral-100" />
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="h-9 rounded-lg bg-neutral-100" />
        <div className="h-9 rounded-lg bg-neutral-100" />
      </div>
    </div>
  </li>
);

/* ───────── Tarjeta de QR ───────── */
const QrCard = ({
  qr, index, selected, busy, onSelect, onOpen, onLink, onUnlink, onCopy, onDownload, onSticker, onAction, onDelete,
}) => {
  const linked = Boolean(qr && qr.user_id);
  const accent = STATUS_ACCENT[qr.status] || STATUS_ACCENT.default;

  return (
    <li
      style={{ animationDelay: `${Math.min(index, 11) * 35}ms` }}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 hover:shadow-card ${rise} ${
        selected ? 'border-brand-500/70 bg-brand-50/60 ring-2 ring-brand-500/25' : 'border-border bg-white hover:border-brand-500/40'
      }`}
    >
      {/* Franja de estado */}
      <span aria-hidden="true" className={`h-1 w-full bg-gradient-to-r ${accent}`} />

      <div className="flex flex-1 flex-col p-4">
        {/* Cabecera: icono + código + selección */}
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 flex-none items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700 shadow-sm transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
            <QrCode size={22} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-mono text-sm font-semibold text-neutral-900" title={qr.value}>
              <CodeLabel value={qr.value} />
            </p>
            <p className="mt-1 flex items-center gap-1 text-xs text-text-secondary">
              <Clock size={12} aria-hidden="true" /> Creado {fmtDay(qr.created_at)}
            </p>
          </div>
          <label
            className="-m-1.5 flex h-9 w-9 flex-none cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-brand-500/10"
            title={linked ? 'Seleccionar para exportar (vinculado: no se puede modificar ni eliminar)' : 'Seleccionar QR'}
          >
            <input
              type="checkbox"
              checked={selected}
              onChange={onSelect}
              className="h-4 w-4 cursor-pointer rounded border-brand-500 text-brand-500 focus:ring-0"
              aria-label={`Seleccionar ${qr.value}`}
            />
          </label>
        </div>

        {/* Estados */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          <StatusBadge map={QR_STATUS} value={qr.status} />
          <StatusBadge map={PRINT_STATUS} value={qr.print_status} />
        </div>

        {/* Datos clave */}
        <dl className="mt-4 divide-y divide-border/60 rounded-xl border border-border bg-white p-3">
          <InfoRow icon={User} label="Usuario">
            {linked ? (
              <span title={qr.user?.email}>{qr.user?.email}</span>
            ) : (
              <span className="text-amber-700">Sin asignar</span>
            )}
          </InfoRow>
          <InfoRow icon={Package} label="Pedido">
            {qr.order?.order_number || <span className="text-text-muted">—</span>}
          </InfoRow>
          <InfoRow icon={Palette} label="Diseño">
            <span className="flex items-center gap-1.5">
              {qr.order?.design_image_url && (
                <img src={qr.order.design_image_url} alt="" className="h-4 w-4 flex-none rounded object-cover" />
              )}
              <span className="truncate">{qr.order?.design_name || <span className="text-text-muted">—</span>}</span>
            </span>
          </InfoRow>
        </dl>

        {/* Acción principal */}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={onOpen} className="btn-outline px-3 py-2 text-xs">Ver detalles</button>
          {linked ? (
            <button type="button" onClick={onUnlink} className="btn-outline px-3 py-2 text-xs !text-rose-700 hover:!bg-rose-50">
              <Unlink size={14} aria-hidden="true" /> Desvincular
            </button>
          ) : (
            <button type="button" onClick={onLink} className="btn-primary px-3 py-2 text-xs">
              <Link2 size={14} aria-hidden="true" /> Vincular
            </button>
          )}
        </div>
      </div>

      {/* Acciones rápidas */}
      <div className="flex items-center gap-0.5 border-t border-border bg-neutral-50/70 px-2 py-1.5">
        <IconButton icon={Copy} label="Copiar enlace público" onClick={onCopy} />
        <IconButton icon={Download} label="Descargar código QR" onClick={onDownload} />
        <IconButton icon={ImageIcon} label="Exportar sticker con QR" onClick={onSticker} />
        {linked ? (
          <span className="ml-auto px-2 text-[11px] text-text-muted">Vinculado · solo lectura</span>
        ) : (
          <span className="ml-auto flex items-center gap-0.5">
            {qr.status === 'disabled' && (
              <IconButton icon={Power} label="Activar" tone="success" busy={busy === 'activate'} disabled={!!busy} onClick={() => onAction('activate')} />
            )}
            {qr.status === 'active' && (
              <IconButton icon={PowerOff} label="Desactivar" tone="warn" busy={busy === 'deactivate'} disabled={!!busy} onClick={() => onAction('deactivate')} />
            )}
            <IconButton icon={Trash2} label="Eliminar" tone="danger" disabled={!!busy} onClick={onDelete} />
          </span>
        )}
      </div>
    </li>
  );
};

const Divider = () => <span aria-hidden="true" className="hidden h-6 w-px bg-white/15 lg:block" />;

export const AdminQrInventory = () => {
  const toast = useToast();
  const [params] = useSearchParams();
  const initialQ = params.get('q') || '';

  const { refreshKey, refresh: globalRefresh } = useAdminSync();

  const [stats, setStats] = useState(null);
  const [qrs, setQrs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [input, setInput] = useState(initialQ);
  const [q, setQ] = useState(initialQ);
  const [view, setView] = useState('all');
  const [print, setPrint] = useState('');
  const [page, setPage] = useState(1);
  const [tick, setTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  /* Selección: Map id → QR, así sobrevive entre páginas sin perder los datos del QR */
  const [selected, setSelected] = useState(() => new Map());
  const [exportBusy, setExportBusy] = useState(false);
  const [menu, setMenu] = useState(null); // null | 'export' | 'design'
  const [bulkBusy, setBulkBusy] = useState(null); // 'activate' | 'deactivate' | 'delete' | 'design'
  const [rowBusy, setRowBusy] = useState(null); // { id, action }
  const [deleteTarget, setDeleteTarget] = useState(null); // lista de QR a eliminar

  /* Estado de la última exportación para mostrar resumen */
  const [lastExport, setLastExport] = useState(null); // { format, count, fileName, ok }

  /* Exportar sticker */
  const [stickerExportOpen, setStickerExportOpen] = useState(false);
  const [stickerExportQr, setStickerExportQr] = useState(null);

  /* Exportar stickers en lote (PDF personalizado) */
  const [stickerBulkExportOpen, setStickerBulkExportOpen] = useState(false);

  /* Diseños disponibles para asignar por lote a la selección */
  const [designs, setDesigns] = useState([]);
  const [designsLoading, setDesignsLoading] = useState(false);

  /* Parámetros de impresión de stickers de vinilo */
  const [stickerSize, setStickerSize] = useState('5x5');
  const [stickerWidth, setStickerWidth] = useState('');
  const [stickerHeight, setStickerHeight] = useState('');

  /* Crear */
  const [createOpen, setCreateOpen] = useState(false);
  const [createQty, setCreateQty] = useState(1);
  const [createBusy, setCreateBusy] = useState(false);
  const [createDone, setCreateDone] = useState(0);
  const [created, setCreated] = useState(null); // { id, value }

  /* Vincular */
  const [linkQr, setLinkQr] = useState(null);
  const [userQuery, setUserQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [pickedUser, setPickedUser] = useState(null);
  const [linkBusy, setLinkBusy] = useState(false);

  /* Desvincular */
  const [unlinkQr, setUnlinkQr] = useState(null);
  const [unlinkBusy, setUnlinkBusy] = useState(false);

  /* Detalle */
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [history, setHistory] = useState([]);
  const [detailImage, setDetailImage] = useState(null);
  const [printBusy, setPrintBusy] = useState(false);

  /* Evitan que una respuesta lenta pise a una más reciente */
  const listReq = useRef(0);
  const detailReq = useRef(0);
  const barRef = useRef(null);

  const refreshLocal = () => setTick((t) => t + 1);
  const refreshAll = () => { refreshLocal(); globalRefresh(); };

  const loadStats = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/qrs/stats');
      setStats(data);
    } catch {
      /* las cifras no son críticas */
    }
  }, []);

  const loadDesigns = useCallback(async () => {
    setDesignsLoading(true);
    try {
      const { data } = await api.get('/products');
      const products = data.products || data || [];
      const sticker = products.find((p) => p.slug === 'sticker-qr-personalizado');
      if (!sticker) { setDesigns([]); return; }
      const dRes = await api.get(`/designs?product_id=${sticker.id}`);
      setDesigns(dRes.data.designs || dRes.data || []);
    } catch {
      setDesigns([]);
    } finally {
      setDesignsLoading(false);
    }
  }, []);

  const loadQrs = useCallback(async () => {
    const reqId = ++listReq.current;
    setLoading(true);
    setError(null);
    try {
      const query = { ...VIEWS.find((v) => v.id === view).params, page, limit: PAGE_SIZE };
      if (q) query.q = q;
      if (print) query.print_status = print;
      const { data } = await api.get('/admin/qrs', { params: query });
      if (reqId !== listReq.current) return;
      setQrs((data.qrs || []).filter(Boolean));
      setPagination(data.pagination || { page: 1, pages: 0, total: 0 });
    } catch (e) {
      if (reqId !== listReq.current) return;
      setError(e?.response?.data?.error || 'No se pudieron cargar los códigos QR');
    } finally {
      if (reqId === listReq.current) setLoading(false);
    }
  }, [q, view, print, page]);

  useEffect(() => {
    const t = setTimeout(loadQrs, 0);
    return () => clearTimeout(t);
  }, [loadQrs, tick, refreshKey]);

  useEffect(() => {
    const t = setTimeout(loadStats, 0);
    return () => clearTimeout(t);
  }, [loadStats, tick, refreshKey]);

  /* Los diseños cambian poco: se cargan una vez */
  useEffect(() => {
    const t = setTimeout(loadDesigns, 0);
    return () => clearTimeout(t);
  }, [loadDesigns]);

  useEffect(() => {
    const t = setTimeout(() => { setQ(input.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [input]);

  /* Si al borrar la última página queda vacía, vuelve a la última que exista */
  useEffect(() => {
    const t = setTimeout(() => {
      if (!loading && pagination.pages > 0 && page > pagination.pages) setPage(pagination.pages);
    }, 0);
    return () => clearTimeout(t);
  }, [loading, pagination.pages, page]);

  /* Buscar usuarios mientras se escribe en el modal de vincular */
  useEffect(() => {
    if (!linkQr) return undefined;
    const t = setTimeout(async () => {
      setUsersLoading(true);
      try {
        const { data } = await api.get('/admin/users', { params: { q: userQuery.trim(), role: 'user', without_qr: 'true', page: 1, limit: 8 } });
        setUsers(data.users || []);
      } catch {
        setUsers([]);
      } finally {
        setUsersLoading(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [linkQr, userQuery]);

  useEffect(() => () => { if (detailImage) URL.revokeObjectURL(detailImage); }, [detailImage]);

  /* Cierra los menús de la barra al hacer clic fuera o con Escape */
  useEffect(() => {
    if (!menu) return undefined;
    const onDown = (e) => { if (barRef.current && !barRef.current.contains(e.target)) setMenu(null); };
    const onKey = (e) => { if (e.key === 'Escape') setMenu(null); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  /* El aviso de «exportación completada» se oculta solo */
  useEffect(() => {
    if (!lastExport?.ok) return undefined;
    const t = setTimeout(() => setLastExport(null), 8000);
    return () => clearTimeout(t);
  }, [lastExport]);

  const copy = async (text, message) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(message);
    } catch {
      toast.error('No se pudo copiar');
    }
  };

  const pickView = (id) => { setView(id); setPage(1); };
  const goPage = (n) => {
    setPage(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const hasFilters = !!(input || view !== 'all' || print);
  const clearFilters = () => { setInput(''); setQ(''); setView('all'); setPrint(''); setPage(1); };

  /* Selección (todos los QR se pueden seleccionar para exportar; solo los no vinculados para modificar) */
  const selectable = qrs;
  const modifiable = qrs.filter((x) => !x.user_id);
  const allSelected = selectable.length > 0 && selectable.every((x) => selected.has(x.id));
  const someSelected = !allSelected && selectable.some((x) => selected.has(x.id));
  const toggleOne = (qr) => setSelected((prev) => {
    const n = new Map(prev);
    if (n.has(qr.id)) n.delete(qr.id); else n.set(qr.id, qr);
    return n;
  });
  const toggleAll = () => setSelected((prev) => {
    const n = new Map(prev);
    if (allSelected) selectable.forEach((x) => n.delete(x.id));
    else selectable.forEach((x) => n.set(x.id, x));
    return n;
  });
  const clearSelection = () => { setSelected(new Map()); setMenu(null); };

  const picked = [...selected.values()];
  const modifiablePicked = picked.filter((x) => !x.user_id);
  const linkedCount = picked.length - modifiablePicked.length;
  const activatable = modifiablePicked.filter((x) => x.status === 'disabled');
  const deactivatable = modifiablePicked.filter((x) => x.status === 'active');
  const deletable = modifiablePicked;

  /* Acción sobre un QR individual */
  const runRow = async (qr, kind) => {
    if (rowBusy) return;
    setRowBusy({ id: qr.id, action: kind });
    try {
      await CALLS[kind](qr.id);
      toast.success(`QR ${BULK_WORDS[kind][0]}`);
      setSelected((prev) => { const n = new Map(prev); n.delete(qr.id); return n; });
      refreshAll();
    } catch (e) {
      toast.error(e?.response?.data?.error || `No se pudo ${BULK_WORDS[kind][1]} el QR`);
    } finally {
      setRowBusy(null);
    }
  };

  /* Acción en lote (también la usa «Eliminar» tras confirmar) */
  const runBulk = async (kind, targets) => {
    if (!targets.length || bulkBusy) return;
    setBulkBusy(kind);
    let ok = 0;
    let fail = 0;
    try {
      for (const t of targets) {
        try {
          await CALLS[kind](t.id);
          ok += 1;
        } catch {
          fail += 1;
        }
      }
    } finally {
      setBulkBusy(null);
    }
    const [done, infinitive] = BULK_WORDS[kind];
    if (ok) toast.success(`${ok} QR ${done}${ok !== 1 ? 's' : ''}`);
    if (fail) toast.error(`${fail} QR no se pudieron ${infinitive}`);
    clearSelection();
    refreshAll();
  };

  /* Asignar (o quitar) diseño a los QR editables de la selección */
  const doSetDesign = async (designId) => {
    if (!modifiablePicked.length || bulkBusy) return;
    setMenu(null);
    setBulkBusy('design');
    try {
      const { data } = await api.patch('/admin/qrs/bulk/design', {
        qr_ids: modifiablePicked.map((x) => x.id),
        design_id: designId,
      });
      if (data && data.ok) {
        toast.success(data.message || `Diseño asignado a ${data.ok} QR`);
        clearSelection();
        refreshAll();
      } else {
        toast.error(data?.error || 'No se pudo asignar el diseño');
      }
    } catch (e) {
      toast.error(e?.response?.data?.error || 'No se pudo asignar el diseño');
    } finally {
      setBulkBusy(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await runBulk('delete', deleteTarget);
    setDeleteTarget(null);
  };

  /* Crear */
  const openCreate = () => { setCreated(null); setCreateQty(1); setCreateDone(0); setCreateOpen(true); };
  const closeCreate = () => { if (!createBusy) { setCreateOpen(false); setCreated(null); } };
  const bumpQty = (delta) => setCreateQty((v) => Math.min(100, Math.max(1, (Number(v) || 1) + delta)));

  const doCreate = async () => {
    const qty = Math.min(100, Math.max(1, Number(createQty) || 1));
    setCreateBusy(true);
    setCreateDone(0);
    let made = 0;
    let last = null;
    try {
      for (let i = 0; i < qty; i += 1) {
        const { data } = await api.post('/admin/qrs/create');
        last = data?.identifier || data;
        made += 1;
        setCreateDone(made);
      }
    } catch (e) {
      toast.error(e?.response?.data?.error || `No se pudo crear el QR${made ? ` (se crearon ${made})` : ''}`);
    } finally {
      setCreateBusy(false);
    }
    if (!made) return;
    setInput(''); setQ(''); setPrint(''); setView('unlinked'); setPage(1);
    refreshAll();
    if (made === 1 && last?.id && last?.value) {
      setCreated({ id: last.id, value: last.value });
    } else {
      toast.success(`${made} ${made === 1 ? 'QR creado' : 'QR creados'}. Quedan en «Sin vincular».`);
      setCreateOpen(false);
    }
  };

  /* Vincular */
  const openLink = (qr) => {
    setDetailOpen(false);
    setCreateOpen(false);
    setLinkQr(qr);
    setUserQuery('');
    setPickedUser(null);
    setUsers([]);
  };
  const closeLink = () => { if (!linkBusy) { setLinkQr(null); setPickedUser(null); } };

  const openStickerExport = (qr) => { setStickerExportQr(qr); setStickerExportOpen(true); };

  const doLink = async () => {
    if (!linkQr || !pickedUser) return;

    /* Validación previa para evitar conflictos 409 del servidor */
    const currentUserId = linkQr.user_id ?? linkQr.user?.id;
    if (currentUserId && currentUserId !== pickedUser.id) {
      toast.error(`El QR ya está vinculado a ${linkQr.user?.email || 'otro usuario'}`);
      return;
    }
    if (linkQr.print_status === 'printed' || linkQr.print_status === 'delivered' || linkQr.status === 'replaced') {
      toast.error('No se puede vincular un QR que ya está impreso, entregado o reemplazado.');
      return;
    }

    /* Verificar que el usuario destino no tenga ya un QR vigente */
    try {
      const { data } = await api.get('/admin/qrs', { params: { user_id: pickedUser.id, limit: 1 } });
      if (data.qrs && data.qrs.length > 0) {
        toast.error(`El usuario ${pickedUser.email} ya tiene un QR vinculado.`);
        return;
      }
    } catch {
      /* Si falla la consulta previa, se continúa y el servidor responderá si hay conflicto */
    }

    setLinkBusy(true);
    try {
      await api.post('/admin/qrs/link', { qr_id: linkQr.id, user_id: pickedUser.id });
      toast.success(`QR vinculado a ${pickedUser.email}`);
      setLinkQr(null);
      setPickedUser(null);
      refreshAll();
    } catch (e) {
      toast.error(e?.response?.data?.error || 'No se pudo vincular el QR');
    } finally {
      setLinkBusy(false);
    }
  };

  /* Desvincular */
  const askUnlink = (qr) => { setDetailOpen(false); setUnlinkQr(qr); };
  const doUnlink = async () => {
    if (!unlinkQr) return;

    /* Validación previa para evitar conflictos 409 del servidor */
    if (!unlinkQr.user_id && !unlinkQr.user) {
      toast.error('Este QR no está vinculado a ningún usuario.');
      return;
    }
    if (unlinkQr.print_status === 'delivered') {
      toast.error('No se puede desvincular un QR ya entregado.');
      return;
    }

    setUnlinkBusy(true);
    try {
      await api.post('/admin/qrs/unlink', { qr_id: unlinkQr.id });
      toast.success('QR desvinculado');
      setUnlinkQr(null);
      refreshAll();
    } catch (e) {
      toast.error(e?.response?.data?.error || 'No se pudo desvincular el QR');
    } finally {
      setUnlinkBusy(false);
    }
  };

  /* Detalle */
  const openDetail = async (id) => {
    const reqId = ++detailReq.current;
    setDetail(null);
    setHistory([]);
    setDetailImage(null);
    setDetailLoading(true);
    setDetailOpen(true);
    try {
      const { data } = await api.get(`/admin/qrs/${id}`);
      if (reqId !== detailReq.current) return;
      setDetail(data.identifier || null);
      setHistory(data.history || []);
      try {
        const res = await api.get(`/admin/qrs/${id}/qr`, { responseType: 'blob' });
        if (reqId === detailReq.current) setDetailImage(URL.createObjectURL(new Blob([res.data], { type: 'image/png' })));
      } catch {
        if (reqId === detailReq.current) setDetailImage(null);
      }
    } catch (e) {
      if (reqId !== detailReq.current) return;
      toast.error(e?.response?.data?.error || 'No se pudo cargar el detalle');
      setDetailOpen(false);
    } finally {
      if (reqId === detailReq.current) setDetailLoading(false);
    }
  };

  const setPrintStatus = async (status) => {
    if (!detail || !status || status === detail.print_status) return;
    setPrintBusy(true);
    try {
      await api.post(`/admin/qrs/${detail.id}/print-status`, { print_status: status });
      toast.success(`Impresión: ${PRINT_STATUS[status][0]}`);
      setDetail((d) => (d ? { ...d, print_status: status } : d));
      refreshAll();
    } catch (e) {
      toast.error(e?.response?.data?.error || 'No se pudo actualizar el estado');
    } finally {
      setPrintBusy(false);
    }
  };

  /* Descargar QR individual (imagen real del código) */
  const downloadQr = async (qr) => {
    try {
      const res = await api.get(`/admin/qrs/${qr.id}/qr`, { responseType: 'blob' });
      saveBlob(new Blob([res.data], { type: 'image/png' }), `qr-emergencia-${qr.value}.png`);
      toast.success('QR descargado');
    } catch {
      toast.error('No se pudo descargar el QR');
    }
  };

  /* Exportar selección (pdf | csv | zip) */
  const exportAs = async (format) => {
    if (!selected.size) return;
    const count = selected.size;
    setExportBusy(true);
    setMenu(null);
    setLastExport(null);
    try {
      const qs = new URLSearchParams({
        ids: [...selected.keys()].join(','),
        format,
        size: stickerSize || '5x5',
        quantity: count,
      });
      if (stickerSize === 'custom') {
        if (stickerWidth) qs.set('width_mm', stickerWidth);
        if (stickerHeight) qs.set('height_mm', stickerHeight);
      }
      const fileName = `qrs-${new Date().toISOString().slice(0, 10)}.${format}`;
      await downloadBlob(`/admin/qrs/export/${format}?${qs.toString()}`, fileName);
      setLastExport({ format, count, fileName, ok: true });
      toast.success(`${count} QR exportados a ${format.toUpperCase()}`);
      clearSelection();
    } catch (e) {
      const msg = e?.response?.data?.error || 'No se pudo exportar';
      setLastExport({ format, count, fileName: null, ok: false, error: msg });
      toast.error(msg);
    } finally {
      setExportBusy(false);
    }
  };

  const s = stats || {};
  const busyAny = exportBusy || !!bulkBusy;
  const barBtn = 'focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40';
  const barGlass = `${barBtn} border border-white/20 bg-white/10 text-white hover:bg-white/20`;

  return (
    <div className="space-y-5">
      <PageTitle
        title="Códigos QR"
        actions={
          <div className="flex gap-2">
            <button type="button" onClick={refreshLocal} disabled={loading} className="btn-outline px-3.5 py-2 text-sm" aria-label="Actualizar">
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} aria-hidden="true" />
            </button>
            <button type="button" onClick={openCreate} className="btn-primary px-4 py-2 text-sm">
              <Plus size={16} aria-hidden="true" /> Crear QR
            </button>
          </div>
        }
      />

      {/* Resumen que también filtra */}
      <div role="group" aria-label="Filtrar por estado" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {VIEWS.map((v, i) => {
          const active = view === v.id;
          const Icon = v.icon;
          return (
            <button
              key={v.id}
              type="button"
              aria-pressed={active}
              onClick={() => pickView(v.id)}
              style={{ animationDelay: `${i * 50}ms` }}
              className={`focus-ring group relative overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 ${rise} ${
                active
                  ? 'border-transparent bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-glow'
                  : 'border-border bg-white hover:-translate-y-0.5 hover:border-brand-500/40 hover:shadow-soft'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-lg transition-transform duration-300 group-hover:scale-110 ${
                    active ? 'bg-white/20 text-white' : 'bg-brand-500/10 text-brand-500'
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                </span>
                {active && <Check size={16} className="text-white/80" aria-hidden="true" />}
              </div>
              <p className={`mt-3 text-2xl font-bold tracking-tight tabular-nums ${active ? 'text-white' : 'text-neutral-900'}`}>
                <CountUp value={v.count(s)} />
              </p>
              <p className={`mt-0.5 text-sm font-semibold ${active ? 'text-white' : 'text-neutral-900'}`}>{v.label}</p>
              <p className={`text-xs ${active ? 'text-white/70' : 'text-text-secondary'}`}>{v.hint}</p>
            </button>
          );
        })}
      </div>

      {/* Búsqueda y filtros */}
      <div className={`${panel} flex flex-col gap-3 p-3 shadow-soft sm:flex-row sm:items-center lg:p-4`}>
        <div className="relative flex-1" role="search">
          <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Buscar por código o correo del usuario"
            aria-label="Buscar códigos QR"
            className="input !pl-10 !pr-10"
          />
          {input && (
            <button
              type="button"
              onClick={() => setInput('')}
              aria-label="Borrar búsqueda"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-brand-50 hover:text-neutral-900"
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
        <select value={print} onChange={(e) => { setPrint(e.target.value); setPage(1); }} aria-label="Filtrar por impresión" className="input sm:!w-56">
          <option value="">Toda la impresión</option>
          {Object.entries(PRINT_STATUS).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
        </select>
        {hasFilters && (
          <button type="button" onClick={clearFilters} className="btn-ghost flex-none px-3 py-2 text-sm animate-fade-in">
            <X size={16} aria-hidden="true" /> Quitar filtros
          </button>
        )}
      </div>

      {error && (
        <div className="flex animate-fade-in items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50/60 p-4 text-sm text-rose-700" role="alert">
          <AlertTriangle size={18} className="flex-none" aria-hidden="true" />
          <span className="min-w-0 flex-1">{error}</span>
          <button type="button" onClick={refreshLocal} className="flex-none font-semibold underline underline-offset-2">Reintentar</button>
        </div>
      )}

      {loading && qrs.length === 0 && !error && (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Cargando códigos QR">
          {[0, 1, 2, 3, 4, 5].map((i) => <CardSkeleton key={i} />)}
        </ul>
      )}

      {!loading && !error && qrs.length === 0 && (
        <div className={`${panel} flex animate-fade-in flex-col items-center p-12 text-center`}>
          <span className="relative mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-500 animate-float">
            <span aria-hidden="true" className="absolute inset-0 rounded-2xl bg-brand-500/20 animate-pulse-ring" />
            <QrCode size={28} aria-hidden="true" />
          </span>
          <p className="text-base font-semibold text-neutral-900">{hasFilters ? 'Ningún QR coincide' : 'Aún no hay códigos QR'}</p>
          <p className="mt-1 max-w-xs text-sm text-text-secondary">
            {hasFilters ? 'Prueba con otra búsqueda o quita los filtros para ver todo el inventario.' : 'Crea el primero y quedará listo para vincular a un usuario.'}
          </p>
          {hasFilters ? (
            <button type="button" onClick={clearFilters} className="btn-outline mt-5 px-4 py-2 text-sm">
              <X size={16} aria-hidden="true" /> Quitar filtros
            </button>
          ) : (
            <button type="button" onClick={openCreate} className="btn-primary mt-5 px-4 py-2 text-sm">
              <Plus size={16} aria-hidden="true" /> Crear el primero
            </button>
          )}
        </div>
      )}

      {qrs.length > 0 && !error && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-xs text-text-secondary">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={allSelected}
                ref={(el) => { if (el) el.indeterminate = someSelected; }}
                onChange={toggleAll}
                className="h-4 w-4 cursor-pointer rounded border-brand-500 text-brand-500 focus:ring-0"
              />
              <span className="font-medium text-neutral-900">Seleccionar esta página</span>
              <span className="text-text-muted">({modifiable.length} editables · {qrs.length - modifiable.length} vinculados)</span>
            </label>
            <span aria-live="polite" className="flex items-center gap-2">
              {selected.size === 0 && <span className="hidden text-text-muted sm:inline">Marca QR para exportar o gestionar en lote ·</span>}
              <span><span className="font-semibold text-neutral-900">{pagination.total}</span> {pagination.total === 1 ? 'código' : 'códigos'}</span>
            </span>
          </div>

          {/* Indicador de recarga sin tapar el contenido */}
          <div className="-my-2 h-0.5 overflow-hidden rounded-full" aria-hidden="true">
            {loading && <div className="h-full w-full animate-pulse rounded-full bg-brand-500/70" />}
          </div>

          <ul className={`grid gap-4 transition-opacity duration-200 sm:grid-cols-2 xl:grid-cols-3 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
            {qrs.map((qr, i) => (
              <QrCard
                key={qr.id}
                qr={qr}
                index={i}
                selected={selected.has(qr.id)}
                busy={rowBusy?.id === qr.id ? rowBusy.action : null}
                onSelect={() => toggleOne(qr)}
                onOpen={() => openDetail(qr.id)}
                onLink={() => openLink(qr)}
                onUnlink={() => askUnlink(qr)}
                onCopy={() => copy(publicUrl(qr.value), 'Enlace copiado')}
                onDownload={() => downloadQr(qr)}
                onSticker={() => openStickerExport(qr)}
                onAction={(kind) => runRow(qr, kind)}
                onDelete={() => setDeleteTarget([qr])}
              />
            ))}
          </ul>

          {pagination.pages > 1 && (
            <nav className="flex items-center justify-center gap-3 text-xs text-text-secondary" aria-label="Paginación">
              <button type="button" disabled={page <= 1} onClick={() => goPage(Math.max(1, page - 1))} className="btn-outline px-3 py-2 text-sm">
                <ChevronLeft size={16} aria-hidden="true" /> Anterior
              </button>
              <span className="min-w-20 text-center font-medium">Página {page} de {pagination.pages}</span>
              <button type="button" disabled={page >= pagination.pages} onClick={() => goPage(Math.min(pagination.pages, page + 1))} className="btn-outline px-3 py-2 text-sm">
                Siguiente <ChevronRight size={16} aria-hidden="true" />
              </button>
            </nav>
          )}
        </>
      )}

      {/* ───────── Barra de acciones en lote ───────── */}
      {selected.size > 0 && (
        <div
          ref={barRef}
          className="sticky bottom-4 z-30 flex animate-slide-up flex-col gap-3 rounded-2xl border border-white/10 bg-brand-900/95 p-3 text-white shadow-card backdrop-blur lg:flex-row lg:items-center lg:justify-between"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-9 min-w-9 items-center justify-center rounded-xl bg-white/15 px-2 text-sm font-bold tabular-nums">
              {selected.size}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="text-sm font-semibold">{selected.size === 1 ? 'QR seleccionado' : 'QR seleccionados'}</p>
              <p className="text-[11px] text-white/60">
                {modifiablePicked.length} editables{linkedCount > 0 ? ` · ${linkedCount} vinculados (solo exportar)` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={clearSelection}
              className="focus-ring ml-auto inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-white/70 transition-colors hover:bg-white/10 hover:text-white lg:ml-1"
            >
              <X size={14} aria-hidden="true" /> Quitar
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Exportar */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu(menu === 'export' ? null : 'export')}
                disabled={busyAny}
                className={barGlass}
                aria-label="Exportar"
                aria-haspopup="true"
                aria-expanded={menu === 'export'}
              >
                {exportBusy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Download size={14} aria-hidden="true" />}
                <span className="hidden sm:inline">Exportar</span>
                <ChevronDown size={12} className={`transition-transform ${menu === 'export' ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>

              {menu === 'export' && (
                <div className="absolute bottom-full right-0 z-40 mb-2 w-72 animate-fade-in rounded-2xl border border-border bg-white p-2 text-neutral-900 shadow-card lg:right-auto lg:left-0">
                  <p className="px-2 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted">Formato</p>
                  {EXPORT_FORMATS.map((f) => {
                    const FIcon = f.icon;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => exportAs(f.id)}
                        disabled={exportBusy}
                        className="focus-ring flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-brand-50 disabled:opacity-60"
                      >
                        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                          <FIcon size={15} aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">{f.label}</span>
                          <span className="block text-xs text-text-secondary">{f.desc}</span>
                        </span>
                      </button>
                    );
                  })}
                  {picked.length === 1 && (
                    <button
                      type="button"
                      onClick={() => { setMenu(null); downloadQr(picked[0]); }}
                      className="focus-ring flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-brand-50"
                    >
                      <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                        <ImageIcon size={15} aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">PNG</span>
                        <span className="block text-xs text-text-secondary">Imagen del código QR</span>
                      </span>
                    </button>
                  )}

                  <div className="mt-1 border-t border-border px-2 pb-1.5 pt-2.5">
                    <label htmlFor="sticker-size" className="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                      Tamaño del sticker
                    </label>
                    <select
                      id="sticker-size"
                      value={stickerSize}
                      onChange={(e) => setStickerSize(e.target.value)}
                      className="input mt-1 !py-1.5 !text-xs"
                    >
                      <option value="5x5">5×5 cm</option>
                      <option value="50x100">50×100 cm</option>
                      <option value="100x100">100×100 cm</option>
                      <option value="custom">Personalizado</option>
                    </select>
                    {stickerSize === 'custom' && (
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          value={stickerWidth}
                          onChange={(e) => setStickerWidth(e.target.value)}
                          placeholder="Ancho mm"
                          aria-label="Ancho del sticker en mm"
                          className="input !py-1.5 !text-xs"
                        />
                        <span className="text-xs text-text-secondary">×</span>
                        <input
                          type="number"
                          min={1}
                          value={stickerHeight}
                          onChange={(e) => setStickerHeight(e.target.value)}
                          placeholder="Alto mm"
                          aria-label="Alto del sticker en mm"
                          className="input !py-1.5 !text-xs"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Acción destacada */}
            <button
              type="button"
              onClick={() => setStickerBulkExportOpen(true)}
              disabled={busyAny}
              className={`${barBtn} bg-white text-brand-700 shadow-soft hover:bg-brand-50`}
              aria-label={`Stickers PDF (${selected.size})`}
            >
              <QrCode size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Stickers PDF ({selected.size})</span>
            </button>

            {/* Asignar diseño */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu(menu === 'design' ? null : 'design')}
                disabled={busyAny || !modifiablePicked.length}
                className={barGlass}
                aria-label="Asignar diseño"
                aria-haspopup="true"
                aria-expanded={menu === 'design'}
                title={modifiablePicked.length ? 'Asignar diseño a los QR editables' : 'Los QR vinculados no se pueden modificar'}
              >
                {bulkBusy === 'design' ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Palette size={14} aria-hidden="true" />}
                <span className="hidden sm:inline">Diseño</span>
                <ChevronDown size={12} className={`transition-transform ${menu === 'design' ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>

              {menu === 'design' && (
                <div className="absolute bottom-full right-0 z-40 mb-2 w-64 animate-fade-in rounded-2xl border border-border bg-white p-2 text-neutral-900 shadow-card lg:right-auto lg:left-0">
                  <p className="px-2 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                    Asignar a {modifiablePicked.length} {modifiablePicked.length === 1 ? 'QR' : 'QR'}
                  </p>
                  <div className="custom-scrollbar max-h-56 overflow-y-auto">
                    {designsLoading && (
                      <p className="flex items-center gap-2 px-2 py-3 text-xs text-text-secondary">
                        <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Cargando diseños…
                      </p>
                    )}
                    {!designsLoading && designs.length === 0 && (
                      <p className="px-2 py-3 text-xs text-text-secondary">No hay diseños disponibles.</p>
                    )}
                    {!designsLoading && designs.filter((d) => d.is_available !== false).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => doSetDesign(d.id)}
                        className="focus-ring flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-brand-50"
                      >
                        {d.image_url ? (
                          <img src={d.image_url} alt="" className="h-8 w-8 flex-none rounded-lg border border-border object-cover" />
                        ) : (
                          <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                            <Palette size={15} aria-hidden="true" />
                          </span>
                        )}
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">{d.name}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => doSetDesign(null)}
                    className="focus-ring mt-1 flex w-full items-center gap-3 rounded-xl border-t border-border px-2 pb-2 pt-3 text-left text-sm text-text-secondary transition-colors hover:text-rose-700"
                  >
                    <X size={15} aria-hidden="true" /> Quitar diseño
                  </button>
                </div>
              )}
            </div>

            <Divider />

            <button type="button" onClick={() => runBulk('activate', activatable)} disabled={busyAny || !activatable.length} className={`${barBtn} border border-emerald-300/40 bg-emerald-900/40 text-emerald-200 hover:bg-emerald-900/70`} aria-label="Activar">
              {bulkBusy === 'activate' ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Power size={14} aria-hidden="true" />}
              <span className="hidden sm:inline">Activar{activatable.length ? ` (${activatable.length})` : ''}</span>
            </button>
            <button type="button" onClick={() => runBulk('deactivate', deactivatable)} disabled={busyAny || !deactivatable.length} className={`${barBtn} border border-amber-300/40 bg-amber-900/40 text-amber-200 hover:bg-amber-900/70`} aria-label="Desactivar">
              {bulkBusy === 'deactivate' ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <PowerOff size={14} aria-hidden="true" />}
              <span className="hidden sm:inline">Desactivar{deactivatable.length ? ` (${deactivatable.length})` : ''}</span>
            </button>

            <Divider />

            <button type="button" onClick={() => setDeleteTarget(deletable)} disabled={busyAny || !deletable.length} className={`${barBtn} border border-rose-300/40 bg-rose-900/40 text-rose-200 hover:bg-rose-900/70`} aria-label="Eliminar">
              <Trash2 size={14} aria-hidden="true" />
              <span className="hidden sm:inline">Eliminar{deletable.length ? ` (${deletable.length})` : ''}</span>
            </button>
          </div>
        </div>
      )}

      {/* ───────── Resumen de exportación ───────── */}
      {lastExport && (
        <div
          role="status"
          className={`flex animate-fade-in items-center gap-3 rounded-2xl border p-4 ${
            lastExport.ok ? 'border-emerald-200 bg-emerald-50/60' : 'border-rose-200 bg-rose-50/60'
          }`}
        >
          {lastExport.ok
            ? <CheckCircle2 size={18} className="flex-none text-emerald-600" aria-hidden="true" />
            : <AlertTriangle size={18} className="flex-none text-rose-600" aria-hidden="true" />}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-neutral-900">{lastExport.ok ? 'Exportación completada' : 'Exportación fallida'}</p>
            <p className="truncate text-xs text-text-secondary">
              {lastExport.count} QR • {lastExport.format.toUpperCase()}{lastExport.fileName ? ` • ${lastExport.fileName}` : ''}{lastExport.error ? ` — ${lastExport.error}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setLastExport(null)}
            aria-label="Cerrar aviso"
            className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-white hover:text-neutral-900"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* ───────── Detalle ───────── */}
      <Modal isOpen={detailOpen} onClose={() => setDetailOpen(false)} title="Detalle del QR" size="lg">
        {detailLoading ? (
          <div className="flex h-56 items-center justify-center"><Loader2 size={24} className="animate-spin text-text-secondary" aria-label="Cargando" /></div>
        ) : !detail ? (
          <p className="py-10 text-center text-sm text-rose-700">No se encontró el código QR.</p>
        ) : (
          <div className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-[11rem_1fr]">
              <div className="mx-auto flex h-44 w-44 items-center justify-center rounded-2xl border border-border bg-gradient-to-br from-white to-brand-50 shadow-soft sm:mx-0">
                {detailImage
                  ? <img src={detailImage} alt={`QR ${detail.value}`} className="h-40 w-40 animate-fade-in" />
                  : <QrCode size={48} className="text-neutral-200" aria-hidden="true" />}
              </div>

              <dl className="grid content-start gap-x-4 gap-y-3 sm:grid-cols-2">
                <Field label="Identificador" wide><span className="break-all font-mono text-xs">{detail.value}</span></Field>
                <Field label="Estado"><StatusBadge map={QR_STATUS} value={detail.status} /></Field>
                <Field label="Impresión">
                  <select
                    value={detail.print_status || ''}
                    disabled={printBusy}
                    onChange={(e) => setPrintStatus(e.target.value)}
                    aria-label="Estado de impresión"
                    className="input !py-1.5 !text-base disabled:opacity-60 sm:!text-xs"
                  >
                    {Object.entries(PRINT_STATUS).map(([id, [label]]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                </Field>
                <Field label="Usuario">
                  {detail.user?.email ? (
                    <Link to={`/admin/usuarios?q=${encodeURIComponent(detail.user.email)}`} className="break-all text-brand-600 underline-offset-2 hover:underline">
                      {detail.user.email}
                    </Link>
                  ) : <span className="text-amber-700">Sin asignar</span>}
                </Field>
                <Field label="Pedido">{detail.order?.order_number || '—'}</Field>
                <Field label="Diseño">{detail.order?.design_name || '—'}</Field>
                <Field label="Creado">{fmtDate(detail.created_at)}</Field>
                <Field label="Activado">{fmtDate(detail.activation_at)}</Field>
              </dl>
            </div>

            <div>
              <p className="mb-1.5 text-xs text-text-secondary">Enlace público permanente</p>
              <div className="flex gap-2">
                <input readOnly value={publicUrl(detail.value)} onFocus={(e) => e.target.select()} className="input min-w-0 flex-1 !text-xs font-mono" aria-label="Enlace público" />
                <button type="button" onClick={() => copy(publicUrl(detail.value), 'Enlace copiado')} className="btn-outline flex-none px-3 py-2 text-xs">
                  <Copy size={14} aria-hidden="true" /> Copiar
                </button>
                <a href={publicUrl(detail.value)} target="_blank" rel="noopener noreferrer" className="btn-outline flex-none px-3 py-2 text-xs">
                  <ExternalLink size={14} aria-hidden="true" /> Abrir
                </a>
              </div>
            </div>

            {/* Historial de movimientos */}
            <div className="rounded-xl border border-border bg-neutral-50/60 p-3">
              <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-text-secondary">
                <History size={13} aria-hidden="true" /> Historial
              </p>
              {history.length === 0 ? (
                <p className="text-xs text-text-secondary">Sin movimientos registrados.</p>
              ) : (
                <ol className="custom-scrollbar max-h-44 overflow-y-auto pr-1">
                  {history.map((h, i) => (
                    <li key={h.id} className="relative flex gap-3 pb-3 last:pb-0">
                      {i < history.length - 1 && <span aria-hidden="true" className="absolute left-[5px] top-3 h-full w-px bg-border" />}
                      <span aria-hidden="true" className="relative mt-1 h-[11px] w-[11px] flex-none rounded-full border-2 border-brand-500 bg-white" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-neutral-900">{historyLabel(h)}</p>
                        <p className="text-xs text-text-secondary">{fmtDate(h.created_at)}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="flex flex-wrap justify-between gap-3 border-t border-border pt-4">
              <div className="flex gap-2">
                <button type="button" onClick={() => downloadQr(detail)} className="btn-outline px-3 py-2 text-xs">
                  <Download size={14} aria-hidden="true" /> Descargar QR
                </button>
                <button type="button" onClick={() => openStickerExport(detail)} className="btn-outline px-3 py-2 text-xs">
                  <ImageIcon size={14} aria-hidden="true" /> Sticker
                </button>
              </div>
              {detail.user ? (
                <button type="button" onClick={() => askUnlink(detail)} className="btn-outline px-4 py-2 text-sm !text-rose-700 hover:!bg-rose-50">
                  <Unlink size={16} aria-hidden="true" /> Desvincular
                </button>
              ) : (
                <button type="button" onClick={() => openLink(detail)} className="btn-primary px-4 py-2 text-sm">
                  <Link2 size={16} aria-hidden="true" /> Vincular a un usuario
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* ───────── Crear ───────── */}
      <Modal isOpen={createOpen} onClose={closeCreate} title={created ? 'QR creado' : 'Crear QR'}>
        {created ? (
          <div className="space-y-5 text-center">
            <span className="relative mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 ring-8 ring-emerald-50">
              <span aria-hidden="true" className="absolute inset-0 rounded-full bg-emerald-500/30 animate-pulse-ring" />
              <CheckCircle2 size={28} aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm text-text-secondary">Está sin asignar. Puedes vincularlo ahora o más tarde.</p>
              <p className="mt-2 break-all font-mono text-sm font-semibold text-neutral-900">{created.value}</p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button type="button" onClick={() => openLink(created)} className="btn-primary px-4 py-2 text-sm">
                <Link2 size={16} aria-hidden="true" /> Vincular ahora
              </button>
              <button type="button" onClick={() => copy(publicUrl(created.value), 'Enlace copiado')} className="btn-outline px-4 py-2 text-sm">
                <Copy size={16} aria-hidden="true" /> Copiar enlace
              </button>
              <button type="button" onClick={() => { setCreated(null); setCreateQty(1); }} className="btn-ghost px-4 py-2 text-sm">Crear otro</button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <label htmlFor="create-qty" className="mb-2 block text-sm font-medium text-neutral-900">¿Cuántos QR quieres crear?</label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => bumpQty(-1)}
                  disabled={createBusy || Number(createQty) <= 1}
                  aria-label="Disminuir cantidad"
                  className="btn-outline h-10 w-10 flex-none !p-0"
                >
                  <Minus size={16} aria-hidden="true" />
                </button>
                <input
                  id="create-qty"
                  type="number"
                  min={1}
                  max={100}
                  value={createQty}
                  onChange={(e) => setCreateQty(e.target.value)}
                  disabled={createBusy}
                  className="input !w-24 text-center text-lg font-semibold"
                />
                <button
                  type="button"
                  onClick={() => bumpQty(1)}
                  disabled={createBusy || Number(createQty) >= 100}
                  aria-label="Aumentar cantidad"
                  className="btn-outline h-10 w-10 flex-none !p-0"
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {[1, 5, 10, 25, 50, 100].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setCreateQty(n)}
                    disabled={createBusy}
                    className={`focus-ring rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      Number(createQty) === n ? 'border-brand-500 bg-brand-500 text-white' : 'border-border bg-white text-text-secondary hover:border-brand-500/50 hover:text-brand-600'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs text-text-secondary">Máximo 100. Se crean sin asignar y los vinculas después.</p>
            </div>

            {createBusy && (
              <div className="animate-fade-in" role="status">
                <div className="h-1.5 overflow-hidden rounded-full bg-brand-100">
                  <div
                    className="h-full rounded-full bg-brand-500 transition-all duration-300"
                    style={{ width: `${Math.round((createDone / Math.max(1, Math.min(100, Number(createQty) || 1))) * 100)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-text-secondary">Creando {createDone} de {Math.min(100, Number(createQty) || 1)}…</p>
              </div>
            )}

            <div className="flex justify-end gap-3">
              <button type="button" onClick={closeCreate} disabled={createBusy} className="btn-ghost px-4 py-2 text-sm">Cancelar</button>
              <button type="button" onClick={doCreate} disabled={createBusy} className="btn-primary px-4 py-2 text-sm">
                {createBusy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />}
                {createBusy ? 'Creando…' : `Crear ${Math.min(100, Math.max(1, Number(createQty) || 1))} QR`}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ───────── Vincular ───────── */}
      <Modal isOpen={!!linkQr} onClose={closeLink} title="Vincular a un usuario">
        {linkQr && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-border bg-brand-50/50 p-3">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-white text-brand-600 shadow-sm">
                <QrCode size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-text-secondary">QR a vincular</p>
                <p className="break-all font-mono text-sm font-semibold text-neutral-900">{linkQr.value}</p>
              </div>
            </div>

            <div>
              <label htmlFor="link-search" className="mb-1.5 block text-sm font-medium text-neutral-900">Usuario</label>
              <div className="relative">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" aria-hidden="true" />
                <input
                  id="link-search"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Buscar por correo"
                  className="input !pl-9"
                  autoComplete="off"
                />
              </div>
              <ul className="custom-scrollbar mt-2 max-h-52 divide-y divide-border overflow-y-auto rounded-xl border border-border" aria-label="Resultados">
                {usersLoading && <li className="flex items-center gap-2 p-3 text-xs text-text-secondary"><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Buscando…</li>}
                {!usersLoading && users.length === 0 && <li className="p-3 text-xs text-text-secondary">No hay usuarios con ese correo.</li>}
                {!usersLoading && users.map((u) => {
                  const on = pickedUser?.id === u.id;
                  return (
                    <li key={u.id}>
                      <button
                        type="button"
                        onClick={() => setPickedUser(u)}
                        aria-pressed={on}
                        className={`focus-ring flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm transition-colors ${on ? 'bg-brand-500/10' : 'hover:bg-brand-50'}`}
                      >
                        <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand-500/10 text-xs font-bold text-brand-500">
                          {(u.email || '?').charAt(0).toUpperCase()}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-neutral-900">{u.email}</span>
                        {on && <CheckCircle2 size={16} className="flex-none text-brand-500" aria-hidden="true" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-1.5 text-xs text-text-secondary">Solo aparecen usuarios sin un QR vigente.</p>
            </div>

            <div className="flex justify-end gap-3">
              <button type="button" onClick={closeLink} disabled={linkBusy} className="btn-ghost px-4 py-2 text-sm">Cancelar</button>
              <button type="button" onClick={doLink} disabled={linkBusy || !pickedUser} className="btn-primary px-4 py-2 text-sm">
                {linkBusy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <User size={16} aria-hidden="true" />}
                {pickedUser ? 'Vincular a este usuario' : 'Elige un usuario'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ───────── Desvincular ───────── */}
      <Modal isOpen={!!unlinkQr} onClose={() => (unlinkBusy ? null : setUnlinkQr(null))} title="Desvincular QR">
        {unlinkQr && (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-amber-800">
              <AlertTriangle size={18} className="mt-0.5 flex-none" aria-hidden="true" />
              <p className="text-sm leading-relaxed">
                El QR <span className="break-all font-mono font-semibold">{unlinkQr.value}</span> dejará de estar asociado
                a <span className="font-semibold">{unlinkQr.user?.email || 'su usuario'}</span> y quedará desactivado.
              </p>
            </div>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setUnlinkQr(null)} disabled={unlinkBusy} className="btn-ghost px-4 py-2 text-sm">Cancelar</button>
              <button type="button" onClick={doUnlink} disabled={unlinkBusy} className="btn-danger px-4 py-2 text-sm">
                {unlinkBusy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                Desvincular
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ───────── Eliminar (individual o en lote) ───────── */}
      <Modal isOpen={!!deleteTarget} onClose={() => (bulkBusy === 'delete' ? null : setDeleteTarget(null))} title="Eliminar QR">
        {deleteTarget && (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-rose-700">
              <AlertTriangle size={18} className="mt-0.5 flex-none" aria-hidden="true" />
              <p className="text-sm leading-relaxed">
                Se eliminará de forma permanente{' '}
                {deleteTarget.length === 1
                  ? <>el código QR <span className="break-all font-mono font-semibold">{deleteTarget[0].value}</span></>
                  : <span className="font-semibold">{deleteTarget.length} códigos QR</span>}
                . Esta acción no se puede deshacer.
              </p>
            </div>
            {deleteTarget.length > 1 && (
              <ul className="custom-scrollbar flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                {deleteTarget.map((x) => (
                  <li key={x.id} className="rounded-md border border-border bg-neutral-50 px-2 py-0.5 font-mono text-[11px] text-text-secondary">
                    {x.value.slice(-8)}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setDeleteTarget(null)} disabled={bulkBusy === 'delete'} className="btn-ghost px-4 py-2 text-sm">Cancelar</button>
              <button type="button" onClick={confirmDelete} disabled={bulkBusy === 'delete'} className="btn-danger px-4 py-2 text-sm">
                {bulkBusy === 'delete' && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                {bulkBusy === 'delete' ? 'Eliminando…' : 'Eliminar'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ───────── Exportar sticker ───────── */}
      <StickerExportModal
        isOpen={stickerExportOpen}
        onClose={() => setStickerExportOpen(false)}
        qr={stickerExportQr}
      />

      {/* ───────── Exportar stickers en lote (PDF) ───────── */}
      <StickerBulkExportModal
        isOpen={stickerBulkExportOpen}
        onClose={() => setStickerBulkExportOpen(false)}
        qrs={[...selected.values()]}
        format="pdf"
      />
    </div>
  );
};

export default AdminQrInventory;