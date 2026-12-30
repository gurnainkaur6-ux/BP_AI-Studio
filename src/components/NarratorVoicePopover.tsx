import { useEffect, useState } from 'react';
import { Check, Mic, Play, Square, X } from 'lucide-react';
import {
  NARRATOR_VOICES,
  type NarratorVoiceOption,
  type VoiceGenderCode,
} from '../lib/visual-styles.ts';

interface NarratorVoicePopoverProps {
  selectedVoiceId: string;
  dualVoiceConversational: boolean;
  canEdit: boolean;
  onSelectVoice: (voiceId: string, gender: VoiceGenderCode) => void;
  onToggleConversational: (enabled: boolean) => void;
  onOpenVoiceCloneLedger: () => void;
  onClose: () => void;
}

export function NarratorVoicePopover({
  selectedVoiceId,
  dualVoiceConversational,
  canEdit,
  onSelectVoice,
  onToggleConversational,
  onOpenVoiceCloneLedger,
  onClose,
}: NarratorVoicePopoverProps) {
  const [previewingId, setPreviewingId] = useState<string | null>(null);

  const femaleVoices = NARRATOR_VOICES.filter((v) => v.gender === 'female');
  const maleVoices = NARRATOR_VOICES.filter((v) => v.gender === 'male');

  const stopPreview = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPreviewingId(null);
  };

  const handlePreview = (voice: NarratorVoiceOption) => {
    if (previewingId === voice.id) {
      stopPreview();
      return;
    }
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `Welcome to Brilliant P Studio. This is ${voice.label}, ${voice.toneHint.toLowerCase()}.`,
    );
    utterance.pitch = voice.pitch;
    utterance.rate = voice.rate;
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) =>
      voice.gender === 'female'
        ? /female|zira|samantha|victoria|karen|susan|aria|jenny/i.test(v.name)
        : /male|david|mark|daniel|alex|fred|guy|christopher/i.test(v.name),
    );
    if (matched) utterance.voice = matched;
    utterance.onend = () => setPreviewingId(null);
    utterance.onerror = () => setPreviewingId(null);
    setPreviewingId(voice.id);
    window.speechSynthesis.speak(utterance);
  };

  const activeVoice =
    NARRATOR_VOICES.find((v) => v.id === selectedVoiceId) ?? NARRATOR_VOICES[0]!;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        stopPreview();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Narrator voice selector"
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={() => {
        stopPreview();
        onClose();
      }}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-stone-700 bg-stone-950 text-stone-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-stone-800 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-stone-100">Narrator voice</h2>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handlePreview(activeVoice)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-purple-300 hover:text-purple-200 transition-colors"
            >
              {previewingId === activeVoice.id ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop preview
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Preview voices
                </>
              )}
            </button>
            <button
              type="button"
              aria-label="Close narrator voice selector"
              onClick={() => {
                stopPreview();
                onClose();
              }}
              className="p-1 rounded-md text-stone-400 hover:text-stone-100 hover:bg-stone-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-lg border border-stone-800 bg-stone-900/60 px-4 py-3">
            <div className="flex items-start gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={dualVoiceConversational}
                aria-label="Toggle Conversational dual-voice mode"
                disabled={!canEdit}
                onClick={() => onToggleConversational(!dualVoiceConversational)}
                className={`mt-0.5 w-10 h-6 rounded-full transition-colors relative shrink-0 disabled:opacity-50 ${
                  dualVoiceConversational ? 'bg-purple-600' : 'bg-stone-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                    dualVoiceConversational ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
              <div>
                <p className="text-sm font-medium text-stone-100">
                  Conversational
                </p>
                <p className="text-xs text-stone-400 mt-0.5">
                  Two voices read the same script. Visuals stay the same.
                </p>
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="rounded-lg border border-stone-800 bg-stone-900/30 overflow-hidden">
              <p className="px-3 py-2 text-[11px] font-semibold tracking-wider uppercase text-stone-400 border-b border-stone-800">
                Female Voices
              </p>
              <div className="divide-y divide-stone-800/70">
                {femaleVoices.map((voice) => {
                  const selected = selectedVoiceId === voice.id;
                  return (
                    <div
                      key={voice.id}
                      className={`flex items-center justify-between px-3 py-2 transition-colors ${
                        selected ? 'bg-purple-500/15 text-purple-100' : 'hover:bg-stone-900/70'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => {
                          onSelectVoice(voice.id, 'female');
                        }}
                        className="flex-1 text-left flex items-center gap-2 min-w-0 disabled:opacity-60"
                      >
                        <span className="text-sm font-medium truncate">{voice.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-purple-300 shrink-0" />}
                      </button>
                      <button
                        type="button"
                        aria-label={`Preview ${voice.label}`}
                        onClick={() => handlePreview(voice)}
                        className="p-1 rounded text-stone-400 hover:text-purple-300 shrink-0"
                      >
                        {previewingId === voice.id ? (
                          <Square className="w-3 h-3 fill-current" />
                        ) : (
                          <Play className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg border border-stone-800 bg-stone-900/30 overflow-hidden">
              <p className="px-3 py-2 text-[11px] font-semibold tracking-wider uppercase text-stone-400 border-b border-stone-800">
                Male Voices
              </p>
              <div className="divide-y divide-stone-800/70">
                {maleVoices.map((voice) => {
                  const selected = selectedVoiceId === voice.id;
                  return (
                    <div
                      key={voice.id}
                      className={`flex items-center justify-between px-3 py-2 transition-colors ${
                        selected ? 'bg-purple-500/15 text-purple-100' : 'hover:bg-stone-900/70'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => {
                          onSelectVoice(voice.id, 'male');
                        }}
                        className="flex-1 text-left flex items-center gap-2 min-w-0 disabled:opacity-60"
                      >
                        <span className="text-sm font-medium truncate">{voice.label}</span>
                        {selected && <Check className="w-3.5 h-3.5 text-purple-300 shrink-0" />}
                      </button>
                      <button
                        type="button"
                        aria-label={`Preview ${voice.label}`}
                        onClick={() => handlePreview(voice)}
                        className="p-1 rounded text-stone-400 hover:text-purple-300 shrink-0"
                      >
                        {previewingId === voice.id ? (
                          <Square className="w-3 h-3 fill-current" />
                        ) : (
                          <Play className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg border border-stone-800 bg-stone-900/30 flex flex-col justify-between overflow-hidden">
              <p className="px-3 py-2 text-[11px] font-semibold tracking-wider uppercase text-stone-400 border-b border-stone-800">
                Voice Clones
              </p>
              <div className="p-4 flex-1 flex flex-col items-center justify-center text-center gap-2">
                <Mic className="w-5 h-5 text-purple-300" />
                <button
                  type="button"
                  onClick={() => {
                    stopPreview();
                    onOpenVoiceCloneLedger();
                    onClose();
                  }}
                  className="text-sm font-medium text-purple-300 hover:text-purple-200 underline-offset-2 hover:underline"
                >
                  + Add Voice Clone
                </button>
                <p className="text-[11px] text-stone-400 leading-relaxed">
                  Requires signed consent in your workspace Voice Consent Ledger.
                </p>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-stone-400">
            Voice previews use your browser&apos;s free built-in speech synthesizer — no paid voice API keys required.
          </p>
        </div>
      </div>
    </div>
  );
}
