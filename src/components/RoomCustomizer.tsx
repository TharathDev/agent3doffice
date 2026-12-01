import React from 'react';
import { Frame, Lightbulb, Palette, RotateCcw, Sun, X } from 'lucide-react';
import {
  DEFAULT_ROOM_THEME,
  GALLERY_PACKS,
  LIGHT_PRESETS,
  ROOM_COLOR_PRESETS,
  type RoomThemeConfig,
  type WallArtId,
  type WallGallerySlots,
} from '../scene/roomTheme';
import { WALL_ART_OPTIONS } from '../scene/PixelWallArt';

interface RoomCustomizerProps {
  open: boolean;
  theme: RoomThemeConfig;
  onChange: (next: RoomThemeConfig) => void;
  onClose: () => void;
}

const LIGHT_TINT_SWATCHES = [
  { label: 'Daylight', color: '#fffaf0' },
  { label: 'Warm Amber', color: '#ffcf96' },
  { label: 'Soft Rose', color: '#ffd6e7' },
  { label: 'Cool Sky', color: '#dbeafe' },
  { label: 'Mint', color: '#ccfbf1' },
];

const SCONCE_SWATCHES = [
  { label: 'Warm Bulb', color: '#ffd28a' },
  { label: 'Soft White', color: '#fff3d6' },
  { label: 'Sunset', color: '#ff9e64' },
  { label: 'Teal', color: '#5eead4' },
  { label: 'Lavender', color: '#c4b5fd' },
];

const GALLERY_SLOT_LABELS: Array<{ key: keyof WallGallerySlots; label: string }> = [
  { key: 'deskWallTop', label: 'Left Wall (Upper)' },
  { key: 'deskWallBottom', label: 'Left Wall (Lower)' },
  { key: 'meetingWall', label: 'Meeting Room Wall' },
  { key: 'gmBackWall', label: 'GM Corner Back Wall' },
  { key: 'loungeWall', label: 'Rest Lounge Wall' },
];

