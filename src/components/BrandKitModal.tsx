import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Palette, Save, X } from 'lucide-react';
import {
  DEFAULT_BRAND_KIT,
  sanitizeHexColor,
  type WorkspaceBrandKit,
} from '../lib/visual-styles.ts';

export interface BrandKitAssetOption {
  id: string;
  originalFilename: string;
  mimeType: string;
}

interface BrandKitModalProps {
  initialBrandKit: WorkspaceBrandKit;
  assets: BrandKitAssetOption[];
  canEdit: boolean;
  busy: boolean;
  onSave: (nextKit: WorkspaceBrandKit) => Promise<boolean>;
  onClose: () => void;
}

export function BrandKitModal({
  initialBrandKit,
  assets,
  canEdit,
  busy,
  onSave,
  onClose,
}: BrandKitModalProps) {
  const [brandName, setBrandName] = useState(
    initialBrandKit.brandName || DEFAULT_BRAND_KIT.brandName,
  );
  const [primaryColor, setPrimaryColor] = useState(
    sanitizeHexColor(initialBrandKit.primaryColor, DEFAULT_BRAND_KIT.primaryColor),
  );
  const [accentColor, setAccentColor] = useState(
    sanitizeHexColor(initialBrandKit.accentColor, DEFAULT_BRAND_KIT.accentColor),
  );
  const [introTagline, setIntroTagline] = useState(
    initialBrandKit.introTagline ?? DEFAULT_BRAND_KIT.introTagline,
  );
  const [outroCta, setOutroCta] = useState(
    initialBrandKit.outroCta ?? DEFAULT_BRAND_KIT.outroCta,
  );
  const [outroHandle, setOutroHandle] = useState(
    initialBrandKit.outroHandle ?? DEFAULT_BRAND_KIT.outroHandle,
  );
  const [logoAssetId, setLogoAssetId] = useState<string>(
    initialBrandKit.logoAssetId ?? '',
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const logoOptions = useMemo(
    () =>
      assets.filter(
        (a) => a.mimeType.startsWith('image/') && !a.mimeType.includes('svg'),
      ),
    [assets],
  );

  const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v.trim());
  const safePrimary = sanitizeHexColor(primaryColor, DEFAULT_BRAND_KIT.primaryColor);
  const safeAccent = sanitizeHexColor(accentColor, DEFAULT_BRAND_KIT.accentColor);
  const previewBrand = brandName.trim() || DEFAULT_BRAND_KIT.brandName;
  const previewTagline = introTagline.trim() || DEFAULT_BRAND_KIT.introTagline;
  const previewCta = outroCta.trim() || DEFAULT_BRAND_KIT.outroCta;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    if (!isHex(primaryColor)) {
      setValidationError('Primary color must be a 6-digit hex code like #7c3aed.');
      return;
    }
    if (!isHex(accentColor)) {
      setValidationError('Accent color must be a 6-digit hex code like #facc15.');
      return;
    }
    setValidationError(null);
    const ok = await onSave({
      brandName: previewBrand.slice(0, 48),
      primaryColor: primaryColor.trim().toLowerCase(),
      accentColor: accentColor.trim().toLowerCase(),
      introTagline: introTagline.trim().slice(0, 120),
      outroCta: outroCta.trim().slice(0, 60),
      outroHandle: outroHandle.trim().slice(0, 64),
      logoAssetId: logoAssetId || null,
    });
    if (ok) onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="brand-kit-modal-title"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-xl rounded-2xl border border-stone-700 bg-stone-950 text-stone-100 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-amber-400" />
            <div>
              <h2 id="brand-kit-modal-title" className="text-sm font-semibold">
                Workspace Brand Kit
              </h2>
              <p className="text-[11px] text-stone-400">
                Saved once for this workspace and applied to MP4 videos, thumbnails, worksheets, and certificates.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close brand kit"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-stone-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {/* Live mini brand preview strip */}
          <div
            className="rounded-xl p-4 border border-stone-700/80 flex flex-wrap items-center justify-between gap-3"
            style={{
              background: `linear-gradient(135deg, #0b1128 0%, ${safePrimary}44 100%)`,
            }}
          >
            <div className="space-y-1 min-w-0">
              <p
                className="text-sm font-extrabold uppercase tracking-widest truncate"
                style={{ color: safeAccent }}
              >
                {previewBrand}
              </p>
              <div
                className="h-1 w-20 rounded-full"
                style={{ backgroundColor: safeAccent }}
              />
              <p className="text-xs text-stone-200 truncate">{previewTagline}</p>
              {outroHandle.trim() && (
                <p className="text-[10px] font-mono text-stone-300 truncate">
                  {outroHandle.trim()}
                </p>
              )}
            </div>
            <span
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white shrink-0 shadow"
              style={{ backgroundColor: safePrimary }}
            >
              {previewCta}
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block text-xs text-stone-300 sm:col-span-2">
              <span className="text-[11px] uppercase tracking-wider text-stone-400">
                Brand / School Name
              </span>
              <input
                type="text"
                disabled={!canEdit}
                maxLength={48}
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                placeholder="Brilliant P"
                className="mt-1 w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-sm text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
              />
            </label>

            <label className="block text-xs text-stone-300">
              <span className="text-[11px] uppercase tracking-wider text-stone-400">
                Primary Color
              </span>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="color"
                  disabled={!canEdit}
                  value={safePrimary}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-9 w-11 rounded border border-stone-700 bg-stone-900 p-0.5 cursor-pointer"
                />
                <input
                  type="text"
                  disabled={!canEdit}
                  maxLength={7}
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  placeholder="#7c3aed"
                  className="flex-1 bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-xs font-mono text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                />
              </div>
            </label>

            <label className="block text-xs text-stone-300">
              <span className="text-[11px] uppercase tracking-wider text-stone-400">
                Accent Color
              </span>
              <div className="mt-1 flex items-center gap-2">
                <input
                  type="color"
                  disabled={!canEdit}
                  value={safeAccent}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-9 w-11 rounded border border-stone-700 bg-stone-900 p-0.5 cursor-pointer"
                />
                <input
                  type="text"
                  disabled={!canEdit}
                  maxLength={7}
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  placeholder="#facc15"
                  className="flex-1 bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-xs font-mono text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
                />
              </div>
            </label>

            <label className="block text-xs text-stone-300 sm:col-span-2">
              <span className="text-[11px] uppercase tracking-wider text-stone-400">
                Intro Tagline
              </span>
              <input
                type="text"
                disabled={!canEdit}
                maxLength={120}
                value={introTagline}
                onChange={(e) => setIntroTagline(e.target.value)}
                placeholder="Discover. Learn. Build. Grow."
                className="mt-1 w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
              />
            </label>

            <label className="block text-xs text-stone-300">
              <span className="text-[11px] uppercase tracking-wider text-stone-400">
                Outro Call-To-Action
              </span>
              <input
                type="text"
                disabled={!canEdit}
                maxLength={60}
                value={outroCta}
                onChange={(e) => setOutroCta(e.target.value)}
                placeholder="Save & Share!"
                className="mt-1 w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
              />
            </label>

            <label className="block text-xs text-stone-300">
              <span className="text-[11px] uppercase tracking-wider text-stone-400">
                Outro Handle / Website
              </span>
              <input
                type="text"
                disabled={!canEdit}
                maxLength={64}
                value={outroHandle}
                onChange={(e) => setOutroHandle(e.target.value)}
                placeholder="@yourchannel or school.edu"
                className="mt-1 w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
              />
            </label>

            <label className="block text-xs text-stone-300 sm:col-span-2">
              <span className="text-[11px] uppercase tracking-wider text-stone-400">
                Default Workspace Logo (PNG / JPG / WebP)
              </span>
              <select
                disabled={!canEdit}
                value={logoAssetId}
                onChange={(e) => setLogoAssetId(e.target.value)}
                className="mt-1 w-full bg-stone-900 border border-stone-700 rounded-lg px-3 py-2 text-xs text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
              >
                <option value="">No default logo</option>
                {logoOptions.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.originalFilename}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {validationError && (
            <p role="alert" className="text-xs text-rose-300 bg-rose-950/40 border border-rose-500/40 rounded-lg px-3 py-2">
              {validationError}
            </p>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-stone-800 flex items-center justify-end gap-2 bg-stone-950">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-stone-700 text-xs text-stone-300 hover:border-stone-500"
          >
            Cancel
          </button>
          {canEdit && (
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {busy ? 'Saving…' : 'Save Brand Kit'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
