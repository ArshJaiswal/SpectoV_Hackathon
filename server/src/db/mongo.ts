import mongoose, { Schema } from 'mongoose';

const SessionSchema = new Schema(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    handoffCode: { type: String, required: true, index: true },
    state: { type: Schema.Types.Mixed, required: true },
    vectorClock: { type: Schema.Types.Mixed, default: {} },
    serverSeq: { type: Number, default: 0 },
    opCount: { type: Number, default: 0 },
    devices: { type: [Schema.Types.Mixed], default: [] },
  },
  { timestamps: true, minimize: false }
);

const StateOpSchema = new Schema(
  {
    opId: { type: String, required: true, unique: true, index: true },
    sessionId: { type: String, required: true, index: true },
    serverSeq: { type: Number, required: true, index: true },
    deviceId: { type: String, required: true },
    deviceLabel: { type: String, required: true },
    deviceType: { type: String, required: true },
    timestamp: { type: Number, required: true },
    hlc: { type: String, required: true },
    clock: { type: Schema.Types.Mixed, default: {} },
    category: { type: String, required: true },
    path: { type: String, required: true },
    value: { type: Schema.Types.Mixed },
    prevValue: { type: Schema.Types.Mixed },
    description: { type: String, default: '' },
  },
  { timestamps: true, minimize: false }
);

StateOpSchema.index({ sessionId: 1, serverSeq: 1 });

const ConflictSchema = new Schema(
  {
    conflictId: { type: String, required: true, unique: true },
    sessionId: { type: String, required: true, index: true },
    path: { type: String, required: true },
    category: { type: String, required: true },
    label: { type: String, required: true },
    detectedAt: { type: Number, required: true },
    localOp: { type: Schema.Types.Mixed, required: true },
    remoteOp: { type: Schema.Types.Mixed, required: true },
    status: { type: String, enum: ['unresolved', 'resolved'], default: 'unresolved' },
    resolution: { type: String },
    resolvedValue: { type: Schema.Types.Mixed },
  },
  { timestamps: true, minimize: false }
);

export const SessionModel =
  mongoose.models.Session || mongoose.model('Session', SessionSchema);
export const StateOpModel =
  mongoose.models.StateOp || mongoose.model('StateOp', StateOpSchema);
export const ConflictModel =
  mongoose.models.Conflict || mongoose.model('Conflict', ConflictSchema);

let mongoReady = false;

export async function connectMongo(): Promise<boolean> {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/statesync';
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 3000,
    });
    mongoReady = true;
    console.log(`[MongoDB] Connected to ${uri}`);
    return true;
  } catch (err) {
    mongoReady = false;
    console.warn(
      `[MongoDB] Could not connect to ${uri} (${(err as Error).message}). Running with in-memory fallback until MongoDB is reachable.`
    );
    return false;
  }
}

export function isMongoConnected(): boolean {
  return mongoReady && mongoose.connection.readyState === 1;
}
