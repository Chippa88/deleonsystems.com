# Which date controls the bid?

DeLeon Systems LLC · December 30, 2026 · Civic PDF Refinery Bench, second release

**On ten additional notices the original and revised rules both found eight correct dates and pages.** The revised rules made fewer mistakes on the documents used to improve them. That improvement did not carry over to the ten new examples.

A contractor needs the amended date and the page supporting it. This pilot scores the exact date or status, document ID and one-based PDF page together. We tested embedded text against Tesseract OCR on the same 50 selected pages of 42 public PDFs. This is a CPU study. The [Lium GPU measurements](../README.md) cover a separate workload.

## Results anyone can audit

| Method | Development text | Development OCR | Additional text | Additional OCR |
|---|---:|---:|---:|---:|
| [Original rules](baseline.json) | 24/32 | 25/32 | 8/10 | 8/10 |
| [Filter unrelated events](revised.json) | 27/32 | 28/32 | 8/10 | 8/10 |
| [Also detect proposal wording](tuned.json) | 31/32 | 32/32 | 8/10 | 8/10 |

The original rules made four incorrect assertions on embedded text and three on OCR across the full set. The final rules made zero incorrect assertions in this sample but missed three changes on text and two on OCR. A miss requires review. An empty result cannot establish that a deadline is unchanged.

### Where the rules failed

- **Cambridge, case 21.** The first rules picked March 13, 2024, the question deadline. The bid opening was March 21. We narrowed the match around the event being changed.
- **Hawaii, case 45.** The extracted text mangled the proposal line. OCR recovered February 23, 2026. The original text parser selected February 6, the question deadline. The final text parser abstained.
- **Collin County, case 5.** Page 1 contains two earlier changes. Page 2 moves the opening to February 19, 2026. Both paths recovered the last date even though OCR corrupted the prior one.
- **Rockford, case 74.** The new date appears as 06/08/2026 beside the old date. The matcher expects a spelled-out month and returned no change.
- **Panama City, case 80.** The revised August 21, 2025 deadline appears beyond the matcher's short search window. Widening every window would risk collecting nearby unrelated dates.

[Open the source and label index](SOURCES.md) · [Machine-readable manifest](cases.json)

## Scope and limits

We selected 42 cases with 34 date changes, three indefinite postponements and five no-change controls. A label describes the supplied pages only. An opening date does not necessarily equal a submission deadline. Always check the current full packet before acting. Case 2+1 reads Patterson addenda 2 and 3 in supplied order. Case 2 also tests the earlier document alone. Cases 46 and 47 cover the same procurement. Cases are not statistically independent.

One evaluator assigned the reference labels. The original 27 examples and five second-round cases informed rule changes. We then selected ten additional notices without changing the rules. These ten are all dated changes and include repeated templates. No independent blinded adjudication or complete packet discovery has been performed. The evidence page is often page 1. A fresh test should include more multi-page changes and negative controls.

OCR means rasterizing at 180 dpi in grayscale, then reading the pixels with Tesseract. Only three original image-only covers (52–54) are included, all negative controls. Most OCR examples are renderings of digital pages. This does **not** measure recall on genuine scanned deadline changes. Separate tests on those documents and a live model comparison remain open.

## Reproduce

From this directory, run the following with Python 3.12. The score command uses only the standard library and makes no network requests.

~~~sh
python score.py
~~~

To reproduce from public documents, use a fresh environment with PyMuPDF 1.26.6 and Tesseract 5.5.0 with English data on PATH. We used Python 3.12.16. The first run downloads public PDFs and verifies each SHA-256 digest before extraction. Run in an isolated workspace. Clear cache before changing OCR versions. A changed or missing PDF stops the run. Do not silently replace labels.

~~~sh
python -m pip install PyMuPDF==1.26.6
python evaluate.py --out first.json
python evaluate.py --revised --out second.json
python evaluate.py --submission --out third.json
python score.py first.json second.json third.json
~~~

## Run a model on the same inputs

Use a verified loopback port for an OpenAI-compatible model server, independent of any tool-enabled agent. In a POSIX shell set PORT and MODEL to the verified forwarded port and exact served model ID. Use BENCH_KEY only through the environment if required. No results are uploaded. The client sends the selected page text to that model. Treat PDFs as untrusted. Keep model tools and actions disabled.

~~~sh
python evaluate.py --port "$PORT" --model "$MODEL" --lanes 8 --out live8.json
python score.py live8.json
~~~

Each complete run sends 84 requests, two representations per case, with a 512-token response limit. Client concurrency defaults to eight. It neither allocates server slots nor protects other clients. For comparisons choose 8, 16 or 32 within available capacity, use fresh output files and record cache state, serving flags and competing traffic. Shared runs are marked uncontrolled. Keep them separate from isolated throughput tests. Input order repeats and cache reuse can affect timing. Output parsing is strict. Invalid responses count as failures. A connection or identity error aborts the run.

The public data contains source links, checksums, labels and predictions. Source PDFs, extracted text, credentials and live server details are excluded.
