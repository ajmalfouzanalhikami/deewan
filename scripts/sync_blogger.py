#!/usr/bin/env python3
"""Keep the Deewan site in step with the Blogger blog.

Runs unattended in GitHub Actions (see .github/workflows/deploy.yml), but it is
plain Python and runs the same way locally:

    python3 scripts/sync_blogger.py

What it does, in order:

 1. Reads the blog's sitemap to learn every post URL and its last-modified time.
 2. Compares that with what is already in src/content/posts.
      - post missing            -> import it
      - lastmod newer           -> re-import it, replacing the file in place
      - nothing newer           -> touch nothing
 3. Downloads only the images it has not seen before, converts them to WebP.
 4. Writes the Markdown file (same shape the first import produced).
 5. Refreshes src/data/comments.json for posts that have comments.
 6. Writes a social card for a post that does not have one yet.

It never edits a word of his text, and it is idempotent: a day with no new or
edited post leaves the working tree byte-for-byte unchanged, so the workflow
commits nothing and the site does not rebuild.

Fallbacks, so a new post can never break the build:
  - no title      -> title stays empty; the site prints "തലക്കെട്ടില്ലാത്ത കുറിപ്പ്"
                     plus the date (src/lib/site.ts displayTitle). A social card
                     is drawn with that same fallback text.
  - no labels     -> the post simply has no label chips, is listed in the archive
                     and the timeline, and does not appear in the label shelf.
  - no images     -> cover stays empty; the article shows its text alone.
  - bad image     -> skipped and counted; the rest of the post imports.
"""

import base64
import hashlib
import io
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import datetime

from bs4 import BeautifulSoup, NavigableString, Tag
from PIL import Image, ImageDraw, ImageFont

from house_style import apply_to_html

BASE = 'https://deewanbyfouzan.blogspot.com'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POSTS = os.path.join(ROOT, 'src', 'content', 'posts')
IMAGES = os.path.join(ROOT, 'public', 'images')
OG = os.path.join(ROOT, 'public', 'og')
COMMENTS = os.path.join(ROOT, 'src', 'data', 'comments.json')
FONT = os.path.join(ROOT, 'assets', 'fonts', 'NotoSerifMalayalam.ttf')
UA = {'User-Agent': 'Deewan-site-sync/1.0 (+https://ajmalfouzanalhikami.github.io/deewan/)'}

ML_MONTHS = ['ജനുവരി', 'ഫെബ്രുവരി', 'മാർച്ച്', 'ഏപ്രിൽ', 'മേയ്', 'ജൂൺ',
             'ജൂലൈ', 'ഓഗസ്റ്റ്', 'സെപ്റ്റംബർ', 'ഓക്ടോബർ', 'നവംബർ', 'ഡിസംബർ']
NO_TITLE = 'തലക്കെട്ടില്ലാത്ത കുറിപ്പ്'

report = {'new': [], 'updated': [], 'unchanged': 0, 'images': 0, 'image_failures': [], 'comments': 0, 'cards': 0}


def get(url, timeout=30):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()


def norm_img(u):
    u = (u or '').strip()
    if u.startswith('data:'):
        return u
    if u.startswith('//'):
        u = 'https:' + u
    u = re.sub(r'/s\d+/', '/s1600/', u)
    u = re.sub(r'=s\d+(-c)?$', '=s1600', u)
    if 'blogger.googleusercontent.com' in u or 'bp.blogspot.com' in u:
        if not re.search(r'=[swh]\d+', u) and '/s1600/' not in u:
            u = u + '=w1600'
    return u


