import { useEffect, useRef, useState } from 'react';
import { Mic, Monitor, Square, Upload, Video } from 'lucide-react';
import type { OwnNarrationModeCode, WebcamLayoutCode } from '../lib/visual-styles.ts';

interface OwnNarrationPanelProps {
  mode: OwnNarrationModeCode;
  webcamLayout: WebcamLayoutCode;
  canEdit: boolean;
  onModeChange: (mode: OwnNarrationModeCode) => void;
  onWebcamLayoutChange: (layout: WebcamLayoutCode) => void;
  onUploadRecordedFile: (file: File) => Promise<void>;
}

export function OwnNarrationPanel({
  mode,
  webcamLayout,
  canEdit,
  onModeChange,
  onWebcamLayoutChange,
  onUploadRecordedFile,
}: OwnNarrationPanelProps) {
  const [recording, setRecording] = useState<'none' | 'audio' | 'webcam' | 'screen'>('none');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lastFile, setLastFile] = useState<File | null>(null);
  const [seconds, setSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = recorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setRecording('none');
  };

  const startCapture = async (kind: 'audio' | 'webcam' | 'screen') => {
    setStatusNote(null);
    if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') {
      setStatusNote('Recording requires HTTPS or a browser supporting media capture.');
      return;
    }
    try {
      let stream: MediaStream;
      if (kind === 'audio') {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } else if (kind === 'webcam') {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      } else {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      }
      streamRef.current = stream;
      chunksRef.current = [];
      const candidates =
        kind === 'audio'
          ? ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg', 'audio/mp4']
          : ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
      const preferredMime =
        candidates.find((mime) => {
          try {
            return MediaRecorder.isTypeSupported(mime);
          } catch {
            return false;
          }
        }) ?? '';
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const effectiveMime = recorder.mimeType || preferredMime || (kind === 'audio' ? 'audio/webm' : 'video/webm');
        const blob = new Blob(chunksRef.current, { type: effectiveMime });
        if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
        const url = URL.createObjectURL(blob);
        previewUrlRef.current = url;
        setPreviewUrl(url);
        const ext = effectiveMime.includes('mp4')
          ? 'mp4'
          : effectiveMime.includes('ogg')
            ? 'ogg'
            : 'webm';
        const file = new File([blob], `brilliantp-${kind}-${Date.now()}.${ext}`, {
          type: effectiveMime.split(';')[0] || effectiveMime,
        });
        setLastFile(file);
        setStatusNote(`Captured ${kind} clip ready to save to Media library.`);
      };

      setSeconds(0);
      setRecording(kind);
      recorder.start();
      timerRef.current = window.setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      setStatusNote(
        err instanceof Error
          ? err.message
          : 'Permission denied or capture device unavailable in this browser.',
      );
      setRecording('none');
    }
  };

  const isVideoClip = lastFile?.type.startsWith('video/');

  return (
    <div className="rounded-md border border-amber-500/30 bg-amber-950/15 p-3 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-amber-200">Own Narration & Capture</span>
        <span className="text-[11px] text-stone-400">
          Overrides AI duration, voice & language dropdowns
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => onModeChange('upload')}
          className={`flex flex-col items-center gap-1 rounded border p-2 transition-colors ${
            mode === 'upload'
              ? 'border-amber-400 bg-amber-500/15 text-amber-100'
              : 'border-stone-800 bg-stone-950 text-stone-300 hover:border-stone-600'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload</span>
        </button>
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => onModeChange('record_audio')}
          className={`flex flex-col items-center gap-1 rounded border p-2 transition-colors ${
            mode === 'record_audio'
              ? 'border-amber-400 bg-amber-500/15 text-amber-100'
              : 'border-stone-800 bg-stone-950 text-stone-300 hover:border-stone-600'
          }`}
        >
          <Mic className="w-3.5 h-3.5" />
          <span>Record Audio</span>
        </button>
        <button
          type="button"
          disabled={!canEdit}
          onClick={() => onModeChange('record_webcam')}
          className={`flex flex-col items-center gap-1 rounded border p-2 transition-colors ${
            mode === 'record_webcam'
              ? 'border-amber-400 bg-amber-500/15 text-amber-100'
              : 'border-stone-800 bg-stone-950 text-stone-300 hover:border-stone-600'
          }`}
        >
          <Video className="w-3.5 h-3.5" />
          <span>Record Webcam</span>
        </button>
      </div>

      {mode === 'record_webcam' && (
        <div className="space-y-1.5">
          <span className="text-stone-300 block">Webcam track usage</span>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['audio_only', 'Audio in Video'],
                ['pip_circle', 'PiP Circle'],
                ['split_screen', 'Split / Top-Bottom'],
              ] as const
            ).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => onWebcamLayoutChange(code)}
                className={`rounded border px-2 py-1 text-[11px] ${
                  webcamLayout === code
                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                    : 'border-stone-800 bg-stone-950 text-stone-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {recording === 'none' ? (
          <>
            {mode === 'record_audio' && (
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => void startCapture('audio')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold"
              >
                <Mic className="w-3.5 h-3.5" /> Start mic recording
              </button>
            )}
            {mode === 'record_webcam' && (
              <button
                type="button"
                disabled={!canEdit}
                onClick={() => void startCapture('webcam')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-stone-950 font-semibold"
              >
                <Video className="w-3.5 h-3.5" /> Start webcam capture
              </button>
            )}
            <button
              type="button"
              disabled={!canEdit}
              onClick={() => void startCapture('screen')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-stone-700 hover:border-amber-400 text-stone-200"
            >
              <Monitor className="w-3.5 h-3.5" /> Screen recorder (Beta)
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-red-600 hover:bg-red-500 text-white font-semibold"
          >
            <Square className="w-3.5 h-3.5" /> Stop recording ({seconds}s)
          </button>
        )}
      </div>

      {statusNote && <p className="text-[11px] text-amber-200">{statusNote}</p>}

      {previewUrl && lastFile && (
        <div className="space-y-2 pt-1">
          {isVideoClip ? (
            <video src={previewUrl} controls className="w-full max-h-40 rounded border border-stone-800 bg-black" />
          ) : (
            <audio src={previewUrl} controls className="w-full" />
          )}
          <button
            type="button"
            disabled={!canEdit}
            onClick={() => void onUploadRecordedFile(lastFile)}
            className="px-3 py-1.5 rounded border border-emerald-500/50 bg-emerald-950/30 hover:bg-emerald-900/40 text-emerald-200 text-xs font-medium"
          >
            Save capture to Media library & link
          </button>
        </div>
      )}
    </div>
  );
}
