"""Recompute joint matches, wrong assertions and misses from prediction files."""
import json
import sys
from pathlib import Path

cases=json.loads(Path(__file__).with_name('cases.json').read_text())
gold=cases['labels']
for path in sys.argv[1:] or ['baseline.json','revised.json','tuned.json']:
    run=json.loads(Path(path).read_text())
    rows=run['results']
    pairs={(x['mode'],x['case']) for x in rows}
    if len(rows)!=len(pairs) or pairs!={(mode,k) for mode in ('text','ocr') for k in gold}:
        raise ValueError('Incomplete, duplicated or unknown cases')
    print(run['method'])
    for mode in ('text','ocr'):
        for group in ('development','fresh','all'):
            part=[r for r in rows if r['mode']==mode and (group=='all' or
                  (r['case'] in cases['fresh'])==(group=='fresh'))]
            errors=[r for r in part if r['prediction']!=gold[r['case']]]
            wrong=[r for r in errors if r['prediction'][0] not in ('none','invalid')]
            print(mode, group, f'{len(part)-len(errors)}/{len(part)}',
                  'wrong assertions',len(wrong),'errors',[r['case'] for r in errors])
