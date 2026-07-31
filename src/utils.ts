import { PythonRandom, type ReducedTrialRow, type StimSpec } from "psyflow-web";

export type TrialPlan = {
  condition_id: string;
  context: "baseline" | "operant";
  judged_event: "action" | "tone";
  has_action: boolean;
  has_tone: boolean;
};

const PLANS: Record<string, TrialPlan> = {
  baseline_action: {
    condition_id: "baseline_action",
    context: "baseline",
    judged_event: "action",
    has_action: true,
    has_tone: false
  },
  baseline_tone: {
    condition_id: "baseline_tone",
    context: "baseline",
    judged_event: "tone",
    has_action: false,
    has_tone: true
  },
  operant_action: {
    condition_id: "operant_action",
    context: "operant",
    judged_event: "action",
    has_action: true,
    has_tone: true
  },
  operant_tone: {
    condition_id: "operant_tone",
    context: "operant",
    judged_event: "tone",
    has_action: true,
    has_tone: true
  }
};

export function resolveCondition(condition: string): TrialPlan {
  const plan = PLANS[condition];
  if (!plan) throw new Error(`Unsupported intentional-binding condition: ${condition}`);
  return { ...plan };
}

export function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function shuffledConditions(
  conditions: string[],
  overallSeed: number,
  subjectId: string | number
): string[] {
  return new PythonRandom(
    stableHash(`${overallSeed}:${String(subjectId)}:block-order`)
  ).shuffle([...conditions]);
}

export function deterministicTrialValues(options: {
  overallSeed: number;
  trialId: number | string;
  startPositions: number[];
  latencyRange: [number, number];
}) {
  const rng = new PythonRandom(
    stableHash(`${options.overallSeed}:${String(options.trialId)}:intentional-binding`)
  );
  const start = options.startPositions[rng.randBelow(options.startPositions.length)];
  const latency = options.latencyRange[0] +
    rng.random() * (options.latencyRange[1] - options.latencyRange[0]);
  return { start_position: start, baseline_tone_latency_s: latency };
}

export function clockPosition(
  startPosition: number,
  elapsedSeconds: number,
  periodSeconds: number
): number {
  return (startPosition + elapsedSeconds / periodSeconds * 60) % 60;
}

export function circularErrorUnits(report: number, actual: number): number {
  return ((report - actual + 30) % 60 + 60) % 60 - 30;
}

function escapeXml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;"
  })[character] ?? character);
}

function clockSvg(options: {
  startPosition: number;
  periodSeconds: number;
  animated: boolean;
  elapsedOffset: number;
  includeHand: boolean;
}): string {
  const labels = Array.from({ length: 12 }, (_, index) => {
    const position = index * 5;
    const angle = (90 - position * 6) * Math.PI / 180;
    const x = 5.75 * Math.cos(angle);
    const y = -5.75 * Math.sin(angle) + 0.16;
    return `<text x="${x.toFixed(3)}" y="${y.toFixed(3)}" text-anchor="middle" font-family="Arial,sans-serif" font-size="0.46" fill="#171717">${escapeXml(String(position))}</text>`;
  }).join("");
  const ticks = Array.from({ length: 60 }, (_, position) => {
    const angle = (90 - position * 6) * Math.PI / 180;
    const outer = 5;
    const inner = position % 5 === 0 ? 4.45 : 4.72;
    return `<line x1="${(inner * Math.cos(angle)).toFixed(3)}" y1="${(-inner * Math.sin(angle)).toFixed(3)}" x2="${(outer * Math.cos(angle)).toFixed(3)}" y2="${(-outer * Math.sin(angle)).toFixed(3)}" stroke="#222" stroke-width="${position % 5 === 0 ? 0.09 : 0.045}"/>`;
  }).join("");
  const startDegrees = options.startPosition * 6;
  const hand = !options.includeHand ? "" : options.animated
    ? `<g><line x1="0" y1="0" x2="0" y2="-4.2" stroke="#c62828" stroke-width="0.16" stroke-linecap="round"/><circle cx="0" cy="0" r="0.14" fill="#222"/><animateTransform attributeName="transform" type="rotate" from="${startDegrees} 0 0" to="${startDegrees + 360} 0 0" dur="${options.periodSeconds}s" begin="-${Math.max(0, options.elapsedOffset)}s" repeatCount="indefinite"/></g>`
    : `<g transform="rotate(${startDegrees} 0 0)"><line x1="0" y1="0" x2="0" y2="-4.2" stroke="#c62828" stroke-width="0.16" stroke-linecap="round"/><circle cx="0" cy="0" r="0.14" fill="#222"/></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6.6 -6.6 13.2 13.2"><rect x="-6.6" y="-6.6" width="13.2" height="13.2" fill="#fff"/><circle cx="0" cy="0" r="5" fill="#fff" stroke="#222" stroke-width="0.11"/>${ticks}${labels}${hand}</svg>`;
}

export function makeClockStim(options: {
  startPosition: number;
  periodSeconds: number;
  animated?: boolean;
  elapsedOffset?: number;
  includeHand?: boolean;
}): StimSpec {
  const svg = clockSvg({
    startPosition: options.startPosition,
    periodSeconds: options.periodSeconds,
    animated: options.animated ?? false,
    elapsedOffset: options.elapsedOffset ?? 0,
    includeHand: options.includeHand ?? true
  });
  return {
    type: "image",
    image: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    size: [13.2, 13.2],
    units: "deg",
    pos: [0, 0]
  };
}

export function makeReportTargets(radius = 5): Record<string, StimSpec> {
  return Object.fromEntries(Array.from({ length: 60 }, (_, position) => {
    const angle = (90 - position * 6) * Math.PI / 180;
    return [String(position), {
      type: "circle",
      radius: 0.42,
      pos: [radius * Math.cos(angle), radius * Math.sin(angle)],
      fillColor: "rgba(0,0,0,0.001)",
      lineColor: "transparent",
      lineWidth: 0,
      units: "deg"
    } satisfies StimSpec];
  }));
}

export function summarizeTrials(rows: ReducedTrialRow[]) {
  const scored = rows.filter((row) =>
    Object.hasOwn(PLANS, String(row.condition_id ?? row.condition)) &&
    row.is_practice !== true
  );
  const valid = scored.filter((row) => row.valid_trial === true);
  const errors = valid
    .map((row) => Number(row.judgment_error_ms))
    .filter(Number.isFinite)
    .map(Math.abs);
  return {
    completed: scored.length,
    valid: valid.length,
    mean_abs_error: errors.length
      ? errors.reduce((sum, value) => sum + value, 0) / errors.length
      : 0
  };
}

