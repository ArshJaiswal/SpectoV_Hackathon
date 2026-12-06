import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { WsClientMessage, WsServerMessage } from '../../shared/types';
import { connectMongo, isMongoConnected } from './db/mongo';
import { sessionStore } from './store/sessionStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 4000;

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// ---------- REST API Routes ----------

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'statesync-server',
    mongoConnected: isMongoConnected(),
    uptimeSec: Math.round(process.uptime()),
  });
});

app.get('/api/sessions', async (_req, res) => {
  try {
    const sessions = await sessionStore.listSessions();
    res.json({ sessions, mongoConnected: isMongoConnected() });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.post('/api/sessions', async (req, res) => {
  try {
    const requestedId =
      typeof req.body?.sessionId === 'string' && req.body.sessionId.trim()
        ? req.body.sessionId.trim()
        : `ws_${Date.now().toString(36)}`;
    const session = await sessionStore.getOrCreateSession(requestedId);
    res.status(201).json({
      snapshot: sessionStore.toSnapshot(session),
      mongoConnected: isMongoConnected(),
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/sessions/:sessionId', async (req, res) => {
  try {
    const session = await sessionStore.getOrCreateSession(req.params.sessionId);
    res.json({
      snapshot: sessionStore.toSnapshot(session),
      recentOps: session.ops.slice(-60).reverse(),
      conflicts: session.conflicts,
      mongoConnected: isMongoConnected(),
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

app.get('/api/handoff/:code', async (req, res) => {
  try {
    const session = await sessionStore.findSessionByHandoffCode(req.params.code);
    if (!session) {
      res.status(404).json({ error: 'Handoff code not found. Check the 6-character code and try again.' });
      return;
    }
    res.json({
      sessionId: session.sessionId,
      handoffCode: session.handoffCode,
      dashboardTitle: session.state.unsavedWork.dashboardTitle,
      currentStage: session.state.workflow.currentStage,
      lastDeviceLabel: session.state.lastDeviceLabel,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

// Serve built React frontend when running in production
const clientDistDir = path.resolve(__dirname, '../../client/dist');
app.use(express.static(clientDistDir));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
    next();
    return;
  }
  res.sendFile(path.join(clientDistDir, 'index.html'), (err) => {
    if (err) next();
  });
});

// ---------- HTTP + WebSocket Sync Mesh ----------

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface ClientMeta {
  ws: WebSocket;
  sessionId: string;
  deviceId: string;
}

const roomClients = new Map<string, Set<ClientMeta>>();

function sendWs(ws: WebSocket, msg: WsServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastToRoom(sessionId: string, msg: WsServerMessage, excludeDeviceId?: string): void {
  const clients = roomClients.get(sessionId);
  if (!clients) return;
  for (const client of clients) {
    if (excludeDeviceId && client.deviceId === excludeDeviceId) continue;
    sendWs(client.ws, msg);
  }
}

wss.on('connection', (ws) => {
  let meta: ClientMeta | null = null;

  ws.on('message', async (raw) => {
    let msg: WsClientMessage;
    try {
      msg = JSON.parse(raw.toString()) as WsClientMessage;
    } catch {
      sendWs(ws, { type: 'ERROR', message: 'Invalid JSON packet' });
      return;
    }

    if (msg.type === 'JOIN_SESSION') {
      const { sessionId, device, lastAckSeq, pendingOps } = msg;
      meta = { ws, sessionId, deviceId: device.deviceId };

      if (!roomClients.has(sessionId)) {
        roomClients.set(sessionId, new Set());
      }
      roomClients.get(sessionId)!.add(meta);

      const session = await sessionStore.getOrCreateSession(sessionId);
      const missedOps = session.ops.filter((o) => (o.serverSeq ?? 0) > lastAckSeq);

      let ackedOpIds: string[] = [];
      let conflicts = session.conflicts;

      if (pendingOps && pendingOps.length > 0) {
        const result = await sessionStore.applyIncomingOps(sessionId, pendingOps);
        ackedOpIds = result.ackedOpIds;
        conflicts = [...session.conflicts];

        if (result.acceptedOps.length > 0) {
          broadcastToRoom(
            sessionId,
            {
              type: 'OPS_BROADCAST',
              ops: result.acceptedOps,
              serverSeq: result.serverSeq,
              senderDeviceId: device.deviceId,
              vectorClock: result.vectorClock,
            },
            device.deviceId
          );
        }
      }

      const devices = await sessionStore.updateDevicePresence(sessionId, device);
      const updatedSession = await sessionStore.getOrCreateSession(sessionId);

      sendWs(ws, {
        type: 'SESSION_SYNC',
        snapshot: sessionStore.toSnapshot(updatedSession),
        missedOps,
        conflicts,
        ackedOpIds,
      });

      broadcastToRoom(sessionId, {
        type: 'PRESENCE_UPDATE',
        devices,
      });
      return;
    }

    if (msg.type === 'PUSH_OPS') {
      const result = await sessionStore.applyIncomingOps(msg.sessionId, msg.ops);
      sendWs(ws, {
        type: 'OPS_ACK',
        ackedOpIds: result.ackedOpIds,
        serverSeq: result.serverSeq,
        conflicts: result.conflicts,
      });

      if (result.acceptedOps.length > 0) {
        broadcastToRoom(
          msg.sessionId,
          {
            type: 'OPS_BROADCAST',
            ops: result.acceptedOps,
            serverSeq: result.serverSeq,
            senderDeviceId: msg.deviceId,
            vectorClock: result.vectorClock,
          },
          msg.deviceId
        );
      }
      return;
    }

    if (msg.type === 'HEARTBEAT') {
      const devices = await sessionStore.updateDevicePresence(msg.sessionId, msg.device);
      broadcastToRoom(msg.sessionId, {
        type: 'PRESENCE_UPDATE',
        devices,
      });
      return;
    }

    if (msg.type === 'SAVE_COMMIT') {
      await sessionStore.commitCheckpoint(msg.sessionId, msg.timestamp);
      broadcastToRoom(msg.sessionId, {
        type: 'SESSION_COMMITTED',
        timestamp: msg.timestamp,
        byDeviceId: msg.deviceId,
      });
      return;
    }

    if (msg.type === 'RESET_SESSION') {
      const reset = await sessionStore.resetSession(msg.sessionId, msg.deviceId);
      broadcastToRoom(msg.sessionId, {
        type: 'SESSION_SYNC',
        snapshot: sessionStore.toSnapshot(reset),
        missedOps: [],
        conflicts: [],
        ackedOpIds: [],
      });
    }
  });

  ws.on('close', async () => {
    if (!meta) return;
    const set = roomClients.get(meta.sessionId);
    if (set) {
      set.delete(meta);
      if (set.size === 0) roomClients.delete(meta.sessionId);
    }
    const devices = await sessionStore.markDeviceOffline(meta.sessionId, meta.deviceId);
    broadcastToRoom(meta.sessionId, {
      type: 'PRESENCE_UPDATE',
      devices,
    });
  });
});

async function bootstrap() {
  await connectMongo();
  // Seed default demo workspace so handoff/session list works immediately
  await sessionStore.getOrCreateSession('revops-q4-studio');
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[StateSync Server] Listening on http://localhost:${PORT} (WS: /ws)`);
  });
}

bootstrap();
