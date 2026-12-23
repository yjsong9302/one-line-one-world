/*
 * ONE LINE, ONE WORLD — configuration
 * ------------------------------------
 * Default mode works with ZERO setup and ZERO cost:
 *   - curated starter notes + this browser's localStorage.
 *
 * To turn on the live global wall (still 0원 with Supabase Free Tier):
 *   1. Create a free project at https://supabase.com (no credit card)
 *   2. Run supabase/schema.sql in the project's SQL Editor
 *   3. Paste your Project URL and "anon public" API key below
 *   4. Commit & push — everyone now shares one wall.
 *
 * Both values are safe to publish: the anon key is designed for browsers
 * and the schema's RLS policies only allow anonymous INSERT + public view reads.
 */
window.OLOW_CONFIG = {
  SUPABASE_URL: 'https://bsmqvxjxfmvpoxdedklk.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_m0Aj-Vn4-7q9tvTHyT4FRQ_6HfGNzNB', // publishable key (safe for browsers)
  SITE_URL: 'https://yjsong9302.github.io/one-line-one-world/',

  // AdSense (optional, off until approved). Leave both empty to hide the ad slot.
  ADSENSE_CLIENT: '',      // e.g. 'ca-pub-1234567890123456'
  ADSENSE_SLOT: ''         // e.g. '1234567890'
};
