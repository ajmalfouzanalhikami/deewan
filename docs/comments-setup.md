# Comments: one thread on both surfaces

What this is: one comment store, rendered on the new site and inside the Blogspot theme, so a comment
written on either surface appears on both. Readers need no account: a name is optional, an email is
optional and never shown.

## What is needed, and who has to do it

1. **A comment service account (free).** The service is Cusdis. Signing up sends a confirmation link to
   the email address used, so it must be an address he controls, or one he agrees to. From the dashboard
   he creates one website ("Deewan") and copies its app id.
   - Why it cannot be done for him: the confirmation link goes to that mailbox, and the account will hold
     his readers' words. It should be his, in his name, with a password only he has.
2. **One paste into the Blogspot theme.** Blogger -> Theme -> Customise -> Edit HTML -> paste
   `docs/blogger-comment-box.html` before `</body>`, with the app id filled in.
   - Why it cannot be done for him: it is his Google account, and Blogger requires a signed-in session
     with his password and his second factor.
3. **Nothing else.** No fee at this scale, no server, no domain.

## What happens if he declines either

- Declines the account: no account-free comment box exists on either surface; the site keeps showing the
  114 old Blogspot comments and the Blogspot form stays the only place to write. That is the compromise
  he already rejected.
- Declines the theme paste: the site gets the box, Blogspot does not, and a comment written on Blogspot
  never reaches the site. Also the compromise he rejected.

## What is already built here

- `src/components/Comments.astro` renders the thread on every article, keyed by the article's own slug
  (`2025/06/blog-post`), lazy-loaded when the reader approaches it. It stays inert until
  `PUBLIC_CUSDIS_APP_ID` is set at build time.
- `docs/blogger-comment-box.html` is the Blogspot half, keyed to the same slug derived from the URL.
- `scripts/comments_import.py` pushes the 114 existing comments from `src/data/comments.json` into the
  service once an app id and admin token exist.
