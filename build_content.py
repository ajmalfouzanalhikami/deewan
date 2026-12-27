import json, glob, os, re, hashlib
from bs4 import BeautifulSoup, NavigableString, Tag
from PIL import Image
import urllib.request

RAW='raw'; OUT='content/posts'; IMG='public/images'
os.makedirs(OUT, exist_ok=True); os.makedirs(IMG, exist_ok=True); os.makedirs('raw/imgcache', exist_ok=True)
BASE='https://deewanbyfouzan.blogspot.com'

def norm_img(u):
    u=u.strip()
    if u.startswith('data:'): return u
    if u.startswith('//'): u='https:'+u
    u=re.sub(r'/s\d+/', '/s1600/', u)
    u=re.sub(r'=s\d+(-c)?$', '=s1600', u)
    if 'blogger.googleusercontent.com' in u or 'bp.blogspot.com' in u:
        if not re.search(r'=[swh]\d+', u) and '/s1600/' not in u:
            u=u+'=w1600'
    return u

def clean(html, imgmap):
    soup=BeautifulSoup(html,'html.parser')
    for t in soup.find_all(['script','style','noscript']): t.decompose()
    for t in soup.find_all('message-content'): t.unwrap()
    for a in soup.find_all('a'):
        href=a.get('href','')
        if a.find('img') and ('blogger.googleusercontent' in href or 'bp.blogspot.com' in href or 'photos.google' in href):
            a.unwrap()
    for img in soup.find_all('img'):
        src=img.get('src') or img.get('data-src') or ''
        n=norm_img(src)
        local=imgmap.get(n) or imgmap.get(src)
        if local:
            img['src']=local
            img['loading']='lazy'; img['decoding']='async'
            img['alt']=img.get('alt','') or ''
            for k in list(img.attrs):
                if k not in ('src','alt','loading','decoding'): del img[k]
        else:
            img.decompose()
    for t in soup.find_all(True):
        if t.name=='a':
            h=t.get('href','')
            for k in list(t.attrs):
                if k!='href': del t[k]
            t['rel']='noopener'
            if h.startswith(BASE):
                t['href']='/deewan'+h.replace(BASE,'')
            elif h.startswith('/'):
                t['href']='/deewan'+h
        elif t.name=='img': pass
        else:
            for k in list(t.attrs):
                if t.name in ('td','th') and k in ('colspan','rowspan'): continue
                del t[k]
    for b in soup.find_all('b'): b.name='strong'
    for i in soup.find_all('i'): i.name='em'
    BLOCK={'div','p','blockquote','ul','ol','table','h1','h2','h3','h4','h5','h6','pre','figure'}
    for d in soup.find_all('div'):
        if d.parent is None: continue
        if any(c.name in BLOCK for c in d.find_all(True, recursive=False)):
            d.unwrap()
        else:
            d.name='p'
    for p in soup.find_all(['p','li','blockquote']):
        for br in p.find_all('br'):
            if br.next_sibling is None or (isinstance(br.next_sibling,NavigableString) and not br.next_sibling.strip()):
                br.decompose()
    for p in soup.find_all('p'):
        txt=p.get_text(' ',strip=True)
        if not txt and not p.find('img'): p.decompose()
    for p in list(soup.find_all('p')):
        if p.find('img'): continue
        kids=list(p.children)
        if sum(1 for k in kids if getattr(k,'name',None)=='br')>=2:
            parts=[[]]
            for k in kids:
                if getattr(k,'name',None)=='br': parts.append([])
                else: parts[-1].append(k)
            new=[]
            for grp in parts:
                if not ''.join(str(x) for x in grp).strip(): continue
                np=soup.new_tag('p')
                for x in grp:
                    np.append(x.extract() if isinstance(x,Tag) else NavigableString(str(x)))
                new.append(np)
            for np in new: p.insert_before(np)
            p.decompose()
    body=''.join(str(x) for x in soup.children)
    body=body.replace('&nbsp;',' ')
    body=re.sub(r'\n{3,}','\n\n',body).strip()
    return body

def plain(html):
    return re.sub(r'\s+',' ',BeautifulSoup(html,'html.parser').get_text(' ')).strip()

