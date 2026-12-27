#!/usr/bin/env python3
"""Narrate a post with edge-tts, shaping pace/volume/pitch per paragraph.
Malayalam: ml-IN-MidhunNeural. Arabic runs: ar-SA-HamedNeural.
Usage: voice.py <slug> [--base -2]"""
import asyncio, html, os, re, subprocess, sys, tempfile
import edge_tts

ML_VOICE = "ml-IN-MidhunNeural"
AR_VOICE = "ar-SA-HamedNeural"
FFMPEG = "/opt/instinct/media/bin/ffmpeg" if os.path.exists("/opt/instinct/media/bin/ffmpeg") else "ffmpeg"
AR = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]")
AR_RUN = re.compile(r"[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF][\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\s\u060C\u061B\u061F\u0640.,:'\"()\[\]0-9\u0660-\u0669\u06D6-\u06ED]*")
SOLEMN = ("മരണ", "ഖബർ", "ഖബറ", "ആഖിറ", "ദുഃഖ", "കരഞ്ഞ", "കരയ", "യുദ്ധ", "രക്ത", "മയ്യിത്ത", "ശവ", "വേദന", "നഷ്ട", "കണ്ണുനീർ", "അന്ത്യ")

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
    return re.sub(r"\n{3,}", "\n\n", t).strip()

def shape(par):
    """Return (rate%, pitchHz, volume%) for one paragraph, from its own sense."""
    rate, pitch, vol = 0, 0, 0
    words = len(re.findall(r"[\u0d00-\u0d7f]+", par))
    if "?" in par:
        rate += 3; pitch += 3
    if "!" in par:
        rate += 5; vol += 4; pitch += 2
    if par.count('"') + par.count('\u201c') + par.count('\u201d') >= 2:
        rate -= 4; pitch -= 2
    if any(w in par for w in SOLEMN):
        rate -= 6; vol -= 5; pitch -= 4
    if words > 90:
        rate -= 4
    elif words < 25:
        rate += 2
    long_words = [w for w in re.findall(r"[\u0d00-\u0d7f]+", par) if len(w) > 15]
    if len(long_words) >= 3:
        rate -= 3
    return max(-25, min(20, rate)), max(-15, min(15, pitch)), max(-20, min(15, vol))

def sentences(chunk):
    parts = re.split(r"(?<=[.!?\u0964])\s+", chunk)
    out, cur = [], ""
    for s in parts:
        if len(cur) + len(s) > 900 and cur:
            out.append(cur.strip()); cur = s
        else:
            cur = (cur + " " + s).strip()
    if cur:
        out.append(cur)
    return [p for p in out if p.strip()]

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

async def say(text, voice, rate, pitch, vol, path):
    await edge_tts.Communicate(text, voice, rate="%+d%%" % rate, pitch="%+dHz" % pitch, volume="%+d%%" % vol).save(path)

def main():
    slug = sys.argv[1]
    base = -2
    if "--base" in sys.argv:
        base = int(sys.argv[sys.argv.index("--base") + 1])
    text = plain(open("src/content/posts/" + slug.replace("/", "-") + ".md", encoding="utf-8").read())
    tmp = tempfile.mkdtemp()
    jobs = []          # (path, kind, text, rate, pitch, vol) ; kind 'gap' for silence
    n = 0
    for kind, chunk in segments(text):
        if kind == "ar":
            n += 1
            jobs.append((os.path.join(tmp, "a%04d.mp3" % n), "ar", chunk, base - 4, -2, 0))
            continue
        for par in [p for p in chunk.split("\n\n") if p.strip()]:
            r, pi, v = shape(par)
            for s in sentences(par):
                n += 1
                jobs.append((os.path.join(tmp, "a%04d.mp3" % n), "ml", s, base + r, pi, v))
            n += 1
            jobs.append((os.path.join(tmp, "g%04d.mp3" % n), "gap", "0.55" if not par.rstrip().endswith((":", "?")) else "0.8", 0, 0, 0))

    async def build():
        sem = asyncio.Semaphore(8)
        async def one(path, kind, txt, r, pi, vol_):
            if kind == "gap":
                subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                                "anullsrc=r=24000:cl=mono", "-t", txt, "-c:a", "libmp3lame", "-b:a", "48k", path], check=True)
                return
            async with sem:
                variants = [txt, re.sub(r'[\u200b-\u200f\u202a-\u202e\u2066-\u2069]', '', txt),
                            re.sub(r'[^\u0d00-\u0d7f\u0600-\u06ff\s.,;:!?\'"()\-]', ' ', txt)]
                for v in variants:
                    for attempt in range(3):
                        try:
                            await say(v, ML_VOICE if kind == "ml" else AR_VOICE, r, pi, v_, path) if False else await say(v, ML_VOICE if kind == "ml" else AR_VOICE, r, pi, vol_, path)
                            return
                        except Exception:
                            await asyncio.sleep(1 + attempt * 2)
                with open('/tmp/voice-skips.log', 'a') as fh:
                    fh.write(path + '\t' + txt[:120].replace('\n', ' ') + '\n')
                subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-f", "lavfi", "-i",
                                "anullsrc=r=24000:cl=mono", "-t", "0.4", "-c:a", "libmp3lame", "-b:a", "48k", path], check=True)
        await asyncio.gather(*[one(*j) for j in jobs])
    asyncio.run(build())

    lst = os.path.join(tmp, "list.txt")
    with open(lst, "w") as fh:
        for j in jobs:
            fh.write("file '%s'\n" % j[0])
    out = "public/audio/" + slug.replace("/", "-") + ".mp3"
    subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst,
                    "-c:a", "libmp3lame", "-b:a", "48k", "-ar", "24000", "-ac", "1",
                    "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", out], check=True)
    dur = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out],
                         capture_output=True, text=True).stdout.strip()
    shaped = len({j[3] for j in jobs if j[1] != "gap"})
    print("%s units=%d distinct_rates=%d dur=%.0fs size=%dKB" % (out, len(jobs), shaped, float(dur or 0), os.path.getsize(out) // 1024))

main()
