import { z } from 'zod';

/**
 * GPU benchmark dataset schema. Lane-level observations are stored verbatim;
 * every aggregate shown in the UI is recomputed from lanes and cross-checked
 * against the reported totals (the same audit performed by bench.py).
 */
export const LaneSchema = z.object({
  prompt_tokens: z.number().int().nonnegative(),
  completion_tokens: z.number().int().positive(),
  decode_tps: z.number().positive(),
  ttft_s: z.number().nonnegative(),
});

export const BenchmarkRunSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{3,80}$/),
  title: z.string(),
  provider: z.string(),
  providerUrl: z.url().optional(),
  computeFunding: z.enum(['paid', 'credited', 'owned', 'unknown']),
  date: z.iso.date(),
  hardware: z.string(),
  gpuCount: z.number().int().positive(),
  model: z.string(),
  engine: z.string(),
  flags: z.array(z.string()),
  concurrency: z.number().int().positive(),
  workload: z.string(),
  observedPriceUsdPerHour: z.number().positive().nullable(),
  reported: z.object({
    wall_s: z.number().positive(),
    completion_tokens: z.number().int().positive(),
    combined_decode_tps: z.number().positive(),
    combined_end_to_end_tps: z.number().positive(),
    combined_generation_window_tps: z.number().positive().optional(),
    ttft_mean_s: z.number().nonnegative(),
    ttft_max_s: z.number().nonnegative().optional(),
  }),
  lanes: z.array(LaneSchema).min(1),
  source: z.object({ url: z.url(), file: z.string(), commit: z.string().regex(/^[a-f0-9]{7,40}$/) }),
  measurementStatus: z.enum(['measured', 'demonstration']),
  caveats: z.array(z.string()),
});
export type BenchmarkRun = z.infer<typeof BenchmarkRunSchema>;

export const BenchmarkDatasetSchema = z.object({
  schemaVersion: z.literal('1.0'),
  generatedAt: z.iso.datetime({ offset: true }),
  runs: z.array(BenchmarkRunSchema).min(1),
});
export type BenchmarkDataset = z.infer<typeof BenchmarkDatasetSchema>;

export interface RunAggregates {
  lanes: number;
  totalCompletionTokens: number;
  sumDecodeTps: number;
  endToEndTps: number;
  meanTtft: number;
  maxTtft: number;
  minDecodeTps: number;
  maxDecodeTps: number;
  medianDecodeTps: number;
}

export function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

export function aggregateRun(run: BenchmarkRun): RunAggregates {
  const decode = run.lanes.map((l) => l.decode_tps);
  const ttft = run.lanes.map((l) => l.ttft_s);
  const totalCompletionTokens = run.lanes.reduce((s, l) => s + l.completion_tokens, 0);
  return {
    lanes: run.lanes.length,
    totalCompletionTokens,
    sumDecodeTps: decode.reduce((a, b) => a + b, 0),
    endToEndTps: totalCompletionTokens / run.reported.wall_s,
    meanTtft: ttft.reduce((a, b) => a + b, 0) / ttft.length,
    maxTtft: Math.max(...ttft),
    minDecodeTps: Math.min(...decode),
    maxDecodeTps: Math.max(...decode),
    medianDecodeTps: median(decode),
  };
}

export interface AuditCheck {
  label: string;
  reported: number;
  recomputed: number;
  tolerance: number;
  pass: boolean;
}

/** Mirrors the audit() function in civic-pdf-refinery-bench/bench.py. */
export function auditRun(run: BenchmarkRun): AuditCheck[] {
  const a = aggregateRun(run);
  const check = (label: string, reported: number, recomputed: number, tolerance: number): AuditCheck => ({
    label,
    reported,
    recomputed,
    tolerance,
    pass: Math.abs(reported - recomputed) <= tolerance,
  });
  return [
    check('Lane count equals concurrency', run.concurrency, a.lanes, 0),
    check('Output tokens', run.reported.completion_tokens, a.totalCompletionTokens, 0),
    check('Sum of decode rates (tok/s)', run.reported.combined_decode_tps, a.sumDecodeTps, 0.01),
    check('End-to-end throughput (tok/s)', run.reported.combined_end_to_end_tps, a.endToEndTps, 0.005),
    check('Mean time to first token (s)', run.reported.ttft_mean_s, a.meanTtft, 0.0001),
  ];
}

/** Rental cost per million output tokens at a given hourly price and measured throughput. */
export function costPerMillionTokens(pricePerHour: number, tokensPerSecond: number): number {
  if (!(pricePerHour > 0) || !(tokensPerSecond > 0)) return NaN;
  return (pricePerHour / 3600 / tokensPerSecond) * 1_000_000;
}

/** Percentage change helper used for the concurrency comparison. */
export function pctChange(from: number, to: number): number {
  return ((to - from) / from) * 100;
}
