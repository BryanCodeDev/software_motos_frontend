// src/utils/composeSticker.js
// Compone en un canvas la plantilla (diseño + color) con el QR real dentro de su recuadro.
import QRCode from 'qrcode';
import { getVariant, stickerImageUrl } from '../config/stickerDesigns';

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });

const templateCache = new Map();
const loadTemplate = (src) => {
  if (!templateCache.has(src)) {
    templateCache.set(src, loadImage(src).catch((e) => { templateCache.delete(src); throw e; }));
  }
  return templateCache.get(src);
};

export const buildPublicUrl = (value) => `${window.location.origin}/e/${encodeURIComponent(value)}`;

/** Devuelve { blob, url, width, height }. Quien llama debe hacer URL.revokeObjectURL(url). */
export const composeSticker = async (qrValue, designId, color) => {
  const variant = getVariant(designId, color);
  if (!variant) throw new Error(`El diseño ${designId} no tiene la variante «${color}»`);

  const template = await loadTemplate(stickerImageUrl(variant));
  const W = template.naturalWidth || 1024;
  const H = template.naturalHeight || 1024;

  const dataUrl = await QRCode.toDataURL(buildPublicUrl(qrValue), { width: 1024, margin: 2 });
  const qrImg = await loadImage(dataUrl);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  g.drawImage(template, 0, 0, W, H);

  const { x, y, width, height } = variant.qr;
  const boxX = W * x;
  const boxY = H * y;
  const boxW = W * width;
  const boxH = H * height;

  // Recuadro blanco (esquinas redondeadas como en la plantilla) y QR centrado dentro.
  g.fillStyle = '#ffffff';
  g.beginPath();
  if (g.roundRect) g.roundRect(boxX, boxY, boxW, boxH, Math.min(boxW, boxH) * 0.06);
  else g.rect(boxX, boxY, boxW, boxH);
  g.fill();

  const pad = Math.min(boxW, boxH) * 0.05;
  const size = Math.max(1, Math.min(boxW, boxH) - pad * 2);
  g.drawImage(qrImg, boxX + (boxW - size) / 2, boxY + (boxH - size) / 2, size, size);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('No se pudo generar la imagen del sticker');
  return { blob, url: URL.createObjectURL(blob), width: W, height: H };
};