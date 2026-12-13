import type { TableAnalysisWarning } from './table-analysis';
import type { BoardDefinition } from '../types/board-definition';

export const analyzeRulesCoverage = (
  board: BoardDefinition,
  warnings: TableAnalysisWarning[],
): void => {
  const genericScoreHandling = hasGenericScoreHandling(board.rulesScript);
  const ruleChecks = [
    {
      kind: 'bumper',
      count: board.bumpers.length,
      eventType: 'bumper-hit',
      label: 'bumper hits',
    },
    {
      kind: 'standup-target',
      count: board.standupTargets.length,
      eventType: 'standup-target-hit',
      label: 'standup target hits',
    },
    {
      kind: 'drop-target',
      count: board.dropTargets.length,
      eventType: 'drop-target-hit',
      label: 'drop target hits',
    },
    {
      kind: 'saucer',
      count: board.saucers.length,
      eventType: 'saucer-captured',
      label: 'saucer captures',
    },
    {
      kind: 'spinner',
      count: board.spinners.length,
      eventType: 'spinner-spin',
      label: 'spinner spins',
    },
    {
      kind: 'slingshot',
      count: board.slingshots.length,
      eventType: 'slingshot-hit',
      label: 'slingshot hits',
    },
    {
      kind: 'rollover',
      count: board.rollovers.length,
      eventType: 'rollover-hit',
      label: 'rollover hits',
    },
  ];

  for (const check of ruleChecks) {
    if (check.count === 0) {
      continue;
    }

    if (
      rulesScriptMentionsEvent(board.rulesScript, check.eventType) ||
      genericScoreHandling
    ) {
      continue;
    }

    warnings.push({
      severity: 'warning',
      code: 'rules-event-unhandled',
      title: 'Rules coverage issue',
      message: `The rules script does not appear to handle ${check.label} even though the table has ${check.count}.`,
    });
  }
};

const rulesScriptMentionsEvent = (
  source: string,
  eventType: string,
): boolean => {
  const escaped = eventType.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`['"\`]${escaped}['"\`]`);
  return pattern.test(source);
};

const hasGenericScoreHandling = (source: string): boolean =>
  source.includes("'score' in event") ||
  source.includes('"score" in event') ||
  source.includes('`score` in event');
