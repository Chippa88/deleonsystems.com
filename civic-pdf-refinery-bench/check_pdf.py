"""Offline PDF round trip and adversarial citation checks. Requires PyMuPDF."""
import platform
import statistics
import time
import fitz
from bench import case, accepted

def test():
    documents = []
    for i in range(64):
        pages, gold = case(i)
        with fitz.open() as doc:
            for p in range(1, max(pages)+1):
                doc.new_page().insert_text((36,60), pages.get(p,'General conditions.'))
            documents.append((doc.tobytes(), gold))
    times = []
    for _ in range(5):
        count = 0
        start = time.perf_counter()
        for content, gold in documents:
            with fitz.open(stream=content, filetype='pdf') as doc:
                pages = {p.number+1:p.get_text() for p in doc}
                count += len(pages)
            if not accepted(gold, pages, gold):
                raise ValueError('Valid citation rejected')
            for wrong in [dict(page=1), dict(quote='Fabricated'), dict(deadline='2027-02-10')]:
                if accepted({**gold, **wrong}, pages, gold):
                    raise ValueError('Invalid result accepted')
        times.append(time.perf_counter()-start)
    print(platform.python_version(), fitz.VersionBind, count, 'pages per pass')
    print('64 valid and 192 invalid checks per pass. Median seconds:',statistics.median(times))

if __name__ == '__main__':
    test()
