// src/config/stickerDesigns.js
// 4 diseños × variantes de color. Imágenes en public/img/sticker-{N}-{color}.jpeg
// El JSON es la única fuente de verdad (se copia igual al backend).
import data from './stickerDesigns.json';

export const STICKER_COLORS = data.colors;
export const STICKER_DESIGNS = data.designs;
export const DEFAULT_STICKER = { designId: 1, color: 'rojo' };

export const getDesign = (designId) => STICKER_DESIGNS.find((d) => d.id === Number(designId)) || null;

export const getVariant = (designId, color) => {
  const d = getDesign(designId);
  return d ? d.variants.find((v) => v.color === color) || null : null;
};

// Si el color pedido no existe en ese diseño, devuelve el primero disponible.
export const pickColor = (designId, color) => {
  const d = getDesign(designId);
  if (!d) return DEFAULT_STICKER.color;
  return d.variants.some((v) => v.color === color) ? color : d.variants[0].color;
};

export const stickerImageUrl = (variant) => `/img/${variant.file}`;

export const stickerLabel = (designId, color) => {
  const d = getDesign(designId);
  const c = STICKER_COLORS[color];
  return `${d ? d.name : `Diseño ${designId}`}${c ? ` · ${c.label}` : ''}`;
};