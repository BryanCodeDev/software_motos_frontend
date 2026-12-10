import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Loader2, QrCode, Archive, ChevronLeft, ArrowRight } from 'lucide-react';
import api from '../api/client';
import Modal from './Modal';
import { useToast } from './useToast';

const MM_TO_PT = 2.834645669;
const STICKER_MM = 50;
const GAP_MM_DEFAULT = 3;
const MAX_QR_PER_PAGE = 5;

const MATERIAL_FORMATS = {
  full: { label: 'Metro completo', w: 1000, h: 1000 },
  half: { label: 'Medio metro', w: 1000, h: 500 },
  custom: { label: 'Personalizado', w: 1000, h: 500 },
};

const LAMINATE_OPTIONS = {
  none: 'Sin laminar',
  matte: 'Laminado mate',
  glossy: 'Laminado brillante',
};

const CUT_OPTIONS = {
  none: 'Sin corte',
  die: 'Troquel',
  precise: 'Precorte',
};

const designColor = (designId) => {
  const hues = ['#f0fdf4', '#eff6ff', '#fdf2f8', '#fffbeb', '#fce7f3', '#fefce8', '#f1f5f9', '#fef2f2'];
  let h = 0;
  for (let i = 0; i < String(designId).length; i++) {
    h = ((h << 5) - h + String(designId).charCodeAt(i)) | 0;
  }
  return hues[Math.abs(h) % hues.length];
};

const loadImage = (src) => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });
};

