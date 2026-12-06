import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, History, KeyRound, QrCode, X } from 'lucide-react';

interface SessionListItem {
  sessionId: string;
  handoffCode: string;
  dashboardTitle: string;
  currentStage: number;
  lastUpdatedAt: number;
  lastDeviceLabel: string;
  onlineDevices: number;
  opCount: number;
}

interface HandoffModalProps {
  open: boolean;
  sessionId: string;
  handoffCode: string;
  onClose: () => void;
  onSwitchSession: (newSessionId: string) => void;
}

export const HandoffModal: React.FC<HandoffModalProps> = ({
  open,
  sessionId,
  handoffCode,
  onClose,
  onSwitchSession,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [sessions, setSessions] = useState<SessionListItem[]>([]);

  const handoffUrl = `${window.location.origin}/?session=${encodeURIComponent(sessionId)}`;

  useEffect(() => {
    if (!open) return;
    fetch('/api/sessions')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.sessions)) setSessions(data.sessions);
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(handoffUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    if (!joinCode.trim()) return;
    try {
      const res = await fetch(`/api/handoff/${encodeURIComponent(joinCode.trim())}`);
      if (!res.ok) {
        setJoinError('Handoff code not found.');
        return;
      }
      const data = await res.json();
      onSwitchSession(data.sessionId);
      onClose();
    } catch {
      setJoinError('Server unreachable — cannot resolve code offline.');
    }
  };

  const handleCreateNewWorkspace = async () => {
    try {
      const res = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const data = await res.json();
        onSwitchSession(data.snapshot.sessionId);
        onClose();
      }
    } catch {
      // fallback client-side session id
      onSwitchSession(`ws_${Date.now().toString(36)}`);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-indigo-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Cross-Device Instant Handoff</h3>
              <p className="text-[11px] text-slate-400">
                Scan QR, enter the 6-char code on Tablet/Mobile, or open a simulated second device tab.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left: QR + Handoff Code */}
          <div className="flex flex-col items-center p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="p-3 bg-white rounded-2xl">
              <QRCodeSVG value={handoffUrl} size={148} />
            </div>
            <div className="text-center">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                6-Character Handoff Code
              </div>
              <div className="text-2xl font-mono font-extrabold tracking-[0.25em] text-indigo-300 mt-0.5">
                {handoffCode}
              </div>
            </div>
            <div className="flex items-center gap-2 w-full">
              <button
                onClick={copyLink}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs text-slate-200 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied URL' : 'Copy Link'}
              </button>
              <button
                onClick={() => window.open(`${handoffUrl}&persona=tablet`, '_blank')}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Tablet B
              </button>
            </div>
          </div>

          {/* Right: Join by Code + Saved MongoDB Sessions */}
          <div className="flex flex-col gap-4">
            <form onSubmit={handleJoinByCode} className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
              <label className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
                Resume Another Device by Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="e.g. A7K9P2"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="flex-1 bg-slate-900 border border-slate-700 focus:border-indigo-500 rounded-xl px-3 py-1.5 text-xs font-mono uppercase tracking-widest text-white outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold cursor-pointer"
                >
                  Resume
                </button>
              </div>
              {joinError && <div className="text-[11px] text-rose-400">{joinError}</div>}
            </form>

            <div className="flex-1 p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-emerald-400" />
                  Saved Sessions (MongoDB)
                </span>
                <button
                  onClick={handleCreateNewWorkspace}
                  className="text-[11px] text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer"
                >
                  + New Session
                </button>
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {sessions.map((s) => (
                  <button
                    key={s.sessionId}
                    onClick={() => {
                      onSwitchSession(s.sessionId);
                      onClose();
                    }}
                    className={`w-full text-left p-2 rounded-xl border text-xs transition cursor-pointer ${
                      s.sessionId === sessionId
                        ? 'bg-indigo-600/20 border-indigo-500/50 text-white'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold truncate">{s.dashboardTitle}</span>
                      <span className="font-mono text-[10px] text-indigo-300">{s.handoffCode}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      Stage {s.currentStage} · {s.opCount} ops · {s.lastDeviceLabel}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