posts=[]; imgurls={}
for f in sorted(glob.glob(f'{RAW}/postfeeds/*.json')):
    d=json.load(open(f)); e=d['feed']['entry'][0]
    url=[l['href'] for l in e['link'] if l['rel']=='alternate'][0]
    path=url.replace(BASE,'').strip('/')
    slug=path[:-5] if path.endswith('.html') else path
    html=e['content']['$t']
    for img in BeautifulSoup(html,'html.parser').find_all('img'):
        s=img.get('src') or ''
        if s: imgurls.setdefault(norm_img(s), []).append(slug)
    posts.append(dict(id=e['id']['$t'].split('post-')[-1], title=e['title']['$t'].strip(),
        published=e['published']['$t'], updated=e['updated']['$t'],
        labels=[c['term'] for c in e.get('category',[])],
        url=url, slug=slug, html=html, comments=int(e.get('thr$total',{}).get('$t',0) or 0)))
print('posts', len(posts), 'unique images', len(imgurls))

imgmap={}; failures=[]
for u,slugs in sorted(imgurls.items()):
    h=hashlib.sha1(u.encode()).hexdigest()[:10]
    cache=f'{RAW}/imgcache/{h}'
    if u.startswith('data:'):
        import base64
        try:
            b64=u.split(',',1)[1]
            b64+='='*(-len(b64)%4)
            open(cache,'wb').write(base64.b64decode(b64))
        except Exception as ex:
            failures.append((u[:60],'b64:'+str(ex)[:50])); continue
    elif not os.path.exists(cache):
        try:
            req=urllib.request.Request(u, headers={'User-Agent':'Mozilla/5.0'})
            open(cache,'wb').write(urllib.request.urlopen(req, timeout=20).read())
        except Exception as ex:
            failures.append((u,str(ex)[:80])); continue
    try:
        im=Image.open(cache); im.load()
    except Exception as ex:
        failures.append((u,'open:'+str(ex)[:60])); continue
    if im.mode in ('RGBA','LA','P'):
        im=im.convert('RGBA'); bg=Image.new('RGBA', im.size,(255,255,255,255)); bg.alpha_composite(im); im=bg.convert('RGB')
    elif im.mode!='RGB': im=im.convert('RGB')
    if im.width>1500: im=im.resize((1500, round(im.height*1500/im.width)), Image.LANCZOS)
    im.save(f'{IMG}/{h}.webp','WEBP',quality=84,method=4)
    imgmap[u]=f'/deewan/images/{h}.webp'
print('images saved', len(imgmap), 'failures', len(failures))
json.dump(failures, open('raw/image_failures.json','w'), indent=1)
json.dump(imgmap, open('raw/imgmap.json','w'), indent=1)

def q(s): return json.dumps(s, ensure_ascii=False)
index=[]
for p in posts:
    body=clean(p['html'], imgmap)
    txt=plain(p['html'])
    imgs=[]
    for i in BeautifulSoup(p['html'],'html.parser').find_all('img'):
        u=norm_img(i.get('src',''))
        if u in imgmap: imgs.append(imgmap[u])
    cover=imgs[0] if imgs else ''
    words=len(txt.split())
    fm=['---', f"title: {q(p['title'])}", f"date: {q(p['published'])}", f"updated: {q(p['updated'])}",
        "labels: ["+', '.join(q(l) for l in p['labels'])+"]",
        f"slug: {q(p['slug'])}", f"bloggerUrl: {q(p['url'])}", f"cover: {q(cover)}",
        f"excerpt: {q(txt[:220])}", f"wordCount: {words}", f"commentCount: {p['comments']}", "---", ""]
    open(OUT+'/'+p['slug'].replace('/','-')+'.md','w').write('\n'.join(fm)+body+'\n')
    index.append(dict(title=p['title'], slug=p['slug'], date=p['published'], labels=p['labels'],
        cover=cover, excerpt=txt[:220], words=words, comments=p['comments'], images=len(imgs), id=p['id']))
json.dump(index, open('raw/index.json','w'), ensure_ascii=False, indent=1)
print('written', len(index), 'with cover', sum(1 for x in index if x['cover']), 'words', sum(x['words'] for x in index))
print('labels', sorted({l for x in index for l in x['labels']}))
