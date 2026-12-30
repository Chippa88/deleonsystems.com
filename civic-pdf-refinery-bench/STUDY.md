# Proposed Lium study · 90 days

**Question.** Which configuration returns the most correct, page-supported bid facts per rental dollar at an acceptable latency for small contractors?

**Compute powered by [Lium](https://lium.io/)** for the historical GB10 runs. This is the original research plan. The allocation below is a proposal and establishes no award or spend.

| Window | GPU-hour ceiling | Deliverable |
|---|---:|---|
| Days 1–15 | 50 | Freeze a public-source manifest, labels, model IDs and launch settings. Repeat the GB10 baseline. |
| Days 16–45 | 200 | Compare Qwen with a candidate replacement on a GB10. Measure direct inference separately from a read-only agent path. |
| Days 46–70 | 150 | Repeat a matched subset on RTX 5090 and RTX 5060 Ti where memory and availability permit. Record unsupported configurations. |
| Days 71–90 | 100 | Repeat best candidates on held-out documents. Publish failures, cost tables and reproduction instructions. |

Up to 500 GPU-hours total. Two cards running for one hour consume two GPU-hours. At the historical GB10 rate, 500 single-device hours would cost $125. Actual device prices vary. A smaller allocation funds the baseline first. Stop early when repeated runs resolve the comparison. Export results before scheduled termination.

## Evaluation protocol

1. Select public council, planning and procurement documents with stable source links. Stratify by digital text, scans and amended deadlines. Keep all versions of one project in one split. Record retrieval date and file digest. Publish only material cleared for redistribution.
2. Label project ID, controlling page, current deadline, verbatim evidence and withdrawals independently of model output. Review disputed labels before comparing models. Keep the test split separate from tuning.
3. Freeze the extracted text and OCR version for inference comparisons. Time the complete PDF workflow separately, including extraction, OCR, queueing and retries. Record model revision, quantization, engine, cache state, concurrency, GPU count, pod price and billed time.
4. Run at least three measured repetitions per supported setting after warmup. Alternate model order where possible. Isolate live traffic and label any mixed run separately. Publish per-run counts and medians with ranges.
5. Report correct citations / attempted cases, incorrect dates, false positives on withdrawals, invalid responses, p95 latency, verified records/minute and total billed rental dollars per 1,000 verified records. Report zero verified records as a failed run, with cost per success undefined. List human review time separately.
6. Retain the incumbent if the candidate introduces a wrong deadline on a previously correct case. Compare cost and latency only after reviewing accuracy regressions. Verify the winning configuration through the intended agent with synthetic read-only requests before promotion.

Every Lium result will identify the provider and distinguish paid from credited compute. This independent study makes no claim of sponsorship or endorsement.