def clean(html, imgmap):
    """Blogger HTML -> the same tidy HTML the first import produced."""
    soup = BeautifulSoup(html, 'html.parser')
    for t in soup.find_all(['script', 'style', 'noscript']):
        t.decompose()
    for t in soup.find_all('message-content'):
        t.unwrap()
    for a in soup.find_all('a'):
        href = a.get('href', '')
        if a.find('img') and ('blogger.googleusercontent' in href or 'bp.blogspot.com' in href or 'photos.google' in href):
            a.unwrap()
    for img in soup.find_all('img'):
        src = img.get('src') or img.get('data-src') or ''
        local = imgmap.get(norm_img(src)) or imgmap.get(src)
        if local:
            img['src'] = local
            img['loading'] = 'lazy'
            img['decoding'] = 'async'
            img['alt'] = img.get('alt', '') or ''
            for k in list(img.attrs):
                if k not in ('src', 'alt', 'loading', 'decoding'):
                    del img[k]
        else:
            img.decompose()
    for t in soup.find_all(True):
        if t.name == 'a':
            h = t.get('href', '')
            for k in list(t.attrs):
                if k != 'href':
                    del t[k]
            t['rel'] = 'noopener'
            if h.startswith(BASE):
                t['href'] = '/deewan' + h.replace(BASE, '')
            elif h.startswith('/'):
                t['href'] = '/deewan' + h
        elif t.name == 'img':
            pass
        else:
            for k in list(t.attrs):
                if t.name in ('td', 'th') and k in ('colspan', 'rowspan'):
                    continue
                del t[k]
    for b in soup.find_all('b'):
        b.name = 'strong'
    for i in soup.find_all('i'):
        i.name = 'em'
    BLOCK = {'div', 'p', 'blockquote', 'ul', 'ol', 'table', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre', 'figure'}
    for d in soup.find_all('div'):
        if d.parent is None:
            continue
        if any(c.name in BLOCK for c in d.find_all(True, recursive=False)):
            d.unwrap()
        else:
            d.name = 'p'
    for p in soup.find_all(['p', 'li', 'blockquote']):
        for br in p.find_all('br'):
            if br.next_sibling is None or (isinstance(br.next_sibling, NavigableString) and not br.next_sibling.strip()):
                br.decompose()
    for p in soup.find_all('p'):
        if not p.get_text(' ', strip=True) and not p.find('img'):
            p.decompose()
    for p in list(soup.find_all('p')):
        if p.find('img'):
            continue
        kids = list(p.children)
        if sum(1 for k in kids if getattr(k, 'name', None) == 'br') >= 2:
            parts = [[]]
            for k in kids:
                if getattr(k, 'name', None) == 'br':
                    parts.append([])
                else:
                    parts[-1].append(k)
            new = []
            for grp in parts:
                if not ''.join(str(x) for x in grp).strip():
                    continue
                np = soup.new_tag('p')
                for x in grp:
                    np.append(x.extract() if isinstance(x, Tag) else NavigableString(str(x)))
                new.append(np)
            for np in new:
                p.insert_before(np)
            p.decompose()
    body = ''.join(str(x) for x in soup.children)
    body = body.replace('&nbsp;', ' ')
    return re.sub(r'\n{3,}', '\n\n', body).strip()


# ---- what a re-import must not take away ----------------------------------

# Blocks that exist only in the site's copy of a post: a map, a timeline, a
# chart, anything the site added and Blogger never had. The sync rewrites a
# post file whole, so without this a Blogger edit would delete them.
SITE_ONLY_SELECTORS = ('div.map2d', 'div.map3d', 'div.tl-inline', '[data-site-only]')
ANCHOR_CHARS = 60


def _flat(node):
    return re.sub(r'\s+', ' ', node.get_text(' ')).strip()


def site_only_blocks(body_html):
    """Remember each site-only block, and the sentence it follows."""
    soup = BeautifulSoup(body_html, 'html.parser')
    out, seen = [], set()
    for sel in SITE_ONLY_SELECTORS:
        for el in soup.select(sel):
            if id(el) in seen:
                continue
            seen.add(id(el))
            anchor = ''
            prev = el.find_previous(string=True)
            while prev is not None and not str(prev).strip():
                prev = prev.find_previous(string=True)
            if prev is not None:
                anchor = re.sub(r'\s+', ' ', str(prev)).strip()[-ANCHOR_CHARS:]
            out.append((str(el), anchor))
    return out


def restore_site_only(body_html, blocks):
    """Put those blocks back where they were, matched by the text before them."""
    if not blocks:
        return body_html
    soup = BeautifulSoup(body_html, 'html.parser')
    for html, anchor in blocks:
        node = BeautifulSoup(html, 'html.parser')
        block = next(iter(node.children), None)
        if block is None:
            continue
        placed = False
        if anchor:
            hit = None
            for s in soup.find_all(string=True):
                if anchor in re.sub(r'\s+', ' ', str(s)):
                    hit = s
            if hit is not None:
                host = hit.find_parent(['p', 'figure', 'blockquote', 'li', 'div', 'h2', 'h3', 'h4']) or hit.parent
                host.insert_after(block)
                placed = True
        if not placed:
            soup.append(block)
    return str(soup)


def canonical(body_html):
    """The body as BeautifulSoup serialises it, for comparing two of them."""
    return str(BeautifulSoup(body_html, 'html.parser'))


def tidy_blocks(body_html):
    """The article pages expect an image to be its own figure and paragraphs to
    be flat; Blogger sometimes nests one inside the other. Structure only, not
    a word moves."""
    soup = BeautifulSoup(body_html, 'html.parser')
    for p in list(soup.find_all('p')):
        if p.find('p') is not None:
            p.unwrap()
    for p in list(soup.find_all('p')):
        if p.find('p') is not None or p.find('img') is None or p.get_text(' ', strip=True):
            continue
        fig = soup.new_tag('figure')
        for img in p.find_all('img'):
            classes = img.get('class') or []
            if 'post-img' not in classes:
                img['class'] = classes + ['post-img']
            fig.append(img.extract())
        p.replace_with(fig)
    # a <br> left between two blocks is spacing the page already provides
    for br in soup.find_all('br'):
        if br.parent is soup:
            br.decompose()
    return str(soup)


def plain(html):
    return re.sub(r'\s+', ' ', BeautifulSoup(html, 'html.parser').get_text(' ')).strip()


def save_image(url):
    """Download once, convert to WebP, return the site path (or None)."""
    h = hashlib.sha1(url.encode()).hexdigest()[:10]
    out = os.path.join(IMAGES, h + '.webp')
    site = '/deewan/images/' + h + '.webp'
    if os.path.exists(out):
        return site
    try:
        if url.startswith('data:'):
            b64 = url.split(',', 1)[1]
            b64 += '=' * (-len(b64) % 4)
            raw = base64.b64decode(b64)
        else:
            raw = get(url, timeout=25)
        im = Image.open(io.BytesIO(raw))
        im.load()
    except Exception as ex:  # noqa: BLE001 - any failure just skips that image
        report['image_failures'].append((url[:120], str(ex)[:60]))
        return None
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        bg = Image.new('RGBA', im.size, (255, 255, 255, 255))
        bg.alpha_composite(im)
        im = bg.convert('RGB')
    elif im.mode != 'RGB':
        im = im.convert('RGB')
    if im.width > 1500:
        im = im.resize((1500, round(im.height * 1500 / im.width)), Image.LANCZOS)
    im.save(out, 'WEBP', quality=84, method=4)
    report['images'] += 1
    return site


def ml_date(iso):
    dt = datetime.date.fromisoformat(iso[:10])
    return f'{dt.day} {ML_MONTHS[dt.month - 1]} {dt.year}'


def make_card(title, date_text, out_path):
    """Social card for one post, same design as the first import."""
    if not os.path.exists(FONT):
        return False
    try:
        W, H = 1200, 630
        f_title = ImageFont.truetype(FONT, 56)
        f_small = ImageFont.truetype(FONT, 26)
        f_site = ImageFont.truetype(FONT, 34)
        im = Image.new('RGB', (W, H), (253, 250, 242))
        d = ImageDraw.Draw(im)
        d.rectangle([36, 36, W - 36, H - 36], outline=(23, 57, 107), width=3)
        d.rectangle([52, 52, W - 52, H - 52], outline=(181, 143, 52), width=1)
        words, lines, cur = title.split(), [], ''
        for w in words:
            t = (cur + ' ' + w).strip()
            if d.textlength(t, font=f_title) > W - 220 and cur:
                lines.append(cur)
                cur = w
            else:
                cur = t
        if cur:
            lines.append(cur)
        lines = lines[:5]
        y = (H - len(lines) * 78) // 2 + 20
        for l in lines:
            d.text(((W - d.textlength(l, font=f_title)) / 2, y), l, font=f_title, fill=(32, 29, 25))
            y += 78
        d.text((90, H - 105), 'ദീവാൻ', font=f_site, fill=(23, 57, 107))
        d.text((90 + d.textlength('ദീവാൻ', font=f_site) + 14, H - 98), '· അജ്മൽ ഫൗസാൻ അൽഹികമി', font=f_small, fill=(86, 80, 63))
        d.text((W - 90 - d.textlength(date_text, font=f_small), H - 98), date_text, font=f_small, fill=(86, 80, 63))
        im.save(out_path, 'JPEG', quality=84, optimize=True)
        report['cards'] += 1
        return True
    except Exception:  # noqa: BLE001
        return False


def read_frontmatter(path):
    with open(path, encoding='utf-8') as fh:
        text = fh.read()
    parts = text.split('---\n', 2)
    if len(parts) < 3:
        return {}, text
    fm = {}
    for line in parts[1].splitlines():
        m = re.match(r'^([A-Za-z]+):\s*(.*)$', line)
        if not m:
            continue
        k, v = m.group(1), m.group(2).strip()
        try:
            fm[k] = json.loads(v) if v.startswith(('"', '[')) else v
        except Exception:  # noqa: BLE001
            fm[k] = v
    return fm, parts[2]


def parse_dt(value):
    if not value:
        return None
    v = value.strip().replace('Z', '+00:00')
    try:
        dt = datetime.datetime.fromisoformat(v)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime.timezone.utc)
    return dt.astimezone(datetime.timezone.utc)


