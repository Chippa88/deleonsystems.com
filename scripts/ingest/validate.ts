/**
 * Validates every file under data/ against the canonical Zod schemas:
 *   - data/manifest.json (and SHA-256 integrity of every referenced feed)
 *   - data/feeds/*.json (envelope + every individual record + cross-feed unique IDs)
 *   - data/benchmarks/gpu-benchmarks.json (schema + bench.py lane audit tolerances)
 *
 * Exits non-zero on any violation so CI and pre-commit checks catch drift.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR, FEEDS_DIR, sha256 } from './lib';
import { FeedSchema, ManifestSchema, validateRecords } from '../../app/src/domain/opportunity';
import { BenchmarkDatasetSchema, auditRun } from '../../app/src/domain/benchmark';

let errors = 0;
function fail(msg: string) {
  console.error(`ERROR: ${msg}`);
  errors++;
}

function main() {
  // 1. Manifest
  const manifestPath = join(DATA_DIR, 'manifest.json');
  if (!existsSync(manifestPath)) {
    fail('Missing data/manifest.json');
  } else {
    const manifest = ManifestSchema.parse(JSON.parse(readFileSync(manifestPath, 'utf8')));
    const diskFeeds = new Set(readdirSync(FEEDS_DIR).filter((f) => f.endsWith('.json')));
    const seenIds = new Set<string>();

    for (const entry of manifest.feeds) {
      const fullPath = join(DATA_DIR, entry.path);
      if (!existsSync(fullPath)) {
        fail(`Manifest references missing feed ${entry.path}`);
        continue;
      }
      diskFeeds.delete(entry.path.replace(/^feeds\//, ''));
      const raw = readFileSync(fullPath, 'utf8');
      const digest = sha256(raw);
      if (digest !== entry.sha256) {
        fail(`SHA-256 mismatch for ${entry.path} (manifest ${entry.sha256.slice(0, 12)} vs actual ${digest.slice(0, 12)})`);
      }
      const env = FeedSchema.parse(JSON.parse(raw));
      if (env.records.length !== entry.recordCount) {
        fail(`Record count mismatch for ${entry.path}: manifest=${entry.recordCount}, actual=${env.records.length}`);
      }
      const { valid, issues } = validateRecords(env.feed, env.records);
      if (issues.length > 0) {
        for (const issue of issues) {
          fail(`${env.feed}[${issue.index}] (${issue.id ?? 'no-id'}): ${issue.messages.join('; ')}`);
        }
      }
      for (const r of valid) {
        if (r.isDemonstration !== env.isDemonstration) {
          fail(`${env.feed}/${r.id}: record isDemonstration=${r.isDemonstration} disagrees with feed isDemonstration=${env.isDemonstration}`);
        }
        if (seenIds.has(r.id)) {
          fail(`Duplicate record id across feeds: ${r.id}`);
        }
        seenIds.add(r.id);
      }
      console.log(
        `OK  feed ${entry.feed.padEnd(24)} ${String(valid.length).padStart(4)} records  ${entry.isDemonstration ? '[DEMONSTRATION]' : '[VERIFIED]     '}  sha256:${digest.slice(0, 12)}`,
      );
    }

    for (const orphan of diskFeeds) {
      fail(`Feed file on disk not listed in manifest.json: feeds/${orphan}`);
    }
  }

  // 2. GPU Benchmarks
  const benchPath = join(DATA_DIR, 'benchmarks/gpu-benchmarks.json');
  if (!existsSync(benchPath)) {
    fail('Missing data/benchmarks/gpu-benchmarks.json');
  } else {
    const dataset = BenchmarkDatasetSchema.parse(JSON.parse(readFileSync(benchPath, 'utf8')));
    for (const run of dataset.runs) {
      const checks = auditRun(run);
      const failed = checks.filter((c) => !c.pass);
      if (failed.length > 0) {
        fail(`Benchmark ${run.id} failed lane audit: ${failed.map((c) => `${c.label} (${c.reported} vs ${c.recomputed})`).join(', ')}`);
      } else {
        console.log(`OK  bench ${run.id} (${run.lanes.length} lanes audited)`);
      }
    }
  }

  if (errors > 0) {
    console.error(`\nValidation failed with ${errors} error(s).`);
    process.exit(1);
  }
  console.log('\nAll feeds, manifest digests and benchmark audits passed.');
}

main();
