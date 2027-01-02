/**
 * Extracts structured metadata from the existing static HTML portfolio, blog,
 * work case studies and field notes so the React platform can index, search and
 * link to every existing page while keeping every original HTML file untouched.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DATA_DIR, ROOT } from './lib';

export interface LegacyPublication {
  slug: string;
  url: string;
  kind: 'blog' | 'case_study' | 'field_note' | 'research_study';
  category: string;
  title: string;
  date: string | null;
  summary: string;
  readMinutes: number;
  external?: boolean;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&middot;/g, '·')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ' '));
}

function parseHtmlPage(file: string, url: string, kind: LegacyPublication['kind'], defaultCategory: string): LegacyPublication {
  const html = readFileSync(file, 'utf8');
  const h1 = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1];
  const titleTag = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  const title = stripTags(h1 ?? titleTag ?? url).replace(/\s*\|\s*Chip Sineath.*$/, '');
  const metaDesc = /<meta\s+name="description"\s+content="([^"]*)"/i.exec(html)?.[1];
  const deck = /<p\s+class="deck"[^>]*>([\s\S]*?)<\/p>/i.exec(html)?.[1];
  const summary = decodeEntities(deck ? stripTags(deck) : metaDesc ?? '');
  const timeMatch = /<time\s+datetime="(\d{4}-\d{2}-\d{2})"/i.exec(html)?.[1] ?? null;
  const over = /<p\s+class="over"[^>]*>([\s\S]*?)<\/p>/i.exec(html)?.[1];
  const category = over
    ? stripTags(over)
        .replace(/^Case study\s*·\s*/i, '')
        .replace(/^Blog\s*·.*$/i, 'Engineering & Product Journal')
        .replace(/^Field note\s*·\s*/i, '')
        .trim() || defaultCategory
    : defaultCategory;
  const mainHtml = /<main[\s\S]*?<\/main>/i.exec(html)?.[0] ?? html;
  const words = stripTags(mainHtml).split(/\s+/).filter(Boolean).length;
  const readMinutes = Math.max(1, Math.round(words / 220));
  const slug = url.replace(/^\/|\/$/g, '').split('/').pop() ?? 'index';
  return { slug, url, kind, category, title, date: timeMatch, summary, readMinutes };
}

function scanSection(dirName: string, kind: LegacyPublication['kind'], defaultCategory: string): LegacyPublication[] {
  const base = join(ROOT, dirName);
  if (!existsSync(base)) return [];
  const entries = readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory());
  const out: LegacyPublication[] = [];
  for (const d of entries) {
    const file = join(base, d.name, 'index.html');
    if (!existsSync(file)) continue;
    out.push(parseHtmlPage(file, `/${dirName}/${d.name}/`, kind, defaultCategory));
  }
  return out;
}

function main() {
  const blog = scanSection('blog', 'blog', 'Engineering & Product Journal').sort((a, b) =>
    (b.date ?? '').localeCompare(a.date ?? ''),
  );
  const work = scanSection('work', 'case_study', 'Case Study');
  const notes = scanSection('notes', 'field_note', 'Field Note');

  const research: LegacyPublication[] = [
    {
      slug: 'civic-pdf-refinery-bench-gb10',
      url: 'https://github.com/Chippa88/deleonsystems.com/tree/civic-pdf-refinery-bench/civic-pdf-refinery-bench',
      kind: 'research_study',
      category: 'GPU Inference Benchmark',
      title: 'Civic PDF Refinery Bench: Measured NVIDIA GB10 Decode Throughput (Basalt v0.12.0 + Qwen4-35B-A3B-NVFP4)',
      date: '2026-12-29',
      summary:
        '48 sanitized lane observations across 16- and 32-request concurrency settings on rented Lium NVIDIA GB10 hardware, with reproducible Python audit script and synthetic PDF amendment evaluator.',
      readMinutes: 6,
      external: true,
    },
    {
      slug: 'civic-pdf-refinery-90-day-study',
      url: 'https://github.com/Chippa88/deleonsystems.com/blob/civic-pdf-refinery-bench/civic-pdf-refinery-bench/STUDY.md',
      kind: 'research_study',
      category: 'Evaluation Protocol',
      title: 'Proposed 90-Day Evaluation Study: Page-Supported Civic Bid Extraction Cost & Accuracy per Rental Dollar',
      date: '2026-12-30',
      summary:
        'Experimental protocol comparing direct inference vs read-only agent workflows across GB10, RTX 5090 and RTX 5060 Ti hardware with strict deadline-regression gates.',
      readMinutes: 5,
      external: true,
    },
  ];

  const outDir = join(DATA_DIR, 'content');
  mkdirSync(outDir, { recursive: true });
  const payload = {
    generatedAt: new Date().toISOString(),
    counts: { blog: blog.length, work: work.length, notes: notes.length, research: research.length },
    publications: [...research, ...blog, ...notes, ...work],
  };
  writeFileSync(join(outDir, 'publications.json'), `${JSON.stringify(payload, null, 2)}\n`);
  console.log(
    `Indexed ${blog.length} blog posts, ${work.length} case studies, ${notes.length} field notes, ${research.length} research studies.`,
  );
}

main();
