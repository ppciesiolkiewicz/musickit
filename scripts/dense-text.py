#!/usr/bin/env python3
"""
Finds crowded paragraphs in course sections and /learn articles: too many note and chord names in one string (see
"Who you're writing for: the level" in the teaching-voice skill). With --like, also ranks every paragraph by how close
it is to a paragraph you flagged, using a local Ollama embedding model, to find more of the same kind.

    ollama serve & ollama pull nomic-embed-text            (once, only for --like)
    python3 scripts/dense-text.py                          the densest paragraphs (8 or more names)
    python3 scripts/dense-text.py --min 6
    python3 scripts/dense-text.py --like "Every chord starts from one note, the root, ..." [--top 20]

A "name" is a note or chord letter (G, F♯, Am7, Bdim) or a {{degree}} token. Lines shorter than 80 characters are
left out. The count is a pointer, not a verdict: a picture next to the text can carry a list the text should drop,
and a later section may need it.
"""
import argparse, glob, json, math, re, urllib.request

ROOT = __file__.rsplit("/scripts/", 1)[0]
FILES = glob.glob(f"{ROOT}/src/features/course/lessons/*.ts") + glob.glob(f"{ROOT}/src/features/articles/content/*.ts")
NAME = re.compile(r"(?<![\w{])[A-G][♯♭]?(?:maj7|m7♭5|m7|m|7|dim|aug|sus\d|6|9)?(?![\w}])|\{\{[^}]+\}\}")
STRING = re.compile(r'"((?:[^"\\]|\\.){80,})"')


def paragraphs():
    for f in sorted(FILES):
        for n, line in enumerate(open(f, encoding="utf-8"), 1):
            for s in STRING.findall(line):
                yield f[len(ROOT) + 1:], n, s


def embed(texts):
    out = []
    for i in range(0, len(texts), 64):
        body = json.dumps({"model": "nomic-embed-text", "input": texts[i:i + 64]}).encode()
        req = urllib.request.Request("http://localhost:11434/api/embed", body, {"Content-Type": "application/json"})
        out += json.load(urllib.request.urlopen(req, timeout=120))["embeddings"]
    return out


def cos(a, b):
    return sum(x * y for x, y in zip(a, b)) / math.sqrt(sum(x * x for x in a) * sum(y * y for y in b))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--min", type=int, default=8, help="names in one paragraph to report (default 8)")
    ap.add_argument("--like", help="a flagged paragraph: rank the rest by similarity to it (needs Ollama)")
    ap.add_argument("--top", type=int, default=15)
    a = ap.parse_args()
    rows = [(len(NAME.findall(s)), f, n, s) for f, n, s in paragraphs()]
    if a.like:
        e = embed([a.like] + [r[3] for r in rows])
        ranked = sorted(((cos(e[0], v), *r) for v, r in zip(e[1:], rows)), reverse=True)[: a.top]
        print("== most like the flagged paragraph (similarity, names)")
        for sim, k, f, n, s in ranked:
            print(f"{sim:.3f} {k:2d}  {f}:{n}  {s[:150]}")
    print(f"== {a.min} or more names in one paragraph")
    for k, f, n, s in sorted(rows, key=lambda r: -r[0]):
        if k >= a.min:
            print(f"{k:2d}  {f}:{n}  {s[:150]}")


if __name__ == "__main__":
    main()
