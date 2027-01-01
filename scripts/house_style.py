#!/usr/bin/env python3
"""The site's own typography, in one place.

He asked for the em dash out of Deewan: a gloss or a list separator reads as a
comma, a numeric range reads as a plain hyphen, and no dash of that kind is
left anywhere on a page. The rule lives here so the one-off pass that applied
it and the daily Blogger sync cannot drift apart: the sync runs the same
function on the way in, so a re-import can never put back what the site has
already removed.

    from house_style import apply_to_html
    body = apply_to_html(body)

Only text is touched. Attributes, class names, inline styles and URLs are left
exactly as they are.
"""
import re

from bs4 import BeautifulSoup, NavigableString

# A numeral in either script: 1399 and ൧൩൯൯ both count.
NUM = r'[0-9\u0d66-\u0d6f]+'

# A range keeps a hyphen and loses the space around it: 1399 - 1409 -> 1399-1409
RANGE = re.compile(rf'({NUM})\s*[\u2013\u2014-]\s*({NUM})')
# Anything else between two words was a gloss or a separator: a comma instead.
GLOSS = re.compile(r'\s+[\u2013\u2014]\s+')
HYPHEN_GLOSS = re.compile(r'\s+-\s+')
# Whatever is left of an em or en dash.
LEFTOVER = str.maketrans({'\u2014': ', ', '\u2013': '-'})


def style_text(text):
    text = RANGE.sub(r'\1-\2', text)
    text = GLOSS.sub(', ', text)
    text = HYPHEN_GLOSS.sub(', ', text)
    return text.translate(LEFTOVER)


def apply_to_html(html):
    soup = BeautifulSoup(html, 'html.parser')
    for node in soup.find_all(string=True):
        if not isinstance(node, NavigableString):
            continue
        if node.parent is not None and node.parent.name in ('script', 'style'):
            continue
        new = style_text(str(node))
        if new != str(node):
            node.replace_with(NavigableString(new))
    return str(soup)
