#!/usr/bin/env python3
"""Narrate a post with edge-tts. Malayalam in ml-IN-MidhunNeural, Arabic runs in ar-SA-HamedNeural.
Usage: voice.py <slug> [--rate -8]"""
import asyncio, html, os, re, subprocess, sys, tempfile
import edge_tts

ML_VOICE = "ml-IN-MidhunNeural"
AR_VOICE = "ar-SA-HamedNeural"
FFMPEG = "/opt/instinct/media/bin/ffmpeg" if os.path.exists("/opt/instinct/media/bin/ffmpeg") else "ffmpeg"
AR = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]")
AR_RUN = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF][\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\s\u060C\u061B\u061F\u0640.,:'\"()\[\]0-9\u0660-\u0669\u06D6-\u06ED]*")

def plain(md):
    body = md.split("---", 2)[2] if md.startswith("---") else md
    t = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", body)
    t = re.sub(r"(?i)<br\s*/?>", "\n", t)
    t = re.sub(r"(?i)</(p|div|h[1-6]|li|blockquote|figure|figcaption)>", "\n\n", t)
    t = re.sub(r"<[^>]+>", "", t)
    t = html.unescape(t)
    t = re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", t)
    t = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", t)
    t = re.sub(r"https?://\S+", " ", t)
    t = re.sub(r"[ \t]+", " ", t)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()

def segments(text):
    out, pos = [], 0
    for m in AR_RUN.finditer(text):
        run = m.group(0).strip()
        if len(AR.findall(run)) < 4:
            continue
        before = text[pos:m.start()].strip()
        if before:
            out.append(("ml", before))
        out.append(("ar", run))
        pos = m.end()
    tail = text[pos:].strip()
    if tail:
        out.append(("ml", tail))
    return out

async def say(text, voice, rate, path):
    await edge_tts.Communicate(text, voice, rate=rate).save(path)

def main():
    slug = sys.argv[1]
    rate = "-8%"
    if "--rate" in sys.argv:
        rate = sys.argv[sys.argv.index("--rate") + 1] + "%"
    fname = "src/content/posts/" + slug.replace("/", "-") + ".md"
    text = plain(open(fname, encoding="utf-8").read())
    segs = segments(text)
    tmp = tempfile.mkdtemp()
    jobs = []
    for i, (kind, chunk) in enumerate(segs):
        parts = [chunk[j:j+1400] for j in range(0, len(chunk), 1400)] if kind == "ml" else [chunk]
        for k, part in enumerate(parts):
            jobs.append((os.path.join(tmp, "%04d-%d.mp3" % (i, k)), kind, part))
    async def run_all():
        sem = asyncio.Semaphore(8)
        async def one(p, kind, part):
            async with sem:
                for attempt in range(4):
                    try:
                        await say(part, ML_VOICE if kind == "ml" else AR_VOICE, rate, p)
                        return
                    except Exception as e:
                        if attempt == 3:
                            raise
                        await asyncio.sleep(2 + attempt * 3)
        await asyncio.gather(*[one(p, kind, part) for p, kind, part in jobs])
    asyncio.run(run_all())
    files = [p for p, _, _ in jobs]
    lst = os.path.join(tmp, "list.txt")
    with open(lst, "w") as fh:
        for p in files:
            fh.write("file '%s'\n" % p)
    out = "public/audio/" + slug.replace("/", "-") + ".mp3"
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst,
                    "-c:a", "libmp3lame", "-b:a", "48k", "-ar", "24000", "-ac", "1",
                    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", out], check=True)
    dur = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out],
                         capture_output=True, text=True).stdout.strip()
    print("%s segments=%d dur=%.0fs size=%dKB" % (out, len(files), float(dur or 0), os.path.getsize(out)//1024))

main()
