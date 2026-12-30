import { useEffect, useState } from 'react';
import { Download, Scissors, X } from 'lucide-react';

interface MediaPreviewModalProps {
  asset: {
    id: string;
    originalFilename: string;
    mimeType: string;
  };
  signedUrl: string;
  canEdit: boolean;
  onClose: () => void;
  onCreateTrimDraft: (input: {
    assetId: string;
    filename: string;
    startSeconds: number;
    endSeconds: number;
  }) => void;
}

function fmtTime(sec: number): string {
  const s = Math.max(0, sec);
  const mins = Math.floor(s / 60);
  const rem = (s % 60).toFixed(1).padStart(4, '0');
  return `${mins}:${rem}`;
}

export function MediaPreviewModal({
  asset,
  signedUrl,
  canEdit,
  onClose,
  onCreateTrimDraft,
}: MediaPreviewModalProps) {
  const [duration, setDuration] = useState(60);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(30);

  const isVideo = asset.mimeType.startsWith('video/');
  const isAudio = asset.mimeType.startsWith('audio/');
  const isImage = asset.mimeType.startsWith('image/');

  useEffect(() => {
    setStartSec(0);
    setEndSec(30);
    setDuration(60);
  }, [asset.id]);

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

  const handleLoadedMetadata = (rawDuration: number) => {
    if (Number.isFinite(rawDuration) && rawDuration > 0) {
      const clamped = Math.round(rawDuration * 10) / 10;
      setDuration(clamped);
      setStartSec(0);
      setEndSec(clamped);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="media-preview-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-stone-700 bg-stone-950 text-stone-100 shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="media-preview-title" className="text-sm font-semibold truncate">
              {asset.originalFilename}
            </h2>
            <p className="text-xs text-stone-400">{asset.mimeType}</p>
          </div>
          <button
            type="button"
            aria-label="Close media preview"
            onClick={onClose}
            className="p-1.5 rounded-md text-stone-400 hover:text-stone-100 hover:bg-stone-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isVideo && (
            <video
              controls
              autoPlay
              playsInline
              preload="metadata"
              src={signedUrl}
              onLoadedMetadata={(e) => handleLoadedMetadata(e.currentTarget.duration)}
              className="w-full max-h-[55vh] rounded-md bg-black"
            />
          )}
          {isAudio && (
            <div className="rounded-md border border-stone-800 bg-stone-900/60 p-6">
              <audio
                controls
                src={signedUrl}
                onLoadedMetadata={(e) => handleLoadedMetadata(e.currentTarget.duration)}
                className="w-full"
              />
            </div>
          )}
          {isImage && (
            <img
              src={signedUrl}
              alt={asset.originalFilename}
              className="max-h-[50vh] mx-auto rounded-md border border-stone-800 object-contain"
            />
          )}

          {(isVideo || isAudio) && (
            <div className="rounded-md border border-stone-800 bg-stone-900/50 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-stone-300">
                <span>Trim markers</span>
                <span className="text-amber-300">
                  {fmtTime(startSec)} → {fmtTime(endSec)} ({Math.max(0, endSec - startSec).toFixed(1)}s)
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs text-stone-400">
                <label className="space-y-1">
                  <span>Start ({fmtTime(startSec)})</span>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, endSec - 1)}
                    step={0.5}
                    value={startSec}
                    onChange={(e) => setStartSec(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </label>
                <label className="space-y-1">
                  <span>End ({fmtTime(endSec)})</span>
                  <input
                    type="range"
                    min={Math.min(duration, startSec + 1)}
                    max={Math.max(1, duration)}
                    step={0.5}
                    value={endSec}
                    onChange={(e) => setEndSec(Number(e.target.value))}
                    className="w-full accent-amber-400"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      onCreateTrimDraft({
                        assetId: asset.id,
                        filename: asset.originalFilename,
                        startSeconds: startSec,
                        endSeconds: endSec,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-semibold"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    Use in Lossless Cut & Trim
                  </button>
                )}
                <a
                  href={signedUrl.replace(/[?&]inline=1\b/, '')}
                  download={asset.originalFilename}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-stone-700 hover:border-stone-500 text-xs font-medium text-stone-100"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download file
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