export const RoomCustomizer: React.FC<RoomCustomizerProps> = ({
  open,
  theme,
  onChange,
  onClose,
}) => {
  if (!open) return null;

  const patch = (partial: Partial<RoomThemeConfig>) => {
    onChange({ ...theme, ...partial });
  };

  const patchGallery = (slot: keyof WallGallerySlots, artId: WallArtId) => {
    onChange({
      ...theme,
      gallery: {
        ...theme.gallery,
        [slot]: artId,
      },
    });
  };

  return (
    <aside className="customizer-drawer" aria-label="Customize Room Color, Lighting, and Wall Art">
      <div className="customizer-head">
        <div className="customizer-title">
          <Palette size={15} />
          <strong>Room &amp; Lighting</strong>
        </div>
        <div className="customizer-head-actions">
          <button
            type="button"
            className="icon-btn"
            title="Reset room theme to default"
            aria-label="Reset room theme"
            onClick={() => onChange(DEFAULT_ROOM_THEME)}
          >
            <RotateCcw size={13} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close customizer"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>
      </div>

      <div className="customizer-body scroller">
        {/* 1. Room Color Palettes */}
        <section className="customizer-section">
          <div className="customizer-sec-head">
            <Palette size={13} />
            <span>Room Color Palette</span>
          </div>
          <div className="theme-preset-grid">
            {ROOM_COLOR_PRESETS.map((p) => {
              const active = theme.presetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`theme-preset-btn ${active ? 'is-active' : ''}`}
                  onClick={() =>
                    patch({
                      presetId: p.id,
                      wallColor: p.wallColor,
                      floorColor: p.floorColor,
                      trimColor: p.trimColor,
                      backdropColor: p.backdropColor,
                      sofaColor: p.sofaColor,
                    })
                  }
                >
                  <span className="preset-swatches">
                    <i style={{ background: p.wallColor }} />
                    <i style={{ background: p.floorColor }} />
                    <i style={{ background: p.sofaColor }} />
                  </span>
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>

          <div className="color-picker-grid">
            <label className="color-picker-item">
              <span>Walls</span>
              <input
                type="color"
                value={theme.wallColor}
                onChange={(e) => patch({ presetId: 'custom', wallColor: e.target.value })}
              />
            </label>
            <label className="color-picker-item">
              <span>Floor</span>
              <input
                type="color"
                value={theme.floorColor}
                onChange={(e) => patch({ presetId: 'custom', floorColor: e.target.value })}
              />
            </label>
            <label className="color-picker-item">
              <span>Trim</span>
              <input
                type="color"
                value={theme.trimColor}
                onChange={(e) => patch({ presetId: 'custom', trimColor: e.target.value })}
              />
            </label>
            <label className="color-picker-item">
              <span>Sofas</span>
              <input
                type="color"
                value={theme.sofaColor}
                onChange={(e) => patch({ presetId: 'custom', sofaColor: e.target.value })}
              />
            </label>
            <label className="color-picker-item">
              <span>Backdrop</span>
              <input
                type="color"
                value={theme.backdropColor}
                onChange={(e) => patch({ presetId: 'custom', backdropColor: e.target.value })}
              />
            </label>
          </div>
        </section>

        {/* 2. Lighting Mood & Sliders */}
        <section className="customizer-section">
          <div className="customizer-sec-head">
            <Sun size={13} />
            <span>Lighting &amp; Atmosphere</span>
          </div>
          <div className="light-preset-row">
            {LIGHT_PRESETS.map((lp) => (
              <button
                key={lp.id}
                type="button"
                className={`chip ${theme.lightPresetId === lp.id ? 'is-selected' : ''}`}
                onClick={() =>
                  patch({
                    lightPresetId: lp.id,
                    ambientIntensity: lp.ambientIntensity,
                    sunIntensity: lp.sunIntensity,
                    lightColor: lp.lightColor,
                    sunPosition: lp.sunPosition,
                    wallSconcesOn: lp.wallSconcesOn,
                    sconceColor: lp.sconceColor,
                    sconceIntensity: lp.sconceIntensity,
                  })
                }
              >
                {lp.label}
              </button>
            ))}
          </div>

          <label className="slider-field">
            <div className="slider-label-row">
              <span>Ambient Brightness</span>
              <span className="mono">{Math.round(theme.ambientIntensity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1.5}
              step={0.05}
              value={theme.ambientIntensity}
              onChange={(e) =>
                patch({ lightPresetId: 'custom', ambientIntensity: Number(e.target.value) })
              }
            />
          </label>

          <label className="slider-field">
            <div className="slider-label-row">
              <span>Sunlight / Key Power</span>
              <span className="mono">{Math.round(theme.sunIntensity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.15}
              max={2.0}
              step={0.05}
              value={theme.sunIntensity}
              onChange={(e) =>
                patch({ lightPresetId: 'custom', sunIntensity: Number(e.target.value) })
              }
            />
          </label>

          <div className="swatch-row-field">
            <span>Light Tint</span>
            <div className="swatch-dot-row">
              {LIGHT_TINT_SWATCHES.map((s) => (
                <button
                  key={s.color}
                  type="button"
                  title={s.label}
                  className={`swatch-dot ${theme.lightColor.toLowerCase() === s.color ? 'is-active' : ''}`}
                  style={{ background: s.color }}
                  onClick={() => patch({ lightPresetId: 'custom', lightColor: s.color })}
                />
              ))}
              <input
                type="color"
                aria-label="Custom light tint"
                value={theme.lightColor}
                onChange={(e) => patch({ lightPresetId: 'custom', lightColor: e.target.value })}
              />
            </div>
          </div>

          {/* Wall Sconces & Accent Cove Lights */}
          <div className="sconce-control-box">
            <label className="checkbox-inline">
              <input
                type="checkbox"
                checked={theme.wallSconcesOn}
                onChange={(e) => patch({ wallSconcesOn: e.target.checked })}
              />
              <Lightbulb size={13} />
              <span>Wall Sconces &amp; Cove Accent Lights</span>
            </label>

            {theme.wallSconcesOn && (
              <>
                <div className="swatch-row-field">
                  <span>Sconce Glow</span>
                  <div className="swatch-dot-row">
                    {SCONCE_SWATCHES.map((s) => (
                      <button
                        key={s.color}
                        type="button"
                        title={s.label}
                        className={`swatch-dot ${theme.sconceColor.toLowerCase() === s.color ? 'is-active' : ''}`}
                        style={{ background: s.color }}
                        onClick={() => patch({ sconceColor: s.color })}
                      />
                    ))}
                    <input
                      type="color"
                      aria-label="Custom sconce color"
                      value={theme.sconceColor}
                      onChange={(e) => patch({ sconceColor: e.target.value })}
                    />
                  </div>
                </div>
                <label className="slider-field">
                  <div className="slider-label-row">
                    <span>Sconce Glow Power</span>
                    <span className="mono">{Math.round(theme.sconceIntensity * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={2.0}
                    step={0.05}
                    value={theme.sconceIntensity}
                    onChange={(e) => patch({ sconceIntensity: Number(e.target.value) })}
                  />
                </label>
              </>
            )}
          </div>
        </section>

        {/* 3. Pixel-Art Meme & Famous Portrait Wall Gallery */}
        <section className="customizer-section">
          <div className="customizer-sec-head">
            <Frame size={13} />
            <span>Pixel Wall Art &amp; Memes</span>
          </div>
          <div className="light-preset-row">
            {GALLERY_PACKS.map((pack) => (
              <button
                key={pack.id}
                type="button"
                className="chip"
                onClick={() => patch({ gallery: { ...pack.slots } })}
              >
                {pack.label}
              </button>
            ))}
          </div>

          <div className="gallery-slot-list">
            {GALLERY_SLOT_LABELS.map(({ key, label }) => (
              <label key={key} className="gallery-slot-row">
                <span>{label}</span>
                <select
                  value={theme.gallery[key]}
                  onChange={(e) => patchGallery(key, e.target.value as WallArtId)}
                >
                  {WALL_ART_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
};
