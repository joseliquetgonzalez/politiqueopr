#!/usr/bin/env bash
# Refresh data from SUTRA and rebuild the site locally (same steps as the nightly GitHub Action).
#   ./update.sh            new measures + re-download anything active in the last 30 days or not yet final
#   ./update.sh --full     re-download everything
#   ./update.sh --deploy   also deploy web/out to Cloudflare Pages (needs `npx wrangler login` once)
set -euo pipefail
cd "$(dirname "$0")"
python3 scraper/sutra.py list
if [[ " $* " == *" --full "* ]]; then rm -rf data/raw; python3 scraper/sutra.py fetch
else python3 scraper/sutra.py fetch --refresh-days 30; fi
python3 scraper/sutra.py parse
python3 scraper/build.py          # pass 1: legislator roster for vote matching
python3 scraper/votes.py          # individual votes from roll-call PDFs (new sheets only)
python3 scraper/build.py
python3 scraper/sanity.py
(cd web && npm run build)
if [[ " $* " == *" --deploy "* ]]; then
  (cd web && npx wrangler pages deploy out --project-name politiqueo --branch main)
fi
