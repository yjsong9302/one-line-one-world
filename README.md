# ONE LINE, ONE WORLD

**One question a day, answered by the world.**

A sunlit, film-photography online canvas: a golden-hour sky photograph fills the top fold, one quiet question of the day rises over the horizon, and people around the world answer in one line — or leave a free note — as film-paper post-it notes below. No sign-up. No tracking. 0원 to run.

Live: https://yjsong9302.github.io/one-line-one-world/

---

## What’s inside (v3)

| Area | What it does |
|---|---|
| **Sky hero** | Full-bleed `assets/sky-backdrop.jpg` (optimized `.webp` twin included) melting into warm sunlit paper `#FAF7F0`. Translucent top bar (`ONE LINE, ONE WORLD` · `Archive` · `EN / KO / JA / ES`), date stepper (`‹ 2026 · 12 · 23 ›`), the day’s question in Cormorant Garamond / OLOW Serif KR, `Leave a note` + `or write freely`, and an honest stats strip `TODAY — · TOTAL — · NOTES TODAY 0`. |
| **365 daily questions** | `assets/questions.js` holds **exactly 365** original, non-repeating questions in natural English and Korean, balanced across everyday slices, memory, small joys, love, dreams, relationships, seasons, quiet comfort, light humour and wonder. Mapped deterministically by UTC day-of-year, so everyone sees the same question on the same day. |
| **Real-people-only canvas** | Only notes written by real visitors are rendered. The bundled starter notes (`assets/seed.js`) are kept untouched in the repo but are **never displayed**. Notes saved by earlier versions in `localStorage` (`olow.v1.*`) are migrated gracefully (missing `date_key` → creation date UTC; legacy ink tones → film-paper tones). Empty days show a serene poetic empty state with a `Be the first…` button. |
| **Post-it notes** | CSS-column masonry (1 / 2 / 3 columns), tiny deterministic rotation, translucent washi tape, soft paper shadow, 6 film-paper tones, 4 handwriting styles. Gentle alternating stagger on phones with zero overlap. Every note has Heart · Translate · Save PNG keepsake · Share · Report. Filters: `All · Today’s Question · Free Notes`. |
| **Inline translation (0원)** | Tapping the globe on a note translates the line **right inside the post-it** into the current UI language (`en / ko / ja / es`) via the free public MyMemory API (`assets/translate.js`, no API key, no billing). Shows a quiet shimmer while loading, then `Translated · Show original · via MyMemory`. Translations are cached in memory + `sessionStorage` (`olow.v1.tr.<noteId>:<lang>`) so toggling is instant and costs zero extra requests. If the API is unreachable, times out (5 s) or its free quota is used up, it falls back to opening Google Translate in a new tab. |
| **Composer** | Mobile bottom sheet / desktop modal with live preview card. Mode tabs `Answer today’s question` / `Free note`. 6 paper tones: Sunlit Linen, Afternoon Butter, Pale Sky, Golden Peach, Meadow Sage, Dusk Rose. 4 hands: Classic Literary, Soft Minimal, Warm Handwritten (Caveat + Nanum Pen Script), Typewriter Film (IBM Plex Mono). Optional name, country, auto-detected language. Validation: 2–180 chars, link/email/phone/spam/profanity filters, 30s cooldown, gentle crisis note. |
| **Archive drawer** | Every date from 1 January (UTC, current year) to today: its weekday, date, question snippet and the real number of notes that day. Days with notes are highlighted; future dates are disabled so questions are never spoiled. Deep links: `?d=YYYY-MM-DD` and `#n=<note-id>`. |
| **Keepsake cards** | `assets/card.js` renders Story 9:16 (1080×1920) and Square 1:1 (1080×1080) PNGs with the note’s paper tone, chosen handwriting, date, optional question subtitle, sky photograph, delicate sunlit horizon accent, subtle film grain and `yjsong9302.github.io/one-line-one-world` footer. Rendering is 100% client-side. |
| **Visitor counter** | `assets/store.js` uses a privacy-safe anonymous daily visit: a random local token is SHA-256 hashed (with day + pepper) and sent once per day as `x-olow-token` to the `record_visit(p_day)` RPC; `get_site_stats(p_day)` returns real `{ today_visitors, total_visitors, today_notes }`. No cookies, no IPs, no PII. In local-only mode `TODAY` and `TOTAL` stay an honest `—` (never fake). |
| **Inner pages** | `about.html`, `privacy.html`, `terms.html` share the same sunlit sky + paper aesthetic and describe the real-people-only canvas and honest visitor counting. |
| **Zero external requests on load** | All fonts (Cormorant Garamond, OLOW Serif KR, Inter, Caveat, Nanum Pen KR, IBM Plex Mono) are self-hosted subsets in `assets/fonts/`. No CDN, no framework, no build step. The only runtime external call is the free MyMemory translation request — and only when a visitor taps Translate on a note. |

