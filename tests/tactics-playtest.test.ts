import { expect, it } from 'vitest';
import { BUILT_IN_TABLES } from '../src/boards/table-library';
import {
  tacticCases,
  runTacticCase,
  tacticFailures,
} from '../src/playtest/tactics';
import {
  parseArtifact,
  replayArtifact,
  stateHash,
} from '../src/playtest/artifact';

const table = BUILT_IN_TABLES.find((t) => t.id === 'tactics-lab')!;
it('provides a practice table without scoring mechanisms or powered slings', () => {
  for (const key of [
    'bumpers',
    'standupTargets',
    'dropTargets',
    'spinners',
    'saucers',
    'rollovers',
    'slingshots',
  ] as const)
    expect(table.board[key]).toEqual([]);
  expect(table.board.flippers).toHaveLength(2);
  expect(table.board.posts.length).toBeGreaterThanOrEqual(2);
});
it.each(tacticCases())(
  '$id satisfies the observable tactic contract',
  (recipe) => {
    const result = runTacticCase(table, recipe, 'test');
    expect(result.errors).toEqual([]);
    expect(result.summary.outcome).toBe('passed');
  },
);
it('replays a serialized tactic exactly, including its catch and release', () => {
  const recipe = tacticCases().find(
    (c) => c.tactic === 'post-pass' && !c.control,
  )!;
  const result = runTacticCase(table, recipe, 'test');
  const imported = parseArtifact(JSON.stringify(result.artifact));
  expect(stateHash(replayArtifact(imported))).toBe(result.artifact.finalHash);
  expect(runTacticCase(table, recipe, 'test').artifact).toEqual(
    result.artifact,
  );
});
it('rejects a catch that never settles or never releases', () => {
  const recipe = tacticCases().find((c) => c.tactic === 'hold-catch')!;
  const { metrics } = runTacticCase(table, recipe, 'test');
  expect(tacticFailures(recipe, { ...metrics, caught: false })).not.toEqual([]);
  expect(
    tacticFailures(recipe, { ...metrics, releaseDistance: 0 }),
  ).not.toEqual([]);
});
it('rejects a direct transfer presented as a post pass or Shatz', () => {
  const post = tacticCases().find(
    (c) => c.tactic === 'post-pass' && !c.control,
  )!;
  const { metrics } = runTacticCase(table, post, 'test');
  expect(tacticFailures(post, { ...metrics, postContact: false })).not.toEqual(
    [],
  );
  const shatz = tacticCases().find((c) => c.tactic === 'shatz' && !c.control)!;
  expect(
    tacticFailures(shatz, {
      ...metrics,
      postContact: false,
      inlaneUp: false,
      inlaneDown: false,
    }),
  ).not.toEqual([]);
  expect(
    tacticFailures(shatz, {
      ...metrics,
      postContact: false,
      inlaneUp: true,
      inlaneDown: true,
      upperContactBeforeEntry: true,
    }),
  ).not.toEqual([]);
});
it('reports a real dead-bounce failure if the receiver is moved out of reach', () => {
  const modified = structuredClone(table);
  modified.board.flippers[1].x += 250;
  const recipe = tacticCases().find((c) => c.tactic === 'dead-bounce')!;
  const result = runTacticCase(modified, recipe, 'test');
  expect(result.errors).not.toEqual([]);
  expect(result.artifact.findings[0].code).toBe('tactic-failed');
});

it.each([0, 1])('verifies both direct Shatz taps from source %i', (source) => {
  const shots = tacticCases().filter(
    (c) => c.source === source && c.tactic === 'shatz',
  );
  expect(shots.map((c) => c.pressFrames)).toEqual([1, 2, 0]);
  expect(new Set(shots.map((c) => c.id)).size).toBe(3);
  for (const shot of shots) {
    const { metrics, artifact } = runTacticCase(table, shot, 'test');
    if (shot.control) {
      expect(metrics.poweredSourceContact).toBe(false);
      expect(metrics.inlaneUp).toBe(false);
      continue;
    }
    expect(metrics).toMatchObject({
      receiverBeforeEntry: false,
      poweredSourceContact: true,
      inlaneUp: true,
      inlaneDown: true,
      postContact: false,
      upperContactBeforeEntry: false,
      caught: true,
    });
    expect(metrics.releaseDistance).toBeGreaterThan(16);
    expect(stateHash(replayArtifact(artifact))).toBe(artifact.finalHash);
  }
});

it.each([46, 47])(
  'rejects the old %i-frame Shatz rebound on both sides',
  (delay) => {
    for (const source of [0, 1]) {
      const result = runTacticCase(
        table,
        {
          id: 'receiver-rebound',
          tactic: 'shatz',
          source,
          speed: 0,
          delay,
          pressFrames: 2,
        },
        'test',
      );
      expect(result.metrics.receiverBeforeEntry).toBe(true);
      expect(result.errors).toContain(
        'Shatz must enter the opposite inlane before touching the receiver flipper',
      );
    }
  },
);
