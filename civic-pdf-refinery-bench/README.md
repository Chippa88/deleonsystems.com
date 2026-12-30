# Civic PDF Refinery Bench

[![Compute powered by Lium](https://img.shields.io/badge/Compute_powered_by-Lium-145E56)](https://lium.io/)

**Which deadline controls a bid, and how quickly can a system return evidence for it?**

[Results CSV](answers.csv) · [Throughput CSV](batches.csv) · [Source PDFs and labels](amendments/SOURCES.md) · [Measurement guide](METHODS.md) · [Research plan](STUDY.md)

## What changed when we tuned the rules?

On 32 development notices, OCR went from **25 to 32 correct**. On ten additional notices, every version got **eight correct**. All three missed the same two cases, [74 and 80](amendments/README.md). A perfect development score would have hidden both failures.

| CPU rules | Development text | Development OCR | Additional text | Additional OCR |
|---|---:|---:|---:|---:|
| Original | 24/32 | 25/32 | 8/10 | 8/10 |
| Filter unrelated events | 27/32 | 28/32 | 8/10 | 8/10 |
| Add proposal wording | 31/32 | 32/32 | 8/10 | 8/10 |

A correct answer needs the date or status, document and page together. [Inspect the 42-case study](amendments/README.md) for examples, limitations and rerun instructions. The next test needs unseen notices from different issuers.

## How much does a larger batch buy?

![At 32 lanes throughput rose 24.8% while first-token delay rose 90.7%.](tradeoff.svg)

Compute powered by [Lium](https://lium.io/). DeLeon Systems rented one NVIDIA GB10 and ran Basalt v0.12.0 with Qwen4-35B-A3B-NVFP4. These are two short-prompt observations, one per setting. Both used 149–151 input tokens and 256 output tokens per request, 65,536 context, int8 KV, DFlash2, spec 8 and RAM PLE I/O.

| Concurrent requests | Output tokens | Wall seconds | Sum of decode rates | End-to-end tokens/s | Mean time to first token |
|---:|---:|---:|---:|---:|---:|
| 16 | 4,096 | 11.864 | 428.0 | 345.25 | 2.8011 s |
| 32 | 8,192 | 19.010 | 532.5 | 430.93 | 5.3414 s |

Doubling concurrency raised wall-clock throughput 24.8% and added 2.54 seconds to mean first-token latency. At the observed $0.25/hour, 430.93 output tokens/s implies about $0.161 per million output tokens during the measured window. Loading, idle time, OCR, retries and review cost extra. Neither run measures PDF accuracy or sustained pages per minute.

## Audit in under a minute

Download this folder or enter the civic-pdf-refinery-bench folder in this checkout. Python 3.10+ is sufficient for the first command.

~~~sh
python report.py
python bench.py
# Optional PDF check in an isolated environment
python -m pip install PyMuPDF==1.26.6
python check_pdf.py
~~~

The report checks both CSVs and the figure against the original JSON. The batch audit recomputes totals, throughput and first-token means from 48 sanitized lane observations. It cannot replay the original prompts. The optional PDF check generates 64 synthetic notices with an amendment or withdrawal, extracts their text and tests known answers against the page and quote. Five local CPU passes each processed 317 pages and accepted 64 valid examples while rejecting 192 altered examples. Median elapsed time was 0.1174 s per pass on Python 3.12.16, excluding generation. This checks the evaluator on simple digital text. Scans, OCR and model answers are separate tests.

## Compare two served models

Use a quiet, authorized OpenAI-compatible inference endpoint on loopback or a verified local forward. This runner sends synthetic text directly to the model. It performs no agent actions. Set PORT and MODEL to the actual forwarded port and exact ID returned by /v1/models. If needed supply BENCH_KEY through the environment. Never commit credentials. Live runs use metered compute.

~~~sh
python bench.py --port "$PORT" --model "$MODEL" --out smoke.jsonl
python bench.py --port "$PORT" --model "$MODEL" --lanes 1 4 8 16 32 --repeats 3 --out comparison.jsonl
~~~

Start with the smoke run. Review errors, model identity, memory and other traffic before increasing load. Limit concurrency to the verified server capacity. Use a fresh output filename after changing models. The full command uses one warmup and 960 measured requests per model. It saves one line per batch and stops after a batch with transport or identity failures. The 64 cases repeat across widths and trials, so report cache settings. A strict answer needs the amended date or null, controlling page and exact quote. P95 measures complete request latency. Include all failures in the denominator.

No live comparison results for the replacement model are claimed in this release. The fixture runner tests a different task from the historical decode runs.
