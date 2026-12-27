#!/usr/bin/env python3
"""Import the old Blogspot comments into the shared comment store.
Needs CUSDIS_APP_ID and CUSDIS_TOKEN in the environment. Dry run by default; --send to post."""
import json, os, sys, urllib.request

APP = os.environ.get('CUSDIS_APP_ID', '')
TOKEN = os.environ.get('CUSDIS_TOKEN', '')
SEND = '--send' in sys.argv
data = json.load(open('src/data/comments.json', encoding='utf-8'))
rows = [(slug, c) for slug, cs in data.items() for c in cs]
print('comments to import:', len(rows))
if not (APP and TOKEN):
    print('missing CUSDIS_APP_ID / CUSDIS_TOKEN; nothing sent'); sys.exit(0)
for slug, c in rows:
    body = json.dumps({'pageId': slug, 'nickname': c.get('author') or 'വായനക്കാരൻ',
                       'content': c.get('body', ''), 'email': ''}).encode()
    if not SEND:
        continue
    req = urllib.request.Request('https://cusdis.com/api/open/comments', data=body,
                                 headers={'Content-Type': 'application/json', 'X-Cusdis-App-Id': APP,
                                          'Authorization': 'Bearer ' + TOKEN})
    try:
        urllib.request.urlopen(req).read()
    except Exception as e:
        print('failed', slug, e)
print('done (send=%s)' % SEND)
