#!/usr/bin/env python3
"""The site's own typography, in one place.

He asked for the em dash out of Deewan, and the en dash with it: a gloss or a
list separator reads as a comma, a numeric range reads as a plain hyphen, and no
dash of that kind is left anywhere on a page. A plain hyphen is his own
punctuation and is not touched - "(ഇബ്നു റജബ് - ഫത്ഹുൽ ബാരി 3/168)" stays as he
wrote it, and only a numeral range is tidied.

The rule lives here so the one-off pass that applied it and the daily Blogger
sync cannot drift apart: the sync runs the same function on the way in, so a
re-import can never put back what the site has already removed.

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
# Anything between two words that was an em or en dash was a gloss or a
# separator: a comma instead. A plain hyphen is his punctuation, so it is left
# alone here - only RANGE above touches it, and only between two numerals.
GLOSS = re.compile(r'\s+[\u2013\u2014]\s+')
# Whatever is left of an em or en dash.
LEFTOVER = str.maketrans({'\u2014': ', ', '\u2013': '-'})


def style_text(text):
    text = RANGE.sub(r'\1-\2', text)
    text = GLOSS.sub(', ', text)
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
