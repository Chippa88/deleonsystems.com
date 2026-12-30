"""Rebuild or check the public evidence snapshot with Python 3.10+."""
import csv
import io
import json
import math
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def read(name):
    return json.loads((ROOT / name).read_text(encoding="utf8"))


def require(ok, message):
    if not ok:
        raise ValueError(message)


def batches(runs):
    rows = []
    for run in sorted(runs, key=lambda x: len(x["lanes"])):
        lanes = run["lanes"]
        n = len(lanes)
        require(n == int(run["flags"][run["flags"].index("--max-running")+1]), "width")
        require(all(x["completion_tokens"] == 256 for x in lanes), "output length")
        tokens = sum(x["completion_tokens"] for x in lanes)
        require(tokens == run["completion_tokens"] and run["wall_s"] > 0, "batch")
        rate = tokens / run["wall_s"]
        decode = sum(x["decode_tps"] for x in lanes)
        ttft = statistics.mean(x["ttft_s"] for x in lanes)
        for key, value, tol in [("combined_decode_tps", decode, .051),
                                ("combined_end_to_end_tps", rate, .0051),
                                ("ttft_mean_s", ttft, .000051)]:
            require(math.isclose(run[key], value, abs_tol=tol), key)
        rows.append([n, tokens, run["wall_s"], round(decode, 1), round(rate, 2),
                     round(ttft, 4), round(250000 / (3600 * rate), 4)])
    require([r[0] for r in rows] == [16, 32], "expected one batch per width")
    return rows


def scores():
    cases = read("amendments/cases.json")
    gold, fresh = cases["labels"], set(cases["fresh"])
    require(len(gold) == 42 and len(fresh) == 10 and fresh < gold.keys(), "split")
    for name in ("baseline", "revised", "tuned"):
        run = read(f"amendments/{name}.json")
        pred = {(r["mode"], r["case"]): r["prediction"] for r in run["results"]}
        require(len(pred) == len(run["results"]) == 84, "missing or duplicate predictions")
        for mode in ("text", "ocr"):
            for group, ids in [("development", gold.keys()-fresh), ("additional", fresh)]:
                failed = sorted(i for i in ids if pred[mode, i] != gold[i])
                wrong = sum(pred[mode, i][0] not in ("none", "invalid") for i in failed)
                yield [name, mode, group, len(ids), len(ids)-len(failed), wrong,
                       len(failed)-wrong, " ".join(failed)]


def chart(rows):
    svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 270" font-family="sans-serif" fill="#f5fafb">',
           '<title>GB10 batch throughput and mean first-token delay</title>',
           '<rect width="900" height="270" rx="12" fill="#102539"/>',
           '<text x="28" y="39" font-size="16" fill="#a6c4d6">DELEON SYSTEMS   /   GB10     •     256 OUTPUT TOKENS PER REQUEST</text>']
    for x, col, label, color, digits in [(145,4,"Output tokens / second","#58d8c2",2),
                                         (535,5,"First token / seconds","#ffba72",3)]:
        svg.append(f'<text x="{x}" y="85" font-size="20">{label}</text>')
        for j, row in enumerate(rows):
            y = 108 + 53*j
            width = round(225*row[col]/max(r[col] for r in rows))
            if col == 4:
                svg.append(f'<text x="28" y="{y+21}" font-size="19">{row[0]} lanes</text>')
            svg.append(f'<rect x="{x}" y="{y}" width="{width}" height="26" fill="{color}"/>')
            svg.append(f'<text x="{x+width+10}" y="{y+21}" font-size="19">{row[col]:.{digits}f}</text>')
    svg.append('<text x="28" y="239" font-size="16" fill="#a6c4d6">One batch per width   /   Each panel starts at zero and uses its own scale.</text></svg>')
    return "\n".join(svg)+"\n"


def table(header, rows):
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(header.split())
    writer.writerows(rows)
    return buf.getvalue()


def main():
    require(sys.argv[1:] in ([], ["--write"]), "usage: python report.py [--write]")
    rows = batches(read("gb10.json"))
    outputs = {
        "batches.csv": table("lanes output_tokens wall_s sum_decode_tps wall_tps mean_ttft_s estimated_usd_per_million", rows),
        "answers.csv": table("method mode split cases correct wrong_assertion missing_or_invalid failed_ids", scores()),
        "tradeoff.svg": chart(rows),
    }
    for name, data in outputs.items():
        path = ROOT / name
        if "--write" in sys.argv:
            path.write_text(data, encoding="utf8")
        require(path.read_text(encoding="utf8") == data, f"stale {name}")
    print("Verified two batches, 48 lanes and 252 scored predictions.")


if __name__ == "__main__":
    main()
