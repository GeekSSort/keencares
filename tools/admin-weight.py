#!/usr/bin/env python3
"""What is inside the admin's big entry bundle, from its source map.
Build with the maps first:   cd backend && ADMIN_SOURCEMAP=1 node .yarn/releases/yarn-4.12.0.cjs build
Then:                         python3 -I tools/admin-weight.py [backend/.medusa/server/public/admin/assets]
Bytes are the size of each source's code inside the bundle before compression (a source map lists the bytes each file contributes).
Packages are grouped by the name after the last node_modules/; the shop's own screens are src/admin/*."""
import json, os, re, sys, collections

d = sys.argv[1] if len(sys.argv) > 1 else "backend/.medusa/server/public/admin/assets"
entry = max((f for f in os.listdir(d) if re.match(r"index-.*\.js$", f)), key=lambda f: os.path.getsize(os.path.join(d, f)))  # the biggest one is the entry
m = json.load(open(os.path.join(d, entry + ".map")))
code = open(os.path.join(d, entry), encoding="utf8").read()

# bytes per source file: decode the mappings and count generated characters per source segment
sources = m["sources"]
VLQ = {c: i for i, c in enumerate("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/")}


def vlq(s, i):
    shift = value = 0
    while True:
        digit = VLQ[s[i]]; i += 1
        value |= (digit & 31) << shift
        if not digit & 32:
            break
        shift += 5
    return (-(value >> 1) if value & 1 else value >> 1), i


per = collections.Counter()
lines = code.split("\n")
src = 0
for ln, seg_line in enumerate(m["mappings"].split(";")):
    col = 0
    prev = None  # (column, source index) of the previous segment on this line
    line_len = len(lines[ln]) if ln < len(lines) else 0
    for seg in seg_line.split(","):
        if not seg:
            continue
        i = 0; fields = []
        while i < len(seg):
            v, i = vlq(seg, i); fields.append(v)
        col += fields[0]
        if prev is not None:
            per[prev[1]] += col - prev[0]
        if len(fields) >= 4:
            src += fields[1]
            prev = (col, src)
        else:
            prev = None
    if prev is not None:
        per[prev[1]] += max(0, line_len - prev[0])

total = sum(per.values())
group = collections.Counter()
for idx, n in per.items():
    p = sources[idx].replace("\\", "/")
    if "node_modules/" in p:
        name = p.rsplit("node_modules/", 1)[1].split("/")
        name = "/".join(name[:2]) if name[0].startswith("@") else name[0]
    elif "/src/admin/" in p:
        name = "OURS " + p.split("/src/admin/", 1)[1].split("/")[0]
    else:
        name = "other"
    group[name] += n

print(f"{entry}: {os.path.getsize(os.path.join(d, entry))/1048576:.1f} MB, mapped {total/1048576:.1f} MB")
ours = sum(n for k, n in group.items() if k.startswith("OURS "))
print(f"the shop's own screens (src/admin): {ours/1024:.0f} KB ({ours/total*100:.1f}%)")
print("\nlargest groups:")
for k, n in group.most_common(22):
    print(f"{n/1024:8.0f} KB {n/total*100:5.1f}%  {k}")