def sitemap_entries():
    xml = get(BASE + '/sitemap.xml').decode('utf-8', 'replace')
    out = {}
    for m in re.finditer(r'<url><loc>([^<]+)</loc>(?:<lastmod>([^<]+)</lastmod>)?</url>', xml):
        url, lastmod = m.group(1), m.group(2) or ''
        path = url.replace(BASE, '').strip('/')
        if not path or '.html' not in path:
            continue
        out[path[:-5] if path.endswith('.html') else path] = lastmod
    return out


def post_entry(slug):
    path = '/' + slug + '.html'
    data = json.loads(get(f'{BASE}/feeds/posts/default?alt=json&path={path}').decode('utf-8'))
    entries = data['feed'].get('entry', [])
    return entries[0] if entries else None


def import_post(slug, entry):
    html = entry['content']['$t']
    imgmap, cover = {}, ''
    for img in BeautifulSoup(html, 'html.parser').find_all('img'):
        src = img.get('src') or ''
        if not src:
            continue
        key = norm_img(src)
        site = save_image(key)
        if site:
            imgmap[key] = site
            if not cover:
                cover = site
    body = clean(html, imgmap)
    # blocks the site added (a map, a timeline) are not on Blogger, so they are
    # carried across instead of being replaced by what the blog returns
    here = os.path.join(POSTS, slug.replace('/', '-') + '.md')
    old_body = None
    if os.path.exists(here):
        _, old_body = read_frontmatter(here)
        body = restore_site_only(body, site_only_blocks(old_body))
    body = tidy_blocks(body)
    # A re-import that finds nothing new must leave the file alone: a sync that
    # restyles a page he has not touched is a change he cannot account for. So
    # the body is compared with what is on disk, and the style pass only runs
    # when something actually came in.
    if old_body is not None and tidy_blocks(old_body) == body:
        body = old_body
    else:
        # his rule: no em dash and no en dash, a gloss reads as a comma, a
        # numeral range keeps a plain hyphen. The same function the one-off pass
        # used, so a re-import cannot undo it. A plain hyphen is left alone.
        body = apply_to_html(body)
    text = plain(html)
    cut = text[:240]
    sp = cut.rfind(' ')
    excerpt = (cut[:sp] if sp > 150 else cut).strip().rstrip(',.;:·—-') + '…'
    title = entry['title']['$t'].strip()
    labels = [c['term'] for c in entry.get('category', [])]
    # keep the site's own taxonomy: a re-synced post must not lose its section
    try:
        tx = json.load(open(os.path.join(os.path.dirname(POSTS), 'data', 'taxonomy.json'), encoding='utf-8'))
        sec = {x['id']: x['name'] for x in tx['sections']}
        if slug in tx['posts']:
            sid, tlabs = tx['posts'][slug]
            merged = [sec[sid]] + [l for l in tlabs if l != sec[sid]]
            seen = []
            for l in merged:
                if l not in seen:
                    seen.append(l)
            labels = seen
    except Exception:
        pass
    comments = int(entry.get('thr$total', {}).get('$t', 0) or 0)
    fm = {
        'title': title,
        'date': entry['published']['$t'],
        'updated': entry['updated']['$t'],
        'labels': labels,
        'slug': slug,
        'bloggerUrl': f'{BASE}/{slug}.html',
        'cover': cover,
        'excerpt': excerpt,
        'wordCount': len(text.split()),
        'commentCount': comments,
    }
    lines = ['---']
    for k in ('title', 'date', 'updated'):
        lines.append(f'{k}: {json.dumps(fm[k], ensure_ascii=False)}')
    lines.append('labels: [' + ', '.join(json.dumps(l, ensure_ascii=False) for l in labels) + ']')
    for k in ('slug', 'bloggerUrl', 'cover', 'excerpt'):
        lines.append(f'{k}: {json.dumps(fm[k], ensure_ascii=False)}')
    for k in ('wordCount', 'commentCount'):
        lines.append(f'{k}: {fm[k]}')
    # carry over fields the sync does not own (narration, scheduling)
    path = os.path.join(POSTS, slug.replace('/', '-') + '.md')
    old = path if os.path.exists(path) else None
    if old:
        prev = open(old, encoding='utf-8').read()
        for key in ('audio', 'audioDuration', 'draft', 'publishAt'):
            m = re.search(r'^%s:.*$' % key, prev, re.M)
            if m:
                lines.insert(len(lines) - 1, m.group(0))
    lines.append('---')
    content = '\n'.join(lines) + '\n' + body + '\n'
    return path, content, fm