---

## Two modes (both 0원)

### A. Local mode — default, zero setup
Notes are stored in this browser’s `localStorage` (`olow.v1.mine`). Hearts, reports and cooldown live in `olow.v1.*` too. `TODAY` / `TOTAL` visitors show `—` with a footnote explaining that global visitor counts switch on with Supabase.

### B. Live global canvas — Supabase Free Tier (no credit card)
1. Create a free project at https://supabase.com
2. Open **SQL Editor → New query**, paste all of `supabase/schema.sql`, and Run. It is additive and idempotent — safe to re-run on the v1/v2 schema.
3. Copy your **Project URL** and **anon public** key into `assets/config.js`:
   ```js
   window.OLOW_CONFIG = {
     SUPABASE_URL: 'https://YOURPROJECT.supabase.co',
     SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIs...',
     SITE_URL: 'https://yjsong9302.github.io/one-line-one-world/',
     ADSENSE_CLIENT: '',
     ADSENSE_SLOT: ''
   };
   ```
4. Commit and push — everyone now shares one canvas, with real visitor counts.

Both values are safe to publish; Row Level Security + column-level grants allow anonymous INSERT only, and reads happen only through the `notes_public` view (which excludes `visitor_id` and starter notes).

### Schema additions in v3
* `notes.date_key date` (UTC day, backfilled from `created_at`)
* `notes.note_kind text` — `'question' | 'free'` (default `'question'`)
* `notes.font_style text` — `'serif' | 'sans' | 'hand' | 'mono'` (default `'serif'`)
* `notes.paper_color text` — `'cream' | 'butter' | 'sky' | 'peach' | 'sage' | 'rose'` (default `'cream'`)
* `site_visits (day_key, token_hash, created_at)` with `unique (day_key, token_hash)` — anonymous hashed visits only
* `record_visit(p_day text)` — reads the hashed token from header `x-olow-token`, stores one row per token per day
* `get_site_stats(p_day text)` → `today_visitors`, `total_visitors`, `today_notes`
* `notes_public` view re-created with the 4 new columns appended

---

## File map

```
index.html                 sky hero + canvas + composer + archive + card/report sheets
about.html · privacy.html · terms.html
assets/
  style.css                design tokens, fonts, hero, post-its, sheets, drawer, prose
  app.js                   controller: date nav, stats, canvas, composer, archive, share/report
  questions.js             365 daily questions (en + ko) + deterministic date mapping
  store.js                 dual-mode storage, migration, validation, stats/RPC
  card.js                  Story / Square film keepsake renderer
  translate.js             zero-cost inline translation (MyMemory + 5 s timeout + cache)
  i18n.js                  UI strings in en / ko / ja / es
  config.js                Supabase / AdSense placeholders (empty by default)
  seed.js                  legacy starter notes — preserved, never rendered
  sky-backdrop.jpg/.webp   optimized sky photograph
  og-image.png             1200×630 Open Graph image
  favicon.svg
  fonts/                   self-hosted woff2 subsets (+ README.txt licences)
supabase/schema.sql        additive v3 schema
robots.txt · sitemap.xml · ads.txt · .nojekyll
```

## Notes on honesty & privacy
* No fake posts, no fake counts. Empty days are empty.
* The `.ad-slot` placeholder is hidden and no ad script loads unless both `ADSENSE_CLIENT` and `ADSENSE_SLOT` are set.
* Questions are English + Korean; Japanese and Spanish interfaces fall back to the English question text gracefully. Tapping Translate on a note translates it inline with the free MyMemory API (nothing is sent until tapped); if MyMemory is unavailable, Google Translate opens in a new tab instead.
* “If today feels too heavy” — the composer shows a gentle note pointing to https://findahelpline.com when crisis words appear.

MIT for the code; fonts under SIL OFL 1.1 (see `assets/fonts/README.txt`); the sky photograph is a bespoke image created for this project.
