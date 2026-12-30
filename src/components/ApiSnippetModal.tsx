import { useEffect, useState } from 'react';
import { Check, Code2, Copy, X } from 'lucide-react';

interface ApiSnippetModalProps {
  workspaceId: string;
  onClose: () => void;
}

export function ApiSnippetModal({ workspaceId, onClose }: ApiSnippetModalProps) {
  const [lang, setLang] = useState<'curl' | 'ts'>('curl');
  const [copied, setCopied] = useState(false);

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

  const safeWorkspaceId = workspaceId || '<WORKSPACE_ID>';
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-brilliant-p-host';

  const curlSnippet = `# Create a draft video project in Brilliant P
curl -X POST "${origin}/api/workspaces/${safeWorkspaceId}/projects" \\
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "title": "Digital Footprint Basics",
    "engineType": "whiteboard",
    "visualStyle": "sketch-whiteboard",
    "voiceLanguage": "en",
    "voiceGender": "female",
    "penInHand": true,
    "audioOnly": false,
    "aspectRatio": "16:9",
    "targetDurationSeconds": 60,
    "prompt": "Explain 2FA, location permissions, and password managers."
  }'

# Queue a render job for that project
curl -X POST "${origin}/api/workspaces/${safeWorkspaceId}/renders" \\
  -H "Authorization: Bearer <FIREBASE_ID_TOKEN>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "projectId": "<PROJECT_ID>",
    "idempotencyKey": "api-job-001",
    "durationSeconds": 60
  }'`;

  const tsSnippet = `const headers = {
  Authorization: \`Bearer \${idToken}\`,
  'Content-Type': 'application/json',
};

const createRes = await fetch(
  '${origin}/api/workspaces/${safeWorkspaceId}/projects',
  {
    method: 'POST',
    headers,
    body: JSON.stringify({
      title: 'Digital Footprint Basics',
      engineType: 'whiteboard',
      visualStyle: 'sketch-whiteboard',
      voiceLanguage: 'en',
      voiceGender: 'female',
      penInHand: true,
      audioOnly: false,
      aspectRatio: '16:9',
      targetDurationSeconds: 60,
      prompt: 'Explain 2FA, location permissions, and password managers.',
    }),
  },
);
const { project } = await createRes.json();

await fetch(
  '${origin}/api/workspaces/${safeWorkspaceId}/renders',
  {
    method: 'POST',
    headers,
    body: JSON.stringify({
      projectId: project.id,
      idempotencyKey: \`job-\${project.id}\`,
      durationSeconds: 60,
    }),
  },
);`;

  const activeCode = lang === 'curl' ? curlSnippet : tsSnippet;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-snippet-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-stone-700 bg-stone-950 text-stone-100 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-stone-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Code2 className="w-5 h-5 text-amber-400" />
            <div>
              <h2 id="api-snippet-title" className="text-base font-semibold">
                Brilliant P REST API
              </h2>
              <p className="text-xs text-stone-400">
                Read-only usage examples using your signed-in workspace Bearer token.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close API examples"
            onClick={onClose}
            className="p-1.5 rounded-md text-stone-400 hover:text-stone-100 hover:bg-stone-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1 rounded-md border border-stone-800 bg-stone-900 p-1">
              <button
                type="button"
                onClick={() => setLang('curl')}
                className={`px-3 py-1 rounded text-xs font-medium ${
                  lang === 'curl' ? 'bg-stone-100 text-stone-950' : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                cURL
              </button>
              <button
                type="button"
                onClick={() => setLang('ts')}
                className={`px-3 py-1 rounded text-xs font-medium ${
                  lang === 'ts' ? 'bg-stone-100 text-stone-950' : 'text-stone-400 hover:text-stone-100'
                }`}
              >
                TypeScript
              </button>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-stone-700 hover:border-amber-400 text-xs text-stone-200"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy snippet'}
            </button>
          </div>

          <pre className="rounded-lg border border-stone-800 bg-stone-900 p-4 text-xs text-stone-200 overflow-x-auto leading-relaxed">
            <code>{activeCode}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
