// src/components/StickerPicker.jsx — selector de diseño (4) + color (variantes del diseño)
import { Check } from 'lucide-react';
import {
  STICKER_DESIGNS,
  STICKER_COLORS,
  getDesign,
  getVariant,
  pickColor,
  stickerImageUrl,
} from '../config/stickerDesigns';

export const StickerPicker = ({ designId, color, onChange }) => {
  const design = getDesign(designId) || STICKER_DESIGNS[0];

  return (
    <div className="space-y-5">
      <div>
        <h3 className="text-sm font-semibold text-neutral-900">Diseño</h3>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" aria-label="Diseño del sticker">
          {STICKER_DESIGNS.map((d) => {
            const selected = d.id === design.id;
            const v = getVariant(d.id, color) || d.variants[0];
            return (
              <button
                key={d.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange({ designId: d.id, color: pickColor(d.id, color) })}
                className={`focus-ring flex flex-col items-center rounded-xl border p-3 transition-colors ${
                  selected ? 'border-brand-500 bg-brand-50/50' : 'border-border bg-white hover:border-brand-500/40'
                }`}
              >
                <img
                  src={stickerImageUrl(v)}
                  alt={d.name}
                  className="h-24 w-24 rounded-lg border border-border bg-white object-contain"
                  decoding="async"
                />
                <span className="mt-2 w-full truncate text-center text-xs font-medium text-neutral-900">{d.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold text-neutral-900">Color</h3>
        <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Color del sticker">
          {design.variants.map((v) => {
            const meta = STICKER_COLORS[v.color];
            const selected = v.color === color;
            return (
              <button
                key={v.color}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange({ designId: design.id, color: v.color })}
                className={`focus-ring inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  selected ? 'border-brand-500 bg-brand-50/60 text-neutral-900' : 'border-border bg-white text-text-secondary hover:border-brand-500/40'
                }`}
              >
                <span
                  className="flex h-4 w-4 items-center justify-center rounded-full ring-1 ring-black/10"
                  style={{ backgroundColor: meta.hex }}
                  aria-hidden="true"
                >
                  {selected && <Check size={10} className="text-white" />}
                </span>
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default StickerPicker;