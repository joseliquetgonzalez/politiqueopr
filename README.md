# Politiqueo

Tracker of every legislative measure filed in Puerto Rico's Legislative Assembly (Cámara + Senado),
built entirely from the official record in [SUTRA](https://sutra.oslpr.org) (Oficina de Servicios Legislativos).

## Layout

- `scraper/sutra.py` — crawls SUTRA: lists all measures of the current cuatrienio, downloads each
  measure page (cached in `data/raw/`), parses title, authors/co-authors, committees, every event,
  roll-call totals and document links → `data/measures.json`.
- `scraper/build.py` — derives status, topic, action type, stated purpose, laws referenced,
  per-legislator stats and the co-authorship network → `web/data/*.json` and `web/public/data/index.json`.
- `scraper/votes.py` — individual roll-call votes: downloads each vote sheet PDF (cached in `data/votes_pdf/`),
  reads its text layer or OCRs it with tesseract, matches names to the chamber roster, and **accepts a sheet only if
  the individual votes add up exactly to SUTRA's official totals**. `build_votes.py` merges them into the datasets.
- `scraper/sanity.py` — pre-deploy checks (counts vs. the live site); a failing check blocks the deploy.
- `web/` — Next.js site, exported as static files (`web/out/`) and served by Cloudflare Pages.
- `.github/workflows/nightly.yml` — runs everything nightly at 3 AM (PR time) and deploys only if all steps pass.

## Run

```bash
pip install -r scraper/requirements.txt   # plus: brew install tesseract
(cd web && npm ci)
./update.sh                 # refresh data + build site (first run: ~20 min pages + ~40 min vote sheets)
cd web && npx wrangler pages dev out      # preview exactly as Cloudflare serves it
```

`cd web && npx next dev` for development.

## Deployment (Cloudflare Pages + GitHub Actions)

One-time setup:
1. Cloudflare: `cd web && npx wrangler login && npx wrangler pages project create politiqueo --production-branch main`
2. Cloudflare dashboard → My Profile → API Tokens → create a token with **Account › Cloudflare Pages › Edit**.
3. GitHub repo → Settings → Secrets and variables → Actions:
   - secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
   - variable `SITE_URL` = the live URL (e.g. `https://politiqueo.pages.dev`), used by the sanity checks
4. Push to `main`. The workflow runs on every push to code and nightly; trigger it manually from the Actions tab.

If a nightly run fails (SUTRA down, a parsing change, suspicious counts), nothing is deployed: the live site keeps
the last good version and GitHub emails the failure. Methodology is documented in the site at `/metodologia`.

## License

Code: [GNU AGPL v3.0 or later](LICENSE). If you run a modified version as a public service, you must publish your
source under the same license. The legislative data comes from public records published by SUTRA (OSL).
