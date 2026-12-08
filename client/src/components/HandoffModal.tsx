import React, { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowRight, Check, Copy, ExternalLink, History, KeyRound, X } from 'lucide-react';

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
      onSwitchSession(`ws_${Date.now().toString(36)}`);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-blue-50/70 to-violet-50/70">
          <div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-blue-600 font-semibold">
              Cross-Device Continuity
            </div>
            <h3 className="font-serif-editorial text-2xl text-slate-900">
              Resume on another device
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white text-slate-400 hover:text-slate-900 cursor-pointer">
            <X className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left: QR + Code */}
          <div className="flex flex-col items-center p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="p-3 rounded-xl bg-white border border-slate-200 shadow-xs">
              <QRCodeSVG value={handoffUrl} size={148} fgColor="#1e3a8a" />
            </div>
            <div className="text-center">
              <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400">
                Handoff Code
              </div>
              <div className="text-2xl font-mono font-bold tracking-[0.25em] text-blue-600 mt-1">
                {handoffCode}
              </div>
            </div>
            <div className="flex items-center gap-2 w-full">
              <button
                onClick={copyLink}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[11px] uppercase tracking-[0.12em] text-slate-800 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.8} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={() => window.open(`${handoffUrl}&persona=tablet`, '_blank')}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-[11px] uppercase tracking-[0.12em] font-semibold text-white cursor-pointer shadow-sm"
              >
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                Tablet B
              </button>
            </div>
          </div>

          {/* Right: Join by Code + Sessions */}
          <div className="flex flex-col gap-4">
            <form onSubmit={handleJoinByCode} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <label className="text-[10px] uppercase tracking-[0.16em] font-semibold text-blue-600 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" strokeWidth={1.5} />
                Resume by Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="A7K9P2"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="flex-1 rounded-lg bg-white border border-slate-200 focus:border-blue-500 px-3 py-2 text-xs font-mono uppercase tracking-widest text-slate-900 outline-none placeholder:text-slate-400"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] uppercase tracking-[0.12em] font-semibold cursor-pointer"
                >
                  Join
                  <ArrowRight className="w-3 h-3" strokeWidth={1.8} />
                </button>
              </div>
              {joinError && <div className="text-[11px] text-rose-600">{joinError}</div>}
            </form>

            <div className="flex-1 p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[10px] uppercase tracking-[0.16em] font-semibold text-slate-500 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-emerald-600" strokeWidth={1.5} />
                  Saved Sessions
                </span>
                <button
                  onClick={handleCreateNewWorkspace}
                  className="text-[10px] uppercase tracking-[0.14em] text-blue-600 hover:text-blue-800 font-semibold cursor-pointer"
                >
                  + New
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
                    className={`w-full text-left p-2.5 rounded-lg border text-xs transition cursor-pointer ${
                      s.sessionId === sessionId
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-white border-slate-200 text-slate-800 hover:border-blue-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold truncate">{s.dashboardTitle}</span>
                      <span
                        className={`font-mono text-[10px] ${
                          s.sessionId === sessionId ? 'text-blue-100' : 'text-blue-600'
                        }`}
                      >
                        {s.handoffCode}
                      </span>
                    </div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        s.sessionId === sessionId ? 'text-blue-100' : 'text-slate-400'
                      }`}
                    >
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
