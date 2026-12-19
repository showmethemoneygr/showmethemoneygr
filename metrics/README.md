# Private reporting for Show Me The Money

## Live site on GitHub Pages

The public site has no analytics vendor tag. Pages serves an inert bootstrap until the first-party collector runs. It cannot receive event POSTs by itself.

1. [Deploy the reporting service](https://deploy.workers.cloudflare.com/?url=https://github.com/showmethemoneygr/showmethemoneygr/tree/main/metrics) in the Cloudflare account that manages the proxied `showmethemoney.gr` domain. This creates a copy of the metrics folder. Alternatively, run `npx wrangler login` and `npx wrangler deploy --config metrics/wrangler.jsonc` from the repository root. The configuration routes only `/insights/*` to the Worker. It creates one SQLite Durable Object. Leave request logs off and bypass caching on that route. Keep GitHub Pages as the origin. No analytics token is needed.
2. Try `https://showmethemoney.gr/?utm_source=instagram&utm_medium=reel&utm_campaign=athens` in a fresh tab. Before opting in, there should be no POST to `/insights/events`. After acceptance, visit pricing and check for a 204 response. Declining or withdrawing should stop collection. Remove the route to switch it off.
3. Open [Private reports](https://showmethemoney.gr/metrics/panel.html) and choose your private reporting file. Decryption happens in the browser. The latest report may be cached for 15 minutes. Sign out to clear the opened report. Save a private backup of your key. Only the public recipient key belongs in the repository. Never share your reporting key with members.
4. [GitHub Actions](https://github.com/showmethemoneygr/showmethemoneygr/actions/workflows/analytics.yml) fetches the encrypted summary daily at 04:17 UTC. You can also use **Run workflow**. A missing collector skips the upload. Download and unzip a report artifact, then choose its JSON as the optional saved report alongside the key. This also works without a running collector.

The repository is public. Encrypted summaries can be downloaded by others. The workflow keeps each artifact for 30 days and never receives raw events, visit IDs or decryption keys. Third-party copies cannot be recalled. The Worker keeps events for 90 days with hourly cleanup. Use campaign labels only, never names, email addresses, IDs or other personal data. The first valid UTM set in a consenting tab wins. The report groups the 100 most visited combinations of source, medium, campaign, content and term. Visits that click a Discord invite or a checkout link are counted separately. Neither confirms signup or payment. Switching tabs or domains can break attribution.

## Alternative Node hosting

The following applies only to a separate self-hosted installation. The Worker and GitHub Pages have no payment webhook. Before enabling order matching on Node, update your privacy notice to cover sharing the consented visit ID with checkout and storing a hashed order reference for 90 days.

## Run locally

Use Node 24 with built-in SQLite. No dependencies or build step.

```sh
export SMTM_ADMIN_TOKEN="$(openssl rand -hex 32)"
export LEMON_WEBHOOK_SECRET="$(openssl rand -hex 32)"
node metrics/server.mjs
```

Open http://127.0.0.1:8899/ for the site. Open http://127.0.0.1:8899/insights/ with the trailing slash and use the reporting key from your local environment. The public sign-in form receives no data until the key is checked by the server. The key is kept only in page memory. Sign out or close the tab when done.

Run `node --test metrics/server.test.mjs` to test on an isolated temporary database.

## Node production

1. Use a private Node 24 service with persistent disk. Store a fresh 32-byte random SMTM_ADMIN_TOKEN in your secret manager. Set SMTM_DIR to a private directory outside any published files. The default is ~/.local/share/smtm. Run a single instance under an unprivileged account. Never commit secrets or the database.
2. Set SITE_ORIGIN to the exact canonical HTTPS origin without a trailing slash, for example `https://showmethemoney.gr`. Set PORT if needed. Forward the whole site to 127.0.0.1:8899 from an HTTPS reverse proxy on that host. Preserve Origin, Authorization, X-Signature, byte ranges and raw bodies. Redirect other hostnames to the canonical site. Avoid caching HTML and /insights/*, disable request body and auth logging, and rate limit event ingestion and login attempts at the edge. Keep webhook delivery separate from browser limits. Configure hosting logs and backups to match the privacy notice. Use an additional staff access policy for /insights/ and /insights/report if available.
3. In Lemon Squeezy create a live order_created webhook for `https://showmethemoney.gr/insights/lemon` and set LEMON_WEBHOOK_SECRET to the same signing secret in the service. Restart after changes. Without this secret the service rejects purchases. Use separate staging keys and storage for tests.
4. Verify the checkout links, price currency, discounts and recurring price protection in the merchant account. The site does not create or modify subscription terms. Check that an opted-in purchase passes checkout[custom][visit] back as meta.custom_data.visit. Verify against a genuine order before using the report for decisions. A configured secret alone does not confirm delivery.

## Reading the Node report

The reporting window is a rolling 7, 30 or 90 days. A visit is a random session-storage ID for one browser tab. It is not a unique person. Each action is counted once per ID, recorded at receipt time. Reach measures exposure. Checkout and paid columns measure matched visits in that period regardless of action order. The report does not establish causation. The same visit can appear in multiple rows. Daily visits use UTC. Film percentages use the length of distinct intervals played, so jumping to a chapter does not count as watching the preceding footage.

A checkout means a click on a merchant link. Paid orders are deduplicated, signed, non-test paid order notifications that match a recorded checkout visit. Counts are gross initial orders. They exclude unmatched orders, renewals and refund adjustments. Compare with merchant records for financial reporting. Declines, blockers, network loss and cross-device purchases can reduce coverage.

The browser honors Global Privacy Control and Do Not Track. Visitors may change their choice in the footer. Consent withdrawal stops future collection. The analytics database stores random IDs, fixed event labels, timestamps and hashed order IDs. No calculator amounts, form text, contact information, full URLs, recordings or IP addresses are stored there. The service prunes records past 90 days on startup and hourly. Review local privacy and consent obligations before launch.
