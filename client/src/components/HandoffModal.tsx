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
      onSwitchSession(`ws_${Date.now().toString(36)}`);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/35 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-white border border-zinc-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-zinc-950" />
            <div>
              <h3 className="text-sm font-semibold text-zinc-950">Cross-Device Handoff</h3>
              <p className="text-[11px] text-zinc-500">
                Scan QR, enter the 6-char code on another device, or open Tablet B.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-zinc-100 text-zinc-400 hover:text-zinc-950 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Left: QR + Code */}
          <div className="flex flex-col items-center p-5 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-4">
            <div className="p-3 bg-white rounded-2xl border border-zinc-200 shadow-sm">
              <QRCodeSVG value={handoffUrl} size={148} />
            </div>
            <div className="text-center">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500">
                Handoff Code
              </div>
              <div className="text-2xl font-mono font-bold tracking-[0.25em] text-zinc-950 mt-0.5">
                {handoffCode}
              </div>
            </div>
            <div className="flex items-center gap-2 w-full">
              <button
                onClick={copyLink}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-full bg-white hover:bg-zinc-100 border border-zinc-200 text-xs text-zinc-800 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-zinc-950" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Link'}
              </button>
              <button
                onClick={() => window.open(`${handoffUrl}&persona=tablet`, '_blank')}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-full bg-zinc-950 hover:bg-zinc-800 text-xs font-semibold text-white cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Tablet B
              </button>
            </div>
          </div>

          {/* Right: Join by Code + Sessions */}
          <div className="flex flex-col gap-4">
            <form onSubmit={handleJoinByCode} className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-2.5">
              <label className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5 text-zinc-500" />
                Resume by Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  placeholder="A7K9P2"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="flex-1 bg-white border border-zinc-200 focus:border-zinc-950 rounded-xl px-3 py-1.5 text-xs font-mono uppercase tracking-widest text-zinc-950 outline-none placeholder:text-zinc-400"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Join
                </button>
              </div>
              {joinError && <div className="text-[11px] text-zinc-600">{joinError}</div>}
            </form>

            <div className="flex-1 p-4 rounded-2xl bg-zinc-50 border border-zinc-200 flex flex-col min-h-0">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-zinc-500" />
                  Saved Sessions
                </span>
                <button
                  onClick={handleCreateNewWorkspace}
                  className="text-[11px] text-zinc-700 hover:text-zinc-950 font-medium cursor-pointer"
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
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition cursor-pointer ${
                      s.sessionId === sessionId
                        ? 'bg-zinc-950 text-white border-zinc-950'
                        : 'bg-white border-zinc-200 text-zinc-800 hover:border-zinc-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold truncate">{s.dashboardTitle}</span>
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
                        s.sessionId === sessionId ? 'text-zinc-300' : 'text-zinc-400'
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
