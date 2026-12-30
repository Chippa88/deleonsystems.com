"""Civic PDF Refinery Bench. Python 3.10+. No network access unless --port is set."""
import argparse
import concurrent.futures
import http.client
import json
import math
import os
import statistics
import time
from pathlib import Path


def audit():
    for row in json.loads(Path(__file__).with_name('gb10.json').read_text()):
        lanes = row['lanes']
        total = sum(x['completion_tokens'] for x in lanes)
        decode = sum(x['decode_tps'] for x in lanes)
        rate = total / row['wall_s']
        first = statistics.mean(x['ttft_s'] for x in lanes)
        if (len(lanes) != int(row['flags'][1]) or total != row['completion_tokens']
                or abs(decode-row['combined_decode_tps']) > .01
                or abs(rate-row['combined_end_to_end_tps']) > .005
                or abs(first-row['ttft_mean_s']) > .0001):
            raise ValueError('Historical data mismatch')
        print(f"Lium GB10 | {len(lanes)} lanes | {decode:.1f} decode | {rate:.2f} end-to-end | {first:.4f}s mean TTFT")


def case(i):
    page = i % 7 + 2
    due = f'2027-03-{1+i%27:02d}'
    quote = 'Revised bid deadline: ' + due
    pages = {1: f'Notice {i}. Original bid deadline: 2027-02-10.',
             page: 'Addendum 1. ' + quote + '. Questions close 2027-02-22.'}
    expected = dict(deadline=due, page=page, quote=quote)
    if i % 4 == 3:
        pages[page] = 'Addendum 1. Deadline withdrawn. New date pending.'
        expected = dict(deadline=None, page=page, quote='Deadline withdrawn')
    return pages, expected


def accepted(obj, pages, expected):
    return (isinstance(obj, dict) and type(obj.get('page')) is int and obj == expected
            and obj['quote'] in pages[obj['page']])


def api(port, path, payload=None):
    conn = http.client.HTTPConnection('127.0.0.1', port, timeout=90)
    headers = {'Content-Type': 'application/json'}
    if os.getenv('BENCH_KEY'):
        headers['Authorization'] = 'Bearer ' + os.environ['BENCH_KEY']
    try:
        conn.request('POST' if payload else 'GET', '/v1/' + path,
                     json.dumps(payload) if payload else None, headers)
        r = conn.getresponse()
        if r.status != 200:
            raise RuntimeError(f'HTTP {r.status}')
        return json.loads(r.read(2000000))
    finally:
        conn.close()


def request(i):
    pages, expected = case(i)
    prompt = ('Return only a JSON object with keys deadline (latest bid deadline YYYY-MM-DD '
              'or null if withdrawn), page (integer for controlling addendum), quote '
              '(copy exactly the Revised bid deadline line including date without final period, '
              'or the words Deadline withdrawn). Pages: ' + json.dumps(pages))
    start = time.perf_counter()
    try:
        answer = api(args.port, 'chat/completions', dict(model=args.model, temperature=0,
                     max_tokens=256, messages=[dict(role='user', content=prompt)]))
        if answer.get('model') != args.model:
            return 'identity_error', 0
        obj = json.loads(answer['choices'][0]['message']['content'])
        status = 'verified' if accepted(obj, pages, expected) else 'incorrect'
    except (ValueError, KeyError, IndexError, TypeError):
        status = 'invalid_response'
    except (OSError, http.client.HTTPException, RuntimeError):
        status = 'transport_error'
    return status, time.perf_counter()-start


def run():
    if args.model not in [m['id'] for m in api(args.port,'models')['data']]:
        raise SystemExit('Model absent. Check verified local forward and served ID.')
    if request(1000)[0] in ('identity_error', 'transport_error'):
        raise SystemExit('Warmup failed. Check model identity and connection.')
    with open(args.out, 'x', encoding='utf8') as f:
        for width in args.lanes:
            for trial in range(1, args.repeats+1):
                with concurrent.futures.ThreadPoolExecutor(width) as pool:
                    start = time.perf_counter()
                    results = list(pool.map(request, range(64)))
                    wall = time.perf_counter()-start
                states, times = zip(*results)
                good = states.count('verified')
                data = dict(workload='synthetic-v1', model=args.model, lanes=width,
                            trial=trial, requests=64, wall_s=round(wall, 4),
                            counts={k:states.count(k) for k in sorted(set(states))},
                            verified_per_min=round(60*good/wall, 2),
                            p95_elapsed_s=round(sorted(times)[math.ceil(.95*len(times))-1],4))
                line = json.dumps(data)
                print(line, flush=True)
                print(line, file=f, flush=True)
                if 'identity_error' in states or 'transport_error' in states:
                    raise SystemExit('Stopped after errors. Review the last batch.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int)
    parser.add_argument('--model')
    parser.add_argument('--out')
    parser.add_argument('--lanes', nargs='+', type=int, choices=[1,4,8,16,32], default=[1])
    parser.add_argument('--repeats', type=int, choices=[1,2,3], default=1)
    args = parser.parse_args()
    if args.port is None:
        audit()
    elif not args.model or not args.out or not 1 <= args.port <= 65535:
        parser.error('Supply a valid loopback port, exact model ID and new output path.')
    else:
        run()
