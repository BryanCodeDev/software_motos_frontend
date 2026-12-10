import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Loader2, QrCode, ChevronLeft } from 'lucide-react';
import api from '../api/client';
import Modal from './Modal';
import { useToast } from './useToast';

const STICKER_COUNT = 6;
const PUBLIC_PATH = (n) => `/img/sticker-${n}.webp`;

const stickerConfigurations = {
  1: { image: PUBLIC_PATH(1), qrPosition: { x: 0.5048, y: 0.3054, width: 0.3628, height: 0.3270 } },
  2: { image: PUBLIC_PATH(2), qrPosition: { x: 0.5024, y: 0.3174, width: 0.3397, height: 0.3110 } },
  3: { image: PUBLIC_PATH(3), qrPosition: { x: 0.2480, y: 0.2839, width: 0.5040, height: 0.3740 } },
  4: { image: PUBLIC_PATH(4), qrPosition: { x: 0.5096, y: 0.3278, width: 0.3397, height: 0.3190 } },
  5: { image: PUBLIC_PATH(5), qrPosition: { x: 0.2911, y: 0.2871, width: 0.4179, height: 0.3772 } },
  6: { image: PUBLIC_PATH(6), qrPosition: { x: 0.3600, y: 0.5520, width: 0.2550, height: 0.2570 } },
};

const DESIGN_COLORS = {
  1: '#f0fdf4',
  2: '#eff6ff',
  3: '#fdf2f8',
  4: '#fffbeb',
  5: '#fce7f3',
  6: '#fefce8',
};

const loadImage = (src) => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });
};