def refresh_comments(slugs_with_comments):
    store = {}
    if os.path.exists(COMMENTS):
        with open(COMMENTS, encoding='utf-8') as fh:
            store = json.load(fh)
    changed = False
    for slug, post_id in slugs_with_comments:
        try:
            data = json.loads(get(f'{BASE}/feeds/{post_id}/comments/default?alt=json&max-results=100').decode('utf-8'))
        except Exception:  # noqa: BLE001
            continue
        items = []
        for e in data['feed'].get('entry', []):
            items.append({
                'author': e['author'][0]['name']['$t'],
                'date': e['published']['$t'],
                'body': e['content']['$t'],
                'url': next((l['href'] for l in e['link'] if l['rel'] == 'alternate'), ''),
            })
        if items and store.get(slug) != items:
            store[slug] = items
            changed = True
    if changed:
        report['comments'] = sum(len(v) for v in store.values())
        with open(COMMENTS, 'w', encoding='utf-8') as fh:
            json.dump(store, fh, ensure_ascii=False, indent=1)
    return changed


def main():
    os.makedirs(IMAGES, exist_ok=True)
    os.makedirs(OG, exist_ok=True)
    os.makedirs(POSTS, exist_ok=True)
    entries = sitemap_entries()
    print(f'sitemap: {len(entries)} posts')
    with_comments = []
    wrote = False

    for slug, lastmod in sorted(entries.items()):
        path = os.path.join(POSTS, slug.replace('/', '-') + '.md')
        fm, _ = read_frontmatter(path) if os.path.exists(path) else ({}, '')
        if os.path.exists(path):
            known = parse_dt(str(fm.get('updated', '')))
            seen = parse_dt(lastmod)
            if known and (seen is None or seen <= known):
                report['unchanged'] += 1
                continue
        try:
            entry = post_entry(slug)
        except Exception as ex:  # noqa: BLE001
            print(f'  ! {slug}: feed fetch failed ({str(ex)[:60]})')
            continue
        if not entry:
            print(f'  ! {slug}: no feed entry')
            continue
        out_path, content, meta = import_post(slug, entry)
        old = open(out_path, encoding='utf-8').read() if os.path.exists(out_path) else None
        if old == content:
            report['unchanged'] += 1
        else:
            with open(out_path, 'w', encoding='utf-8') as fh:
                fh.write(content)
            wrote = True
            (report['updated'] if old is not None else report['new']).append(slug)
        card = os.path.join(OG, slug.replace('/', '-') + '.jpg')
        if not os.path.exists(card):
            make_card(meta['title'] or f"{NO_TITLE} · {ml_date(meta['date'])}", ml_date(meta['date']), card)
        if meta['commentCount']:
            with_comments.append((slug, entry['id']['$t'].split('post-')[-1]))

    if refresh_comments(with_comments):
        wrote = True

    print(json.dumps({
        'new': report['new'],
        'updated': report['updated'],
        'unchanged': report['unchanged'],
        'images_downloaded': report['images'],
        'image_failures': report['image_failures'],
        'cards_drawn': report['cards'],
        'comments_total': report['comments'],
        'wrote_anything': wrote,
    }, ensure_ascii=False, indent=1))
    return 0


if __name__ == '__main__':
    sys.exit(main())
