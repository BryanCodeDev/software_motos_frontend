import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Loader2 } from 'lucide-react';
import Modal from './Modal';
import StickerPicker from './StickerPicker';
import { composeSticker } from '../utils/composeSticker';
import { DEFAULT_STICKER, stickerLabel } from '../config/stickerDesigns';

/** Exportar UN sticker (PNG) con el diseño y color elegidos. */
export const StickerExportModal = ({ isOpen, onClose, qr }) => {
  const [sel, setSel] = useState(DEFAULT_STICKER);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [resolution, setResolution] = useState('—');
  const prevUrl = useRef(null);

  const value = qr ? qr.value : null;

  useEffect(() => {
    if (!isOpen || !value) return undefined;
    let cancelled = false;
    (async () => {
      setBusy(true);
      setError(null);
      try {
        const r = await composeSticker(value, sel.designId, sel.color);
        if (cancelled) { URL.revokeObjectURL(r.url); return; }
        if (prevUrl.current) URL.revokeObjectURL(prevUrl.current);
        prevUrl.current = r.url;
        setPreviewUrl(r.url);
        setResolution(`${r.width} x ${r.height} px`);
      } catch (err) {
        if (cancelled) return;
        setError(err.message || 'No se pudo generar la vista previa');
        setPreviewUrl(null);
        setResolution('—');
      } finally {
        if (!cancelled) setBusy(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isOpen, value, sel.designId, sel.color]);

  useEffect(() => () => {
    if (prevUrl.current) URL.revokeObjectURL(prevUrl.current);
    prevUrl.current = null;
  }, []);

  const fileName = useMemo(
    () => `sticker-${value || 'qr'}-diseno-${sel.designId}-${sel.color}.png`,
    [value, sel.designId, sel.color]
  );

  const downloadSticker = () => {
    if (!previewUrl || busy) return;
    const link = document.createElement('a');
    link.href = previewUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  if (!isOpen) return null;

  return createPortal(
    <div>
      <Modal
        isOpen
        onClose={onClose}
        title="Exportar sticker con QR"
        description={`Elige diseño y color y descarga el sticker con el QR del código ${value || '—'}.`}
        size="xl"
        footer={
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} disabled={busy} className="btn-ghost px-4 py-2.5 text-sm">
              Cancelar
            </button>
            <button type="button" onClick={downloadSticker} disabled={busy || !previewUrl} className="btn-primary px-6 py-2.5 text-sm">
              {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
              {busy ? 'Generando…' : 'Descargar sticker'}
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          <StickerPicker designId={sel.designId} color={sel.color} onChange={setSel} />

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-xs text-rose-700">{error}</div>
          )}

          <div className="rounded-2xl border border-border bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold text-neutral-900">Vista previa · {stickerLabel(sel.designId, sel.color)}</h3>
            <div className="flex min-h-[260px] items-center justify-center">
              {busy ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 size={24} className="animate-spin text-text-secondary" aria-label="Generando" />
                  <p className="text-xs text-text-secondary">Componiendo sticker…</p>
                </div>
              ) : !previewUrl ? (
                <p className="text-xs text-text-secondary">Selecciona un diseño para ver la vista previa.</p>
              ) : (
                <img
                  src={previewUrl}
                  alt="Vista previa del sticker"
                  className="max-h-[420px] max-w-full rounded-lg border border-border bg-white object-contain shadow-sm"
                />
              )}
            </div>
            <p className="mt-2 text-xs text-text-secondary">
              Se descarga en PNG a la resolución original de la plantilla ({resolution}).
            </p>
          </div>
        </div>
      </Modal>
    </div>,
    document.body
  );
};

StickerExportModal.displayName = 'StickerExportModal';
export default StickerExportModal;