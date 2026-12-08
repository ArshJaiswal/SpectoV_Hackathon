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
    <div className="fixed inset-0 z-50 bg-zinc-950/35 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl bg-white border border-zinc-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-[0.18em] text-zinc-400">
              Cross-Device Continuity
            </div>
            <h3 className="font-serif-editorial text-2xl text-zinc-950">
              Resume on another device
            </h3>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-zinc-100 text-zinc-400 hover:text-zinc-950 cursor-pointer">
            <X className="w-4 h-4" strokeWidth={1.4} />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left: QR + Code */}
          <div className="flex flex-col items-center p-5 bg-zinc-50 border border-zinc-200 space-y-4">
            <div className="p-3 bg-white border border-zinc-200">
              <QRCodeSVG value={handoffUrl} size={148} />
            </div>
            <div className="text-center">
              <div className="text-[10px] uppercase tracking-[0.18em] text-zinc-400">
                Handoff Code
              </div>
              <div className="text-2xl font-mono font-semibold tracking-[0.25em] text-zinc-950 mt-1">
                {handoffCode}
              </div>
            </div>
            <div className="flex items-center gap-2 w-full">
              <button
                onClick={copyLink}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-white hover:bg-zinc-100 border border-zinc-200 text-[11px] uppercase tracking-[0.12em] text-zinc-800 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-zinc-950" strokeWidth={1.5} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.4} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={() => window.open(`${handoffUrl}&persona=tablet`, '_blank')}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 bg-[#0a0a0a] hover:bg-zinc-800 text-[11px] uppercase tracking-[0.12em] font-medium text-white cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.4} />
                Tablet B
              </button>
            </div>
          </div>

          {/* Right: Join by Code + Sessions */}
          <div className="flex flex-col gap-4">
            <form onSubmit={handleJoinByCode} className="p-4 bg-zinc-50 border border-zinc-200 space-y-2.5">
              <label className="text-[10px] uppercase tracking-[0.16em] font-medium text-zinc-500 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" strokeWidth={1.4} />
                Resume by Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="A7K9P2"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="flex-1 bg-white border border-zinc-200 focus:border-zinc-950 px-3 py-2 text-xs font-mono uppercase tracking-widest text-zinc-950 outline-none placeholder:text-zinc-400"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1 px-4 py-2 bg-[#0a0a0a] hover:bg-zinc-800 text-white text-[11px] uppercase tracking-[0.12em] font-medium cursor-pointer"
                >
                  Join
                  <ArrowRight className="w-3 h-3" strokeWidth={1.5} />
                </button>
              </div>
              {joinError && <div className="text-[11px] text-zinc-600">{joinError}</div>}
            </form>

            <div className="flex-1 p-4 bg-zinc-50 border border-zinc-200 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-[10px] uppercase tracking-[0.16em] font-medium text-zinc-500 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" strokeWidth={1.4} />
                  Saved Sessions
                </span>
                <button
                  onClick={handleCreateNewWorkspace}
                  className="text-[10px] uppercase tracking-[0.14em] text-zinc-700 hover:text-zinc-950 font-medium cursor-pointer"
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
                    className={`w-full text-left p-2.5 border text-xs transition cursor-pointer ${
                      s.sessionId === sessionId
                        ? 'bg-[#0a0a0a] text-white border-[#0a0a0a]'
                        : 'bg-white border-zinc-200 text-zinc-800 hover:border-zinc-950'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium truncate">{s.dashboardTitle}</span>
                      <span
                        className={`font-mono text-[10px] ${
                          s.sessionId === sessionId ? 'text-zinc-300' : 'text-zinc-500'
                        }`}
                      >
                        {s.handoffCode}
                      </span>
                    </div>
                    <div
                      className={`text-[10px] mt-0.5 ${
                        s.sessionId === sessionId ? 'text-zinc-400' : 'text-zinc-400'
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
