# How to read and reproduce the results

The two experiments answer different questions. The CPU rules see procurement pages. The GB10 receives short prompts. Dividing the GPU price by the CPU success count would give a meaningless cost per answer.

## Evidence model

| Measurement | One row represents | Key in this release | Source |
|---|---|---|---|
| [Batch](batches.csv) | One timed group of simultaneous requests | Lane count, unique only in this snapshot | [48 lane records](gb10.json) |
| [Accuracy](answers.csv) | One rule set on one rendering mode and split | Method, mode, split | [Predictions and labels](amendments/) |

**Output rate** divides the sum of completion tokens by elapsed batch seconds. **Sum decode** adds per-request decode rates over different time windows. **First-token delay** averages seconds before output begins. Active-window dollars per million equal 1,000,000 × 0.25 / (3,600 × output rate). Prices are historical. With one batch per setting the observed gap has no repeatability estimate.

**Wrong assertion** means a prediction supplied an answer that failed the joint match. Missing or invalid predictions also count against accuracy. Each rule set sees the same 42 cases twice. Those 252 predictions represent 42 distinct cases. The ten additional cases have now been inspected and should stay in regression testing.

## Rebuild offline

From this directory with Python 3.10 or newer, run the following commands. No cloud account, models or network are required.

~~~sh
python report.py
python bench.py
(cd amendments && python score.py)
~~~

After an intentional change to the data, run `python report.py --write`, inspect the CSV and figure diff, then review the prose separately. The checker validates published aggregates and case coverage. It cannot authenticate the original machines or independently verify labels.

## Add a device

1. Give each trial a unique run ID. Record accelerator count, model revision, runtime build, exact settings, workload hash, cache state, traffic isolation and price basis. Keep failed attempts.
2. Pair runs by fixture, prompt length, output budget, concurrency and precision. Alternate order and repeat at least three times per setting. Report each result and the median with range. Separate warmup and cold start.
3. Use one request record per run ID and request ID. Keep the expected case ID, page and evidence check separate from token counts. Report timeouts and invalid responses in the denominator.
4. Assign costs once per rental interval. Count distinct accepted case IDs per paid dollar, including startup and retries. Do not charge the full host rate independently to every parallel worker. Leave the metric blank if billing or labels are absent.
5. Publish only reviewed fixtures and sanitized results. Remove credentials, internal endpoints, host identifiers and private document text.

This independent study uses rented Lium compute. No sponsorship or certification is implied.
