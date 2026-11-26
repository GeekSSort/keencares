#!/usr/bin/env python3
"""Page weight of the local production storefront: decoded HTML bytes, the part that is hydration (flight) data,
product cards drawn, and the median first byte and total time of 5 requests (after one warm-up).
usage: python3 -I tools/page-weight.py [base url, default http://localhost:8001] [out.json]  (a production build: cd storefront && npx next build && npx next start -p 8001)"""
import json, re, statistics, subprocess, sys, time

base = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8001"
out = sys.argv[2] if len(sys.argv) > 2 else None


def get(path):
    # decoded body (curl --compressed), plus time to first byte and total from curl itself
    r = subprocess.run(
        ["curl", "-s", "--compressed", "-H", "Sec-Fetch-Dest: document", "-H", "Accept: text/html", "-o", "-", "-w", "\n%{time_starttransfer} %{time_total}", base + path],
        capture_output=True, timeout=60,
    )
    body, _, tail = r.stdout.rpartition(b"\n")
    ttfb, total = (float(x) for x in tail.split())
    return body, ttfb, total


def measure(path):
    get(path)  # warm-up
    runs = [get(path) for _ in range(5)]
    body = runs[0][0]
    text = body.decode("utf8", "replace")
    flight = sum(len(m) for m in re.findall(r"self\.__next_f\.push\(\[1,\"(.*?)\"\]\)", text, flags=re.S))
    return {
        "html_bytes": len(body),
        "flight_bytes": flight,
        "product_cards": text.count('data-testid="product-wrapper"'),
        "images": text.count("<img "),
        "ttfb_ms": round(statistics.median(r[1] for r in runs) * 1000),
        "total_ms": round(statistics.median(r[2] for r in runs) * 1000),
    }


pages = ["/", "/store", "/categories/supplements", "/about", "/blog", "/delivery"]
# one real product page
store = get("/store")[0].decode("utf8", "replace")
m = re.search(r'href="(/products/[^"?#]+)"', store)
if m:
    pages.append(m.group(1))

result = {p: measure(p) for p in pages}
print(f"{'page':44} {'html KB':>8} {'flight KB':>10} {'cards':>6} {'imgs':>5} {'ttfb':>6} {'total':>6}")
for p, r in result.items():
    print(f"{p[:44]:44} {r['html_bytes']/1024:8.0f} {r['flight_bytes']/1024:10.0f} {r['product_cards']:6} {r['images']:5} {r['ttfb_ms']:6} {r['total_ms']:6}")
if out:
    json.dump(result, open(out, "w"), indent=1)
