#!/usr/bin/env python3
"""Lists storefront source files that nothing reaches. Run from storefront/: python3 ../tools/unused-files.py
Starts from everything under src/app, proxy.ts and the *.check.mts scripts and follows import / export-from / import() through the
@lib, @modules and relative paths. A file it prints is not imported by anything live (kept on purpose: see docs/dev/notes/storefront-performance.md)."""
import os, re, sys, json
root=os.getcwd(); src=os.path.join(root,"src")
alias={"@lib/":"src/lib/","@modules/":"src/modules/","@styles/":"src/styles/","@/":"src/"}
try:
    ts=json.load(open("tsconfig.json"))
    paths=ts.get("compilerOptions",{}).get("paths",{})
    alias={k.replace("*",""):v[0].replace("*","") for k,v in paths.items()}
except Exception as e: print("tsconfig",e)
files=[]
for d,_,fs in os.walk(src):
    for f in fs:
        if re.search(r"\.(tsx?|mts|css|json)$",f): files.append(os.path.relpath(os.path.join(d,f),root))
fileset=set(files)
exts=["",".ts",".tsx",".mts",".css",".json","/index.ts","/index.tsx"]
def resolve(spec,frm):
    cands=[]
    if spec.startswith("."): cands.append(os.path.normpath(os.path.join(os.path.dirname(frm),spec)))
    else:
        for k,v in alias.items():
            if spec.startswith(k): cands.append(os.path.normpath(os.path.join(v,spec[len(k):])))
    for c in cands:
        for e in exts:
            if c+e in fileset: return c+e
    return None
imp=re.compile(r'''(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)|require\(\s*['"]([^'"]+)['"]\s*\)''',re.S)
graph={}
for f in files:
    if f.endswith((".css",".json")): graph[f]=[]; continue
    t=open(f,encoding="utf8",errors="ignore").read()
    out=[]
    for m in imp.finditer(t):
        spec=next(g for g in m.groups() if g)
        r=resolve(spec,f)
        if r: out.append(r)
    graph[f]=out
# entry points: everything under src/app, proxy, instrumentation, and *.check.mts / scripts
entries=[f for f in files if f.startswith("src/app/") or re.search(r"src/(proxy|middleware|instrumentation)\.",f) or f.endswith(".check.mts")]
seen=set(entries); stack=list(entries)
while stack:
    f=stack.pop()
    for g in graph.get(f,[]):
        if g not in seen: seen.add(g); stack.append(g)
# css imported via string in tsx is covered; also anything referenced by tailwind content not needed
orph=sorted(f for f in files if f not in seen)
print(len(files),"files",len(orph),"unreferenced")
for f in orph: print(f, os.path.getsize(f))
