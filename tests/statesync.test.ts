import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOpToState,
  buildRecoveryBrief,
  compareClocks,
  createDefaultOperationalState,
  createHlc,
  evaluateFormula,
  incrementClock,
  mergeClocks,
  shouldFlagConflict,
} from '../shared/stateEngine';
import { StateOp } from '../shared/types';
import { sessionStore } from '../server/src/store/sessionStore';

test('Vector clock comparison detects causal order and concurrency', () => {
  const c1 = { laptopA: 1 };
  const c2 = { laptopA: 2 };
  const c3 = { laptopA: 1, tabletB: 1 };

  assert.equal(compareClocks(c1, c2), 'before');
  assert.equal(compareClocks(c2, c1), 'after');
  assert.equal(compareClocks(c2, c3), 'concurrent');
  assert.equal(compareClocks(c1, { laptopA: 1 }), 'equal');
  assert.deepEqual(mergeClocks(c2, c3), { laptopA: 2, tabletB: 1 });
});

test('Operational state captures unsaved work, temp calculations, partial wizard, and builds RecoveryBrief', () => {
  let state = createDefaultOperationalState('test-sess', 'K9P4M2', 'dev_laptop', 'Laptop A');

  const op1: StateOp = {
    opId: 'op_1',
    sessionId: 'test-sess',
    deviceId: 'dev_laptop',
    deviceLabel: 'Laptop A',
    deviceType: 'laptop',
    timestamp: Date.now(),
    hlc: createHlc(undefined, 'dev_laptop'),
    clock: incrementClock({}, 'dev_laptop'),
    category: 'unsavedWork',
    path: 'unsavedWork.widgets.w_mrr.title',
    value: 'Q4 Net MRR (Draft)',
    description: 'Renamed MRR widget',
  };
  state = applyOpToState(state, op1);
  assert.equal(state.unsavedWork.widgets.w_mrr.dirty, true);
  assert.ok(state.unsavedWork.dirtyFields.includes('unsavedWork.widgets.w_mrr.title'));

  const op2: StateOp = {
    ...op1,
    opId: 'op_2',
    category: 'workflow',
    path: 'workflow.currentStage',
    value: 3,
    description: 'Moved to Stage 3',
  };
  state = applyOpToState(state, op2);

  const op3: StateOp = {
    ...op1,
    opId: 'op_3',
    category: 'tempCalculations',
    path: 'tempCalculations.whatIfGrowthPct',
    value: 24,
    description: 'Adjusted growth slider',
  };
  state = applyOpToState(state, op3);

  const op4: StateOp = {
    ...op1,
    opId: 'op_4',
    category: 'partialActions',
    path: 'partialActions.widgetWizard',
    value: {
      active: true,
      step: 2,
      draftTitle: 'APAC Expansion',
      draftType: 'kpi',
      draftMetric: 'ARR',
      draftAggregation: 'sum',
      draftTarget: '250000',
      draftFormula: 'mrr * 1.2',
    },
    description: 'Paused widget wizard at step 2',
  };
  state = applyOpToState(state, op4);

  const brief = buildRecoveryBrief(state, 'Laptop A', 'laptop');
  assert.equal(brief.currentStageNumber, 3);
  assert.equal(brief.unsavedChangesCount >= 1, true);
  assert.equal(brief.tempCalculationsCount >= 1, true);
  assert.equal(brief.hasPartialAction, true);
  assert.match(brief.summarySentence, /Laptop A/);
  assert.match(brief.summarySentence, /Stage 3: Metrics & Calculations/);
  assert.match(brief.summarySentence, /1 unfinished widget wizard/);
});

test('Safe formula evaluator computes live metrics and rejects unsafe tokens', () => {
  const state = createDefaultOperationalState('test-eval', 'A1B2C3');
  const ok = evaluateFormula('mrr * (1 + growth / 100)', state);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value, 161880);
  }

  const bad = evaluateFormula('process.exit(1)', state);
  assert.equal(bad.ok, false);
});

test('Conflict detector flags concurrent edits on same path but auto-merges disjoint paths', () => {
  const localOp: StateOp = {
    opId: 'op_l1',
    sessionId: 's1',
    deviceId: 'laptopA',
    deviceLabel: 'Laptop A',
    deviceType: 'laptop',
    timestamp: 1000,
    hlc: '1000:0:laptopA',
    clock: { laptopA: 2, tabletB: 1 },
    category: 'unsavedWork',
    path: 'unsavedWork.widgets.w_mrr.config.targetValue',
    value: 200000,
    description: 'Target 200k',
  };

  const remoteConcurrentSamePath: StateOp = {
    ...localOp,
    opId: 'op_r1',
    deviceId: 'tabletB',
    deviceLabel: 'Tablet B',
    deviceType: 'tablet',
    clock: { laptopA: 1, tabletB: 2 },
    value: 250000,
  };

  const remoteDisjointPath: StateOp = {
    ...remoteConcurrentSamePath,
    opId: 'op_r2',
    path: 'unsavedWork.widgets.w_churn.title',
    value: 'Cohort Churn v2',
  };

  assert.equal(shouldFlagConflict(localOp, remoteConcurrentSamePath), true);
  assert.equal(shouldFlagConflict(localOp, remoteDisjointPath), false);
});

test('SessionStore handles idempotent op replay, handoff code resolution, and conflict recording', async () => {
  const session = await sessionStore.getOrCreateSession('unit-test-session');
  const found = await sessionStore.findSessionByHandoffCode(session.handoffCode);
  assert.ok(found);
  assert.equal(found?.sessionId, 'unit-test-session');

  const opA: StateOp = {
    opId: 'op_replay_1',
    sessionId: 'unit-test-session',
    deviceId: 'laptop1',
    deviceLabel: 'Laptop 1',
    deviceType: 'laptop',
    timestamp: Date.now(),
    hlc: '2000:0:laptop1',
    clock: { laptop1: 1 },
    category: 'unsavedWork',
    path: 'unsavedWork.dashboardTitle',
    value: 'Board Deck Q4',
    description: 'Renamed dashboard',
  };

  const first = await sessionStore.applyIncomingOps('unit-test-session', [opA]);
  assert.equal(first.acceptedOps.length, 1);
  assert.equal(first.serverSeq, 1);

  // Idempotent replay of the exact same opId should ack without incrementing serverSeq
  const replay = await sessionStore.applyIncomingOps('unit-test-session', [opA]);
  assert.equal(replay.acceptedOps.length, 0);
  assert.deepEqual(replay.ackedOpIds, ['op_replay_1']);
  assert.equal(replay.serverSeq, 1);

  // Concurrent op from another device on the exact same path triggers a ConflictRecord
  const opB: StateOp = {
    ...opA,
    opId: 'op_conflict_2',
    deviceId: 'tablet2',
    deviceLabel: 'Tablet 2',
    deviceType: 'tablet',
    clock: { tablet2: 1 },
    value: 'Executive Revenue Q4',
  };
  const conflictRes = await sessionStore.applyIncomingOps('unit-test-session', [opB]);
  assert.equal(conflictRes.conflicts.length, 1);
  assert.equal(conflictRes.conflicts[0].path, 'unsavedWork.dashboardTitle');
});