export const StickerBulkExportModal = ({ isOpen, onClose, qrs }) => {
  const toast = useToast();
  const [step, setStep] = useState('summary');
  const [config, setConfig] = useState({
    materialFormat: 'full',
    materialWidthMm: '',
    materialHeightMm: '',
    gapMm: GAP_MM_DEFAULT,
    marginMm: 12,
    laminate: 'none',
    cut: 'die',
  });
  const [previewUrls, setPreviewUrls] = useState([]);
  const [downloadUrls, setDownloadUrls] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const prevPreviews = useRef([]);

  const revokePreviews = useCallback(() => {
    prevPreviews.current.forEach((u) => { if (u && u.startsWith('blob:')) window.URL.revokeObjectURL(u); });
    prevPreviews.current = [];
  }, []);

  const designGroups = useMemo(() => {
    if (!qrs || qrs.length === 0) return [];
    const groups = {};
    const order = [];
    for (const qr of qrs) {
      const did = qr.identifier_design_id || qr.design_id;
      if (!did) continue;
      if (!groups[did]) {
        groups[did] = { design_id: Number(did), design_name: qr.design_name || 'Sin diseño', qrs: [], color: designColor(did) };
        order.push(did);
      }
      groups[did].qrs.push(qr);
    }
    return order.map((did) => groups[did]);
  }, [qrs]);

  useEffect(() => () => { revokePreviews(); }, [revokePreviews]);

  const totalQrs = useMemo(() => designGroups.reduce((s, g) => s + g.qrs.length, 0), [designGroups]);
  const totalStickers = useMemo(() => totalQrs * 2, [totalQrs]);
  const totalPages = useMemo(() => designGroups.reduce((s, g) => s + Math.ceil(g.qrs.length / MAX_QR_PER_PAGE), 0), [designGroups]);

  const pageSize = useMemo(() => {
    const mf = MATERIAL_FORMATS[config.materialFormat];
    if (config.materialFormat === 'custom') {
      return { w: parseFloat(config.materialWidthMm) || 1000, h: parseFloat(config.materialHeightMm) || 500 };
    }
    return { w: mf.w, h: mf.h };
  }, [config.materialFormat, config.materialWidthMm, config.materialHeightMm]);

  const generatePreview = useCallback(async () => {
    if (designGroups.length === 0) return;
    setBusy(true);
    setError(null);
    revokePreviews();
    const urls = [];
    try {
      for (const group of designGroups) {
        const mf = MATERIAL_FORMATS[config.materialFormat];
        const pw = config.materialFormat === 'custom' ? (parseFloat(config.materialWidthMm) || 1000) : mf.w;
        const ph = config.materialFormat === 'custom' ? (parseFloat(config.materialHeightMm) || 500) : mf.h;
        const gap = config.gapMm;
        const margin = config.marginMm;

        const usableW = pw - 2 * margin;
        const usableH = ph - 2 * margin;
        const stickerW = STICKER_MM;
        const stickerH = STICKER_MM;
        const colPitch = stickerW + gap;
        const rowPitch = stickerH + gap;
        const maxCols = Math.max(1, Math.floor((usableW + gap) / colPitch));
        const maxRows = Math.max(1, Math.floor((usableH + gap) / rowPitch));

        const stickers = [];
        for (const qr of group.qrs) {
          stickers.push({ qr, copy: 1 });
          stickers.push({ qr, copy: 2 });
        }

        const pages = [];
        let currentPage = [];
        let currentQrCount = 0;
        for (let i = 0; i < stickers.length; i += 2) {
          if (currentQrCount >= MAX_QR_PER_PAGE) {
            pages.push(currentPage);
            currentPage = [];
            currentQrCount = 0;
          }
          currentPage.push(stickers[i], stickers[i + 1]);
          currentQrCount += 1;
        }
        if (currentPage.length > 0) pages.push(currentPage);

        const scale = 4; // px por mm para vista previa
        const canvasW = pw * scale;
        const canvasH = ph * scale;
        const canvas = document.createElement('canvas');
        canvas.width = canvasW;
        canvas.height = canvasH;
        const g = canvas.getContext('2d');

        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, canvasW, canvasH);

        // Margen visual
        g.strokeStyle = '#cccccc';
        g.lineWidth = 2;
        g.strokeRect(margin * scale, margin * scale, usableW * scale, usableH * scale);

        // Nota técnica
        g.fillStyle = '#666666';
        g.font = '14px sans-serif';
        g.fillText('IMPRIMIR AL 100 % — NO AJUSTAR A PÁGINA', margin * scale, (margin / 2) * scale);

        for (let p = 0; p < pages.length; p++) {
          const pageStickers = pages[p];
          const offsetY = p * (ph * scale * 0.95);
          const effectiveCols = Math.min(maxCols, Math.ceil(Math.sqrt(pageStickers.length)));
          const effectiveRows = Math.ceil(pageStickers.length / effectiveCols);

          let idx = 0;
          for (let r = 0; r < effectiveRows && idx < pageStickers.length; r++) {
            for (let c = 0; c < effectiveCols && idx < pageStickers.length; c++) {
              const sticker = pageStickers[idx];
              const x = margin * scale + c * colPitch * scale;
              const y = offsetY + margin * scale + r * rowPitch * scale;

              // Fondo del diseño
              g.fillStyle = group.color;
              g.fillRect(x, y, stickerW * scale, stickerH * scale);

              // Código QR
              try {
                const qrDataUrl = await QRCode.toDataURL(sticker.qr.value, { width: 400, margin: 2 });
                const qrImg = await loadImage(qrDataUrl);
                const qrSize = Math.min(stickerW, stickerH) * 0.6 * scale;
                g.drawImage(qrImg, x + (stickerW * scale - qrSize) / 2, y + (stickerH * scale - qrSize) / 2, qrSize, qrSize);
              } catch {
                g.fillStyle = '#ffffff';
                g.fillRect(x + 5 * scale, y + 5 * scale, (stickerW - 10) * scale, (stickerH - 10) * scale);
              }

              // Línea de corte
              if (config.cut !== 'none') {
                g.strokeStyle = config.cut === 'die' ? '#ff0000' : '#0000ff';
                g.lineWidth = 1;
                g.strokeRect(x, y, stickerW * scale, stickerH * scale);
              }

              idx += 1;
            }
          }

          // Etiqueta de página
          g.fillStyle = '#999999';
          g.font = '12px sans-serif';
          g.fillText(`Página ${p + 1} de ${pages.length} — ${group.design_name}`, margin * scale, offsetY + ph * scale - 10);
        }

        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (blob) {
          const url = URL.createObjectURL(blob);
          urls.push(url);
          prevPreviews.current.push(url);
        }
      }
      setPreviewUrls(urls);
    } catch (err) {
      setError(err.message || 'No se pudo generar la vista previa');
    } finally {
      setBusy(false);
    }
  }, [designGroups, config, revokePreviews]);

  const goToPreview = useCallback(async () => {
    await generatePreview();
    setStep('preview');
  }, [generatePreview]);

  useEffect(() => () => { revokePreviews(); }, [revokePreviews]);

  const exportStickers = async () => {
    if (totalQrs === 0) return;
    setBusy(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        ids: designGroups.flatMap((g) => g.qrs.map((q) => q.id)).join(','),
        format: 'pdf',
        export_type: 'stickers',
        material_format: config.materialFormat,
        material_width_mm: config.materialWidthMm || '',
        material_height_mm: config.materialHeightMm || '',
        gap_mm: config.gapMm,
        margin_mm: config.marginMm,
        laminate: config.laminate,
        cut: config.cut,
      });
      const res = await api.get(`/admin/qrs/export/pdf?${params.toString()}`, { responseType: 'blob' });
      const blob = res.data;
      const url = URL.createObjectURL(blob);
      setDownloadUrls([url]);
      setStep('result');
      toast.success(`${totalStickers} sticker${totalStickers !== 1 ? 's' : ''} listos para descargar`);
    } catch (err) {
      let msg = 'No se pudo generar el PDF';
      try {
        const data = err.response?.data;
        if (data instanceof Blob) {
          const text = await data.text();
          const json = JSON.parse(text);
          msg = json.error || msg;
        } else if (data && data.error) {
          msg = data.error;
        } else if (err.message) {
          msg = err.message;
        }
      } catch {
        // No se pudo parsear el error, se usa mensaje predeterminado
      }
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const downloadFile = (url, fileName) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const fmtMm = (v) => `${v} mm`;
  const fmtCount = (n) => `${n}`;

  if (!isOpen) return null;

  const headerTitle = step === 'summary' ? 'Resumen de selección'
    : step === 'config' ? 'Configuración de impresión'
    : step === 'preview' ? 'Vista previa de plantillas'
    : 'Exportación finalizada';

  return createPortal(
    <div>
      <Modal
        isOpen={true}
        onClose={onClose}
        title={headerTitle}
        size="xl"
        footer={
          <div className="flex justify-end gap-3">
            {step !== 'summary' && (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 'config' ? 'summary' : s === 'preview' ? 'config' : 'result'))}
                disabled={busy}
                className="btn-ghost px-4 py-2.5 text-sm"
              >
                <ChevronLeft size={16} aria-hidden="true" /> Atrás
              </button>
            )}
            {step === 'summary' && (
              <button
                type="button"
                onClick={() => setStep('config')}
                disabled={busy || totalQrs === 0}
                className="btn-primary px-6 py-2.5 text-sm"
              >
                Configurar impresión <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
            {step === 'config' && (
              <button
                type="button"
                onClick={() => goToPreview()}
                disabled={busy || totalQrs === 0}
                className="btn-primary px-6 py-2.5 text-sm"
              >
                Vista previa <ArrowRight size={16} aria-hidden="true" />
              </button>
            )}
            {step === 'preview' && (
              <button
                type="button"
                onClick={exportStickers}
                disabled={busy || totalQrs === 0}
                className="btn-primary px-6 py-2.5 text-sm"
              >
                {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
                {busy ? 'Generando PDF…' : 'Generar PDF'}
              </button>
            )}
            {step === 'result' && (
              <>
                {downloadUrls.map((url, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => downloadFile(url, i === 0 ? `TUQR_STICKERS_IMPRESION.pdf` : `TUQR_STICKERS_IMPRESION_${i + 1}.pdf`)}
                    disabled={busy}
                    className="btn-primary px-6 py-2.5 text-sm"
                  >
                    <Download size={16} aria-hidden="true" /> Descargar PDF{downloadUrls.length > 1 ? ` (${i + 1})` : ''}
                  </button>
                ))}
                {downloadUrls.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const zipBlob = new Blob([]);
                      downloadFile(URL.createObjectURL(zipBlob), 'TUQR_STICKERS_IMPRESION.zip');
                    }}
                    disabled={busy}
                    className="btn-outline px-6 py-2.5 text-sm"
                  >
                    <Archive size={16} aria-hidden="true" /> Descargar todos (ZIP)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { setStep('summary'); setDownloadUrls([]); }}
                  className="btn-ghost px-4 py-2.5 text-sm"
                >
                  Nueva exportación
                </button>
              </>
            )}
            {step === 'result' && (
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="btn-ghost px-4 py-2.5 text-sm"
              >
                Cerrar
              </button>
            )}
          </div>
        }
      >
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-sm text-rose-700 mb-4">
            {error}
          </div>
        )}

        {/* ─── Paso 1: Resumen ─── */}
        {step === 'summary' && (
          <div className="space-y-5">
            <div className="rounded-xl border border-border bg-white p-5">
              <h3 className="text-sm font-semibold text-neutral-900 mb-3">QR seleccionados</h3>
              <p className="text-xs text-text-secondary">
                Se agruparán automáticamente por diseño. Cada QR generará dos stickers idénticos (5 × 5 cm).
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-4">
                <div className="rounded-xl border p-3 text-center">
                  <p className="text-2xl font-bold text-neutral-900">{totalQrs}</p>
                  <p className="text-xs text-text-secondary">QR seleccionados</p>
                </div>
                <div className="rounded-xl border p-3 text-center">
                  <p className="text-2xl font-bold text-neutral-900">{designGroups.length}</p>
                  <p className="text-xs text-text-secondary">Diseños diferentes</p>
                </div>
                <div className="rounded-xl border p-3 text-center">
                  <p className="text-2xl font-bold text-neutral-900">{totalStickers}</p>
                  <p className="text-xs text-text-secondary">Stickers totales (×2 cada QR)</p>
                </div>
                <div className="rounded-xl border p-3 text-center">
                  <p className="text-2xl font-bold text-neutral-900">{totalPages}</p>
                  <p className="text-xs text-text-secondary">Páginas estimadas</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-white p-5">
              <h3 className="text-sm font-semibold text-neutral-900 mb-3">Desglose por diseño</h3>
              <div className="space-y-3">
                {designGroups.map((g) => {
                  const pagesForGroup = Math.ceil(g.qrs.length / MAX_QR_PER_PAGE);
                  return (
                    <div key={g.design_id} className="flex items-center gap-4 p-3 rounded-lg border border-border/50">
                      <div className="w-10 h-10 rounded-lg flex-none" style={{ backgroundColor: g.color }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-neutral-900 truncate">{g.design_name}</p>
                        <p className="text-xs text-text-secondary">Diseño ID: {g.design_id}</p>
                      </div>
                      <div className="flex gap-2 text-xs">
                        <span className="font-semibold text-neutral-900">{g.qrs.length} QR</span>
                        <span className="font-semibold text-neutral-900">{g.qrs.length * 2} stickers</span>
                        <span className="font-semibold text-neutral-900">{pagesForGroup} página{pagesForGroup !== 1 ? 's' : ''}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-brand-100 bg-brand-50 p-4">
              <h4 className="text-sm font-semibold text-brand-800 mb-2">Especificaciones de producción</h4>
              <ul className="text-xs text-text-secondary space-y-1 list-disc list-inside">
                <li>Tamaño por sticker: 50 × 50 mm</li>
                <li>Separación entre stickers: 3 mm</li>
                <li>Máximo 5 QR por página (10 stickers físicos)</li>
                <li>Cada pareja de un mismo QR permanece en la misma página</li>
                <li>Diseños no se mezclan entre páginas</li>
                <li>Escala de impresión 1:1 (sin ajuste a página)</li>
              </ul>
            </div>
          </div>
        )}

        {/* ─── Paso 2: Configuración ─── */}
        {step === 'config' && (
          <div className="space-y-5">
            <div className="rounded-xl border border-border bg-white p-5">
              <h3 className="text-sm font-semibold text-neutral-900 mb-3">Formato del material</h3>
              <p className="text-xs text-text-secondary mb-4">Seleccione el tamaño de la hoja de impresión que recibirá el proveedor.</p>
              <div className="grid gap-3 sm:grid-cols-3">
                {Object.entries(MATERIAL_FORMATS).map(([key, fmt]) => {
                  const selected = config.materialFormat === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, materialFormat: key, materialWidthMm: '', materialHeightMm: '' }))}
                      aria-pressed={selected}
                      className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-left transition-colors ${
                        selected
                          ? 'border-brand-500 bg-brand-50/50'
                          : 'border-border bg-white hover:border-brand-500/40 hover:cursor-pointer'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-lg flex-none border border-border flex items-center justify-center mb-2" style={{ backgroundColor: '#f3f4f6' }}>
                        <QrCode size={14} aria-hidden="true" />
                      </div>
                      <p className="text-sm font-medium text-neutral-900">{fmt.label}</p>
                      <p className="text-xs text-text-secondary">{fmt.w} × {fmt.h} mm</p>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setConfig((c) => ({ ...c, materialFormat: 'custom' }))}
                  aria-pressed={config.materialFormat === 'custom'}
                  className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-left transition-colors ${
                    config.materialFormat === 'custom'
                      ? 'border-brand-500 bg-brand-50/50'
                      : 'border-border bg-white hover:border-brand-500/40 hover:cursor-pointer'
                  }`}
                >
                  <div className="w-12 h-12 rounded-lg flex-none border border-border flex items-center justify-center mb-2" style={{ backgroundColor: '#f3f4f6' }}>
                    <QrCode size={14} aria-hidden="true" />
                  </div>
                  <p className="text-sm font-medium text-neutral-900">Personalizado</p>
                  <div className="flex gap-2 mt-1">
                    <input
                      type="number"
                      value={config.materialWidthMm}
                      onChange={(e) => setConfig((c) => ({ ...c, materialWidthMm: e.target.value }))}
                      placeholder="Ancho mm"
                      className="input !w-20 !text-xs"
                    />
                    <input
                      type="number"
                      value={config.materialHeightMm}
                      onChange={(e) => setConfig((c) => ({ ...c, materialHeightMm: e.target.value }))}
                      placeholder="Alto mm"
                      className="input !w-20 !text-xs"
                    />
                  </div>
                </button>
              </div>
              {config.materialFormat === 'custom' && (
                <p className="mt-2 text-xs text-text-secondary">Ingrese las dimensiones en milímetros.</p>
              )}
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-border bg-white p-4">
                <label className="block text-xs font-semibold text-text-secondary mb-2">Tamaño del sticker</label>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-neutral-900">50 × 50 mm</span>
                  <span className="text-xs text-text-secondary bg-neutral-100 px-2 py-0.5 rounded">fijo</span>
                </div>
                <p className="mt-1 text-xs text-text-secondary">Todas las plantillas usan el mismo tamaño.</p>
              </div>

              <div className="rounded-xl border border-border bg-white p-4">
                <label className="block text-xs font-semibold text-text-secondary mb-2">Separación</label>
                <input
                  type="number"
                  value={config.gapMm}
                  onChange={(e) => setConfig((c) => ({ ...c, gapMm: Math.max(0, Math.min(30, Number(e.target.value) || 0)) }))}
                  placeholder="3"
                  className="input !w-24"
                />
                <p className="mt-1 text-xs text-text-secondary">mm entre contornos de stickers.</p>
              </div>

              <div className="rounded-xl border border-border bg-white p-4">
                <label className="block text-xs font-semibold text-text-secondary mb-2">Margen exterior</label>
                <input
                  type="number"
                  value={config.marginMm}
                  onChange={(e) => setConfig((c) => ({ ...c, marginMm: Math.max(0, Math.min(40, Number(e.target.value) || 0)) }))}
                  placeholder="12"
                  className="input !w-24"
                />
                <p className="mt-1 text-xs text-text-secondary">mm en cada borde de la hoja.</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-white p-4">
                <label className="block text-xs font-semibold text-text-secondary mb-2">Acabado</label>
                <div className="space-y-2">
                  {Object.entries(LAMINATE_OPTIONS).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="laminate"
                        checked={config.laminate === key}
                        onChange={() => setConfig((c) => ({ ...c, laminate: key }))}
                        className="form-radio"
                      />
                      <span className="text-sm text-neutral-900">{label}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-xs text-text-secondary">Registrado como información de producción, no altera colores ni composición.</p>
              </div>

              <div className="rounded-xl border border-border bg-white p-4">
                <label className="block text-xs font-semibold text-text-secondary mb-2">Corte</label>
                <div className="space-y-2">
                  {Object.entries(CUT_OPTIONS).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="cut"
                        checked={config.cut === key}
                        onChange={() => setConfig((c) => ({ ...c, cut: key }))}
                        className="form-radio"
                      />
                      <span className="text-sm text-neutral-900">{label}</span>
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-xs text-text-secondary">Línea de contorno para troquelado.</p>
              </div>
            </div>

            <div className="rounded-xl border border-brand-100 bg-brand-50 p-4">
              <h4 className="text-sm font-semibold text-brand-800 mb-2">Válidas de la plantilla</h4>
              <p className="text-xs text-text-secondary">
                Página: {pageSize.w} × {pageSize.h} mm · Sticker: 50 × 50 mm · Separación: {config.gapMm} mm · Margen: {config.marginMm} mm
              </p>
              <p className="text-xs text-text-secondary">
                Estimado: {totalPages} página{totalPages !== 1 ? 's' : ''} para {totalStickers} sticker{totalStickers !== 1 ? 's' : ''}.
              </p>
            </div>
          </div>
        )}

        {/* ─── Paso 3: Vista previa ─── */}
        {step === 'preview' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-neutral-900">Vista previa de plantillas</h3>
              <p className="text-xs text-text-secondary">Escala visual — el PDF final usa dimensiones físicas reales (mm).</p>
            </div>

            {busy && (
              <div className="flex flex-col items-center gap-2 py-10">
                <Loader2 size={24} className="animate-spin text-text-secondary" aria-label="Generando" />
                <p className="text-xs text-text-secondary">Renderizando vista previa…</p>
              </div>
            )}

            {!busy && error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-sm text-rose-700">{error}</div>
            )}

            {!busy && !error && previewUrls.length > 0 && (
              <div className="grid gap-4">
                {previewUrls.map((url, i) => {
                  const group = designGroups[i];
                  return (
                    <div key={i} className="rounded-xl border border-border bg-white p-4">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-8 h-8 rounded-lg flex-none" style={{ backgroundColor: group.color }} />
                        <div>
                          <p className="text-sm font-medium text-neutral-900 truncate">{group.design_name}</p>
                          <p className="text-xs text-text-secondary">{group.qrs.length} QR × 2 = {group.qrs.length * 2} stickers</p>
                        </div>
                      </div>
                      <div className="rounded-lg border border-border overflow-hidden bg-white">
                        <img src={url} alt={`Vista previa ${group.design_name}`} className="block max-w-full h-auto" />
                      </div>
                      <p className="mt-2 text-xs text-text-secondary text-center">
                        Diseño {group.design_id} · {group.qrs.length} QR distintos
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ─── Paso 4: Resultado ─── */}
        {step === 'result' && (
          <div className="space-y-5">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center">
              <QrCode size={48} className="mx-auto text-emerald-600" aria-hidden="true" />
              <h3 className="mt-4 text-sm font-semibold text-neutral-900">Exportación generada</h3>
              <p className="text-xs text-text-secondary">
                {totalStickers} sticker{totalStickers !== 1 ? 's' : ''} listos para el proveedor de impresión.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-white p-5">
              <h4 className="text-sm font-semibold text-neutral-900 mb-3">Resumen de producción</h4>
              <div className="grid gap-3 sm:grid-cols-4 text-sm">
                <div>
                  <p className="text-xs text-text-secondary">QR seleccionados</p>
                  <p className="font-medium text-neutral-900">{totalQrs}</p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary">Stickers generados</p>
                  <p className="font-medium text-neutral-900">{totalStickers}</p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary">Diseños incluidos</p>
                  <p className="font-medium text-neutral-900">{designGroups.length}</p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary">Páginas totales</p>
                  <p className="font-medium text-neutral-900">{totalPages}</p>
                </div>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-text-secondary">Tamaño de material</p>
                  <p className="font-medium text-neutral-900">{pageSize.w} × {pageSize.h} mm</p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary">Separación / Margen</p>
                  <p className="font-medium text-neutral-900">{config.gapMm} mm / {config.marginMm} mm</p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary">Acabado</p>
                  <p className="font-medium text-neutral-900">{LAMINATE_OPTIONS[config.laminate]}</p>
                </div>
                <div>
                  <p className="text-xs text-text-secondary">Corte</p>
                  <p className="font-medium text-neutral-900">{CUT_OPTIONS[config.cut]}</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-white p-5">
              <h4 className="text-sm font-semibold text-neutral-900 mb-3">Descargar archivo</h4>
              <p className="text-xs text-text-secondary mb-4">
                Archivo listo para enviarse al proveedor de impresión.
              </p>

              <div className="space-y-2">
                {downloadUrls.map((url, i) => {
                  const isZip = designGroups.length > 1;
                  const slug = 'stickers';
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => downloadFile(url, isZip ? 'TUQR_STICKERS_IMPRESION.zip' : `TUQR_STICKERS_IMPRESION.pdf`)}
                      disabled={busy}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg border transition-colors ${
                        busy ? 'opacity-60 cursor-not-allowed' : 'bg-white hover:bg-brand-50 border-brand-300/40 hover:border-brand-500'
                      }`}
                    >
                      {isZip ? <Archive size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
                      <span className="flex-1 text-left text-sm font-medium text-neutral-900">
                        {isZip ? `Todos los diseños (${designGroups.length} PDFs)` : `${designGroups[0]?.design_name || 'Stickers'}`}
                      </span>
                      <span className="text-xs text-text-secondary">{isZip ? 'ZIP' : 'PDF'}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>,
    document.body
  );
};

StickerBulkExportModal.displayName = 'StickerBulkExportModal';
export default StickerBulkExportModal;
