import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Loader2, QrCode, ChevronLeft } from 'lucide-react';
import api from '../api/client';
import Modal from './Modal';
import StickerPicker from './StickerPicker';
import { useToast } from './useToast';
import { composeSticker } from '../utils/composeSticker';
import { DEFAULT_STICKER, stickerLabel } from '../config/stickerDesigns';

/**
 * Exportación de stickers en lote.
 *  - format="pdf": el backend arma la hoja (2 stickers por QR) con diseño + color elegidos.
 *  - format="png": se componen en el navegador (1 sticker por QR).
 * Props: size = '5x5' | '6x6' (solo PDF).
 */
export const StickerBulkExportModal = ({ isOpen, onClose, qrs, format = 'png', size }) => {
  const toast = useToast();
  const [sel, setSel] = useState(DEFAULT_STICKER);
  const [step, setStep] = useState('summary');
  const [previews, setPreviews] = useState([]);
  const [pdfUrl, setPdfUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const urls = useRef([]);

  const revokeAll = useCallback(() => {
    urls.current.forEach((u) => URL.revokeObjectURL(u));
    urls.current = [];
  }, []);
  useEffect(() => () => revokeAll(), [revokeAll]);

  const list = useMemo(() => qrs || [], [qrs]);
  const totalQrs = list.length;
  const stickersPerQr = format === 'pdf' ? 2 : 1;

  const generateAll = useCallback(async () => {
    if (totalQrs === 0) return;
    setBusy(true);
    setError(null);
    revokeAll();

    if (format === 'pdf') {
      try {
        const params = new URLSearchParams({
          ids: list.map((q) => q.id).join(','),
          format: 'pdf',
          design_id: String(sel.designId),
          variant: sel.color,
          quantity: String(totalQrs),
        });
        if (size) params.set('size', size);
        const res = await api.get(`/admin/qrs/export/pdf?${params.toString()}`, { responseType: 'blob' });
        const url = URL.createObjectURL(res.data);
        urls.current.push(url);
        setPdfUrl(url);
        setStep('result');
        toast.success(`${totalQrs} QR exportados a PDF · ${stickerLabel(sel.designId, sel.color)}`);
      } catch (err) {
        let msg = 'No se pudo generar el PDF';
        try {
          const data = err.response?.data;
          if (data instanceof Blob) {
            const json = JSON.parse(await data.text());
            msg = json.detail || json.error || msg;
          } else if (data && (data.detail || data.error)) {
            msg = data.detail || data.error;
          } else if (err.message) {
            msg = err.message;
          }
        } catch { /* ignore */ }
        setError(msg);
      } finally {
        setBusy(false);
      }
      return;
    }

    try {
      const results = [];
      for (const qr of list) {
        const r = await composeSticker(qr.value, sel.designId, sel.color);
        urls.current.push(r.url);
        results.push({ qr, url: r.url });
      }
      setPreviews(results);
      setStep('preview');
    } catch (err) {
      setError(err.message || 'No se pudieron generar los stickers');
    } finally {
      setBusy(false);
    }
  }, [list, totalQrs, format, sel, size, revokeAll, toast]);

  const downloadOne = (url, fileName) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const pngName = (value) => `sticker-${value}-diseno-${sel.designId}-${sel.color}.png`;

  const downloadAllPng = () => {
    if (previews.length === 0) return;
    setBusy(true);
    previews.forEach((p, i) => {
      setTimeout(() => {
        downloadOne(p.url, pngName(p.qr.value));
        if (i === previews.length - 1) { setBusy(false); setStep('result'); }
      }, i * 150);
    });
  };

  const reset = () => { setStep('summary'); setPdfUrl(null); setPreviews([]); revokeAll(); };

  const headerTitle = step === 'summary' ? 'Resumen de selección'
    : step === 'preview' ? 'Vista previa de stickers'
    : 'Exportación finalizada';

  if (!isOpen) return null;

  return createPortal(
    <div>
      <Modal
        isOpen
        onClose={onClose}
        title={headerTitle}
        size="xl"
        footer={
          <div className="flex justify-end gap-3">
            {step === 'summary' && (
              <button type="button" onClick={generateAll} disabled={busy || totalQrs === 0} className="btn-primary px-6 py-2.5 text-sm">
                {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <QrCode size={16} aria-hidden="true" />}
                {busy ? 'Generando…' : 'Generar stickers'}
              </button>
            )}
            {step === 'preview' && format === 'png' && (
              <>
                <button type="button" onClick={() => setStep('summary')} disabled={busy} className="btn-ghost px-4 py-2.5 text-sm">
                  <ChevronLeft size={16} aria-hidden="true" /> Atrás
                </button>
                <button type="button" onClick={downloadAllPng} disabled={busy || previews.length === 0} className="btn-primary px-6 py-2.5 text-sm">
                  {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
                  {busy ? 'Descargando…' : `Descargar todo (${previews.length})`}
                </button>
              </>
            )}
            {step === 'result' && (
              <>
                {format === 'pdf' ? (
                  <button
                    type="button"
                    onClick={() => downloadOne(pdfUrl, `TUQR_TE_CUIDA_Stickers_diseno-${sel.designId}-${sel.color}.pdf`)}
                    disabled={busy || !pdfUrl}
                    className="btn-primary px-6 py-2.5 text-sm"
                  >
                    <Download size={16} aria-hidden="true" /> Descargar PDF
                  </button>
                ) : (
                  <p className="text-xs text-text-secondary">Cada sticker se ha descargado como PNG individual.</p>
                )}
                <button type="button" onClick={reset} className="btn-ghost px-4 py-2.5 text-sm">Nueva exportación</button>
                <button type="button" onClick={onClose} disabled={busy} className="btn-ghost px-4 py-2.5 text-sm">Cerrar</button>
              </>
            )}
          </div>
        }
      >
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-sm text-rose-700">{error}</div>
        )}

        {step === 'summary' && (
          <div className="space-y-5">
            <div className="rounded-xl border border-border bg-white p-5">
              <h3 className="mb-3 text-sm font-semibold text-neutral-900">QR seleccionados</h3>
              <p className="text-xs text-text-secondary">
                El diseño y el color elegidos se aplican a todos los stickers del lote. El QR se coloca automáticamente en el recuadro.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border p-3 text-center">
                  <p className="text-2xl font-bold text-neutral-900">{totalQrs}</p>
                  <p className="text-xs text-text-secondary">QR seleccionados</p>
                </div>
                <div className="rounded-xl border p-3 text-center">
                  <p className="truncate text-sm font-bold leading-8 text-neutral-900">{stickerLabel(sel.designId, sel.color)}</p>
                  <p className="text-xs text-text-secondary">Diseño y color</p>
                </div>
                <div className="rounded-xl border p-3 text-center">
                  <p className="text-2xl font-bold text-neutral-900">{totalQrs * stickersPerQr}</p>
                  <p className="text-xs text-text-secondary">Stickers ({stickersPerQr} por QR)</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-white p-5">
              <StickerPicker designId={sel.designId} color={sel.color} onChange={setSel} />
            </div>
          </div>
        )}

        {step === 'preview' && format === 'png' && (
          <div className="space-y-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-neutral-900">{stickerLabel(sel.designId, sel.color)}</h3>
              <p className="text-xs text-text-secondary">
                {previews.length} sticker{previews.length !== 1 ? 's' : ''} listos para descargar.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {previews.map((p) => (
                <div key={p.qr.id ?? p.qr.value} className="flex flex-col items-center rounded-xl border border-border bg-white p-3">
                  <div className="mb-2 h-32 w-32 flex-shrink-0 rounded-lg border border-border">
                    <img src={p.url} alt={`Sticker ${p.qr.value}`} className="h-full w-full object-contain" />
                  </div>
                  <p className="w-full truncate text-center text-xs font-medium text-neutral-900">QR: {p.qr.value}</p>
                  <button
                    type="button"
                    onClick={() => downloadOne(p.url, pngName(p.qr.value))}
                    disabled={busy}
                    className="btn-outline mt-2 w-full px-3 py-1.5 text-xs"
                  >
                    <Download size={12} aria-hidden="true" /> PNG
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 'result' && (
          <div className="space-y-5 text-center">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6">
              <QrCode size={48} className="mx-auto text-emerald-600" aria-hidden="true" />
              <h3 className="mt-4 text-sm font-semibold text-neutral-900">Exportación generada</h3>
              <p className="text-xs text-text-secondary">
                {totalQrs * stickersPerQr} sticker{totalQrs * stickersPerQr !== 1 ? 's' : ''} · {stickerLabel(sel.designId, sel.color)}.
              </p>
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