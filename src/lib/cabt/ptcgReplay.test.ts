import { describe, expect, it } from 'vitest';
import { ptcgReplayToSnapshot, replayJsonToSnapshot } from './cabtReplay';

describe('ptcgReplayToSnapshot', () => {
  it('converts ptcg.replay.v1 steps into CABT viewer snapshots', () => {
    const replay = {
      schemaVersion: 'ptcg.replay.v1',
      metadata: {
        matchId: 'match-001',
        agents: ['rule-based', 'random'],
        createdAt: '2026-06-18T12:00:00+00:00',
      },
      steps: [{
        index: 0,
        player: 0,
        observation: {
          logs: ['sample match started'],
          current: {
            turn: 3,
            yourIndex: 0,
            result: -1,
            players: [{
              active: [{
                id: 710,
                serial: 10,
                hp: 50,
                maxHp: 60,
                energyCards: [{ id: 1, serial: 20, playerIndex: 0, name: 'Basic {G} Energy' }],
              }],
              bench: [],
              benchMax: 5,
              handCount: 2,
              deckCount: 40,
              prize: [null, null],
            }, {
              active: [],
              bench: [],
              benchMax: 5,
              handCount: 0,
              deckCount: 41,
              prize: [],
            }],
          },
          select: {
            type: 'Attack',
            option: [{ type: 'Attack', attackId: 120 }],
            maxCount: 1,
          },
        },
        selectedAction: [0],
        selectedOptions: [{ type: 'Attack', attackId: 120 }],
        analysis: { evaluation: { score: 0.25 } },
        extensions: { 'ptcg_ai.search.v1': { nodes: 2 } },
      }],
      result: { winner: 0, turns: 3 },
    };

    const snapshot = ptcgReplayToSnapshot(replay);
    const payload = snapshot.steps[0].payload as any;

    expect(snapshot.id).toBe('match-001');
    expect(snapshot.name).toBe('PTCG replay match-001');
    expect(snapshot.created).toBe(Date.parse('2026-06-18T12:00:00+00:00'));
    expect(snapshot.players.map((player) => player.name)).toEqual(['rule-based', 'random']);
    expect(snapshot.winner).toBe(0);
    expect(snapshot.actionCount).toBe(1);
    expect(snapshot.steps[0].actionIndex).toBe(0);
    expect(snapshot.turnCount).toBe(3);
    expect(snapshot.views[0].turn).toBe(3);
    expect(snapshot.views[0].players[0].active.empty).toBe(false);
    expect(snapshot.views[0].players[0].active.energy[0].name).toBe('Basic Grass Energy');
    expect(snapshot.views[0].logs[0].message).toBe('sample match started');
    expect(payload.observation.select.option).toEqual([{ type: 'Attack', attackId: 120 }]);
    expect(payload.selectedAction).toEqual([0]);
    expect(payload.selectedOptions).toEqual([{ type: 'Attack', attackId: 120 }]);
    expect(payload.analysis.evaluation.score).toBe(0.25);
    expect(payload.extensions['ptcg_ai.search.v1'].nodes).toBe(2);
  });

  it('keeps sparse sample replay observations viewable as empty boards', () => {
    const snapshot = replayJsonToSnapshot({
      schemaVersion: 'ptcg.replay.v1',
      metadata: { matchId: 'sample-replay', agents: ['sample-a', 'sample-b'] },
      steps: [{
        player: 0,
        observation: {
          logs: [],
          current: { turn: 1, yourIndex: 0, result: -1 },
          select: { option: ['sample action'], maxCount: 1 },
        },
        selectedAction: [0],
      }],
      result: { winner: null, turns: 1, error: null },
    });

    const payload = snapshot.steps[0].payload as any;

    expect(snapshot.views[0].players).toHaveLength(2);
    expect(snapshot.views[0].players[0].active.empty).toBe(true);
    expect(snapshot.winner).toBe(-1);
    expect(snapshot.steps[0].label).toBe('sample action');
    expect(payload.observation.select.option).toEqual(['sample action']);
  });

  it('uses each ptcg.replay.v1 observation logs as the current log view', () => {
    const snapshot = ptcgReplayToSnapshot({
      schemaVersion: 'ptcg.replay.v1',
      metadata: { matchId: 'multi-step', agents: ['agent-a', 'agent-b'] },
      steps: [{
        index: 0,
        player: 0,
        observation: {
          logs: ['battle started'],
          current: { turn: 1, yourIndex: 0, result: -1 },
          select: { option: ['first action'], maxCount: 1 },
        },
        selectedAction: [0],
      }, {
        index: 1,
        player: 1,
        observation: {
          logs: ['battle started', 'second turn'],
          current: { turn: 2, yourIndex: 1, result: -1 },
          select: { option: ['second action'], maxCount: 1 },
        },
        selectedAction: [0],
      }],
      result: { winner: null, turns: 2, error: null },
    });

    expect(snapshot.actionCount).toBe(2);
    expect(snapshot.steps.map((step) => step.actionIndex)).toEqual([0, 1]);
    expect(snapshot.views[0].logs.map((log) => log.message)).toEqual(['battle started']);
    expect(snapshot.views[1].logs.map((log) => log.message)).toEqual(['battle started', 'second turn']);
  });
});