export const StickerBulkExportModal = ({ isOpen, onClose, qrs, format = 'png' }) => {
  const toast = useToast();
  const [selectedDesignId, setSelectedDesignId] = useState(1);
  const [step, setStep] = useState('summary');
  const [previews, setPreviews] = useState([]);
  const [downloadUrls, setDownloadUrls] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const prevUrls = useRef([]);

  const revokeAll = useCallback(() => {
    [...prevUrls.current, ...downloadUrls].forEach((u) => {
      if (u && u.startsWith('blob:')) window.URL.revokeObjectURL(u);
    });
    prevUrls.current = [];
  }, [downloadUrls]);

  useEffect(() => () => revokeAll(), [revokeAll]);

  const designGroups = useMemo(() => {
    if (!qrs || qrs.length === 0) return [];
    const groups = {};
    const order = [];
    for (const qr of qrs) {
      const did = qr.design_id || 1;
      if (!groups[did]) {
        groups[did] = { design_id: did, qrs: [] };
        order.push(did);
      }
      groups[did].qrs.push(qr);
    }
    return order.map((did) => groups[did]);
  }, [qrs]);

  const totalQrs = useMemo(() => designGroups.reduce((s, g) => s + g.qrs.length, 0), [designGroups]);

  const composeSticker = useCallback(async (qr, designId) => {
    const config = stickerConfigurations[designId];
    if (!config) throw new Error(`Diseño ${designId} no disponible`);

    let stickerImg;
    let W = 800;
    let H = 600;
    let hasTemplate = false;

    try {
      stickerImg = await loadImage(config.image);
      W = stickerImg.naturalWidth || 800;
      H = stickerImg.naturalHeight || 600;
      hasTemplate = true;
    } catch {
      hasTemplate = false;
    }

    const publicUrl = `${window.location.origin}/e/${encodeURIComponent(qr.value)}`;
    const dataUrl = await QRCode.toDataURL(publicUrl, { width: 1024, margin: 2 });
    const qrImg = await loadImage(dataUrl);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext('2d');

    if (hasTemplate && stickerImg) {
      g.drawImage(stickerImg, 0, 0, W, H);
    } else {
      g.fillStyle = DESIGN_COLORS[designId] || '#ffffff';
      g.fillRect(0, 0, W, H);
    }

    const { x, y, width, height } = config.qrPosition;
    const boxX = W * x;
    const boxY = H * y;
    const boxW = W * width;
    const boxH = H * height;

    g.fillStyle = '#ffffff';
    g.fillRect(boxX, boxY, boxW, boxH);

    const pad = Math.min(boxW, boxH) * 0.05;
    const innerW = Math.max(1, boxW - pad * 2);
    const innerH = Math.max(1, boxH - pad * 2);
    const scale = Math.min(innerW / qrImg.width, innerH / qrImg.height);
    const drawW = qrImg.width * scale;
    const drawH = qrImg.height * scale;
    const drawX = boxX + (boxW - drawW) / 2;
    const drawY = boxY + (boxH - drawH) / 2;
    g.drawImage(qrImg, drawX, drawY, drawW, drawH);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('No se pudo generar la imagen del sticker');
    return { qr, blob, url: URL.createObjectURL(blob) };
  }, []);

  const generateAll = useCallback(async () => {
    if (designGroups.length === 0) return;
    setBusy(true);
    setError(null);
    revokeAll();

    if (format === 'pdf') {
      try {
        const ids = designGroups.flatMap((g) => g.qrs.map((q) => q.id)).join(',');
        const params = new URLSearchParams({
          ids,
          format: 'pdf',
          design_id: selectedDesignId,
          quantity: totalQrs,
        });
        const res = await api.get(`/admin/qrs/export/pdf?${params.toString()}`, { responseType: 'blob' });
        const blob = res.data;
        const url = URL.createObjectURL(blob);
        setDownloadUrls([url]);
        setStep('result');
        toast.success(`${totalQrs} QR exportados a PDF con diseño`);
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
        } catch { /* ignore */ }
        setError(msg);
      } finally {
        setBusy(false);
      }
      return;
    }

    // PNG: generar en frontend con canvas
    try {
      const results = [];
      for (const group of designGroups) {
        const designId = selectedDesignId;
        for (const qr of group.qrs) {
          const result = await composeSticker(qr, designId);
          results.push({ ...result, design_id: designId, design_group: group.design_id });
          prevUrls.current.push(result.url);
        }
      }
      setPreviews(results);
      setStep('preview');
    } catch (err) {
      setError(err.message || 'No se pudieron generar los stickers');
    } finally {
      setBusy(false);
    }
  }, [designGroups, selectedDesignId, format, composeSticker, revokeAll, totalQrs]);

  const downloadOne = (url, fileName) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const downloadAllPng = () => {
    if (previews.length === 0) return;
    setBusy(true);
    try {
      previews.forEach((p, i) => {
        setTimeout(() => {
          downloadOne(p.url, `sticker-${p.qr.value}-diseno-${p.design_id}.png`);
          if (i === previews.length - 1) {
            setBusy(false);
            setStep('result');
            setDownloadUrls([]);
          }
        }, i * 150);
      });
    } catch {
      setError('No se pudieron descargar los stickers');
      setBusy(false);
    }
  };

  const headerTitle = step === 'summary' ? 'Resumen de selección'
    : step === 'preview' ? 'Vista previa de stickers'
    : 'Exportación finalizada';

  if (!isOpen) return null;

  return createPortal(
    <div>
      <Modal
        isOpen={true}
        onClose={onClose}
        title={headerTitle}
        size="xl"
        footer={
          <div className="flex justify-end gap-3">
            {step === 'summary' && (
              <button
                type="button"
                onClick={generateAll}
                disabled={busy || totalQrs === 0}
                className="btn-primary px-6 py-2.5 text-sm"
              >
                {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <QrCode size={16} aria-hidden="true" />}
                {busy ? 'Generando…' : 'Generar stickers'}
              </button>
            )}
            {step === 'preview' && format === 'png' && (
              <>
                <button
                  type="button"
                  onClick={() => setStep('summary')}
                  disabled={busy}
                  className="btn-ghost px-4 py-2.5 text-sm"
                >
                  <ChevronLeft size={16} aria-hidden="true" /> Atrás
                </button>
                <button
                  type="button"
                  onClick={downloadAllPng}
                  disabled={busy || previews.length === 0}
                  className="btn-primary px-6 py-2.5 text-sm"
                >
                  {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
                  {busy ? 'Descargando…' : `Descargar todo (${previews.length})`}
                </button>
              </>
            )}
            {step === 'result' && (
              <>
                {format === 'pdf' && (
                  <>
                    <button
                      type="button"
                      key="download-pdf"
                      type="button"
                      onClick={() => downloadOne(downloadUrls[0], `TUQR_TE_CUIDA_Stickers_diseno-${selectedDesignId}.pdf`)}
                      disabled={busy || downloadUrls.length === 0}
                      className="btn-primary px-6 py-2.5 text-sm"
                    >
                      <Download size={16} aria-hidden="true" /> Descargar PDF
                    </button>
                  </>
                )}
                {format === 'png' && (
                  <p className="text-xs text-text-secondary">
                    Cada sticker se ha descargado como PNG individual.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => { setStep('summary'); setDownloadUrls([]); setPreviews([]); }}
                  className="btn-ghost px-4 py-2.5 text-sm"
                >
                  Nueva exportación
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className="btn-ghost px-4 py-2.5 text-sm"
                >
                  Cerrar
                </button>
              </>
            )}
          </div>
        }
      >
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-sm text-rose-700 mb-4">
            {error}
          </div>
        )}

        {step === 'summary' && (
          <div className="space-y-5">
            <div className="rounded-xl border border-border bg-white p-5">
              <h3 className="text-sm font-semibold text-neutral-900 mb-3">QR seleccionados</h3>
              <p className="text-xs text-text-secondary">
                Se generará un sticker por QR con el diseño seleccionado. El QR se coloca automáticamente en el espacio reservado.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border p-3 text-center">
                  <p className="text-2xl font-bold text-neutral-900">{totalQrs}</p>
                  <p className="text-xs text-text-secondary">QR seleccionados</p>
                </div>
                <div className="rounded-xl border p-3 text-center">
                  <p className="text-2xl font-bold text-neutral-900">{designGroups.length}</p>
                  <p className="text-xs text-text-secondary">Diseños diferentes</p>
                </div>
                <div className="rounded-xl border p-3 text-center">
                  <p className="text-2xl font-bold text-neutral-900">{totalQrs}</p>
                  <p className="text-xs text-text-secondary">Stickers (1 por QR)</p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-white p-5">
              <h3 className="text-sm font-semibold text-neutral-900 mb-3">Seleccionar diseño</h3>
              <p className="text-xs text-text-secondary mb-4">El mismo diseño se aplicará a todos los stickers del lote.</p>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[...Array(STICKER_COUNT)].map((_, i) => {
                  const id = i + 1;
                  const done = selectedDesignId === id;
                  return (
                    <div
                      key={id}
                      onClick={() => setSelectedDesignId(id)}
                      className={`group relative flex flex-col items-center rounded-xl border p-3 transition-colors ${
                        done
                          ? 'border-brand-500 bg-brand-50/50'
                          : 'border-border bg-white hover:border-brand-500/40 hover:cursor-pointer'
                      }`}
                      aria-pressed={done}
                      role="radio"
                      aria-checked={done}
                      aria-label={`Diseño ${id}`}
                    >
                      <div className="relative mb-2 h-20 w-20 rounded-lg border border-border overflow-hidden bg-[#f3f4f6]">
                        <img
                          src={stickerConfigurations[id].image}
                          alt={`Sticker ${id}`}
                          className="h-full w-full object-cover"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                          decoding="async"
                        />
                        {!done && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/10">
                            <QrCode size={20} className="text-neutral-400" aria-hidden="true" />
                          </div>
                        )}
                        {done && (
                          <span className="absolute right-0 top-0 flex h-5 w-5 items-center justify-center rounded-full bg-brand-500 text-white text-[10px] font-bold ring-2 ring-white">
                            <QrCode size={10} aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-medium text-neutral-900 truncate w-full text-center">Diseño {id}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 'preview' && format === 'png' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-neutral-900">Vista previa de stickers</h3>
              <p className="text-xs text-text-secondary">{previews.length} sticker{previews.length !== 1 ? 's' : ''} listos para descargar.</p>
            </div>

            {busy && (
              <div className="flex flex-col items-center gap-2 py-10">
                <Loader2 size={24} className="animate-spin text-text-secondary" aria-label="Generando" />
                <p className="text-xs text-text-secondary">Componiendo stickers…</p>
              </div>
            )}

            {!busy && error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-sm text-rose-700">{error}</div>
            )}

            {!busy && !error && previews.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {previews.map((p, i) => (
                  <div key={i} className="rounded-xl border border-border bg-white p-3 flex flex-col items-center">
                    <div className="w-32 h-32 rounded-lg border border-border flex-shrink-0 mb-2">
                      <img src={p.url} alt={`Sticker ${p.qr.value}`} className="w-full h-full object-cover" />
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-medium text-neutral-900 truncate w-full">QR: {p.qr.value}</p>
                      <p className="text-xs text-text-secondary">Diseño {p.design_id}</p>
                      <button
                        type="button"
                        onClick={() => downloadOne(p.url, `sticker-${p.qr.value}-diseno-${p.design_id}.png`)}
                        disabled={busy}
                        className="mt-2 w-full btn-outline px-3 py-1.5 text-xs"
                      >
                        <Download size={12} aria-hidden="true" /> PNG
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 'result' && (
          <div className="space-y-5 text-center">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6">
              <QrCode size={48} className="mx-auto text-emerald-600" aria-hidden="true" />
              <h3 className="mt-4 text-sm font-semibold text-neutral-900">Exportación generada</h3>
              <p className="text-xs text-text-secondary">
                {totalQrs} sticker{totalQrs !== 1 ? 's' : ''} listos para descargar.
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
