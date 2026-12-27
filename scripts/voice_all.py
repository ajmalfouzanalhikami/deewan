#!/usr/bin/env python3
"""Narrate every post that has no audio yet, time-boxed. Resumable: skips posts whose mp3 exists."""
import glob, json, os, re, subprocess, sys, time

BUDGET = int(sys.argv[sys.argv.index("--budget") + 1]) if "--budget" in sys.argv else 95
SHARD = int(sys.argv[sys.argv.index("--shard") + 1]) if "--shard" in sys.argv else 0
OF = int(sys.argv[sys.argv.index("--of") + 1]) if "--of" in sys.argv else 1
FFPROBE = "ffprobe"
posts = []
for f in glob.glob("src/content/posts/*.md"):
    s = open(f, encoding="utf-8").read()
    fm = s.split("---", 2)[1]
    slug = re.search(r'^slug:\s*"([^"]+)"', fm, re.M)
    wc = re.search(r"^wordCount:\s*(\d+)", fm, re.M)
    if not slug:
        continue
    slug = slug.group(1)
    mp3 = "public/audio/" + slug.replace("/", "-") + ".mp3"
    if os.path.exists(mp3) and "audio:" in fm:
        continue
    w = int(wc.group(1)) if wc else 999
    if w < 25:
        continue
    posts.append((w, slug, f))
posts.sort()
posts = [p for i, p in enumerate(posts) if i % OF == SHARD]
total_left = len(posts)
start = time.time()
done = 0
for wc, slug, f in posts:
    if time.time() - start > BUDGET:
        break
    t0 = time.time()
    r = subprocess.run(["python3", "scripts/voice.py", slug], capture_output=True, text=True)
    if r.returncode != 0:
        print("FAIL", slug, r.stderr[-200:]); continue
    mp3 = "public/audio/" + slug.replace("/", "-") + ".mp3"
    dur = subprocess.run([FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3],
                         capture_output=True, text=True).stdout.strip()
    dur = int(float(dur or 0))
    s = open(f, encoding="utf-8").read()
    if "audio:" not in s:
        s = re.sub(r"^wordCount:", 'audio: "/deewan/audio/%s.mp3"\naudioDuration: %d\nwordCount:' % (slug.replace("/", "-"), dur), s, count=1, flags=re.M)
        open(f, "w", encoding="utf-8").write(s)
    done += 1
    print("ok %s %ds %ds" % (slug, dur, int(time.time() - t0)))
print("batch done=%d remaining_before=%d elapsed=%ds" % (done, total_left, int(time.time() - start)))
