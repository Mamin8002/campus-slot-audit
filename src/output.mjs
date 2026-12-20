import { planSchedule } from './audit.mjs';
import { parseInput } from './input.mjs';
import { renderReport } from './report.mjs';

export function createReports(bytes, filename, inputSha256) {
  const { audit, moves, schedule, remaining } = planSchedule(parseInput(bytes, filename));
  const result = { inputSha256, ...audit, moves, remaining };
  const files = {
    'audit.md': renderReport(audit, inputSha256, result),
    'audit.json': JSON.stringify(result, null, 2) + '\n',
    'proposed.json': JSON.stringify(schedule, null, 2) + '\n',
  };
  return { audit: result, files };
}
