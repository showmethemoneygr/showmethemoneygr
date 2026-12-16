# Private reporting for Show Me The Money

The HTML review and plain static hosting run without analytics. The Node server serves the same site and loads the consent control on all seven pages. No report data, reporting key or database belongs in the public site.

## Run locally

Use Node 24 with built-in SQLite. No dependencies or build step.

```sh
export SMTM_ADMIN_TOKEN="$(openssl rand -hex 32)"
export LEMON_WEBHOOK_SECRET="$(openssl rand -hex 32)"
node metrics/server.mjs
```

Open http://127.0.0.1:8899/ for the site. Open http://127.0.0.1:8899/insights/ with the trailing slash and use the reporting key from your local environment. The public sign-in form receives no data until the key is checked by the server. The key is kept only in page memory. Sign out or close the tab when done.

Run `node --test metrics/server.test.mjs` to test on an isolated temporary database.

## Production

1. Use a private Node 24 service with persistent disk. Store a fresh 32-byte random SMTM_ADMIN_TOKEN in your secret manager. Set SMTM_DIR to a private directory outside any published files. The default is ~/.local/share/smtm. Run a single instance under an unprivileged account. Never commit secrets or the database.
2. Set SITE_ORIGIN to the exact canonical HTTPS origin without a trailing slash, for example `https://showmethemoney.gr`. Set PORT if needed. Forward the whole site to 127.0.0.1:8899 from an HTTPS reverse proxy on that host. Preserve Origin, Authorization, X-Signature, byte ranges and raw bodies. Redirect other hostnames to the canonical site. Avoid caching HTML and /insights/*, disable request body and auth logging, and rate limit event ingestion and login attempts at the edge. Keep webhook delivery separate from browser limits. Configure hosting logs and backups to match the privacy notice. Use an additional staff access policy for /insights/ and /insights/report if available.
3. In Lemon Squeezy create a live order_created webhook for `https://showmethemoney.gr/insights/lemon` and set LEMON_WEBHOOK_SECRET to the same signing secret in the service. Restart after changes. Without this secret the service rejects purchases. Use separate staging keys and storage for tests.
4. Verify the checkout links, price currency, discounts and recurring price protection in the merchant account. The site does not create or modify subscription terms. Check that an opted-in purchase passes checkout[custom][visit] back as meta.custom_data.visit. Verify against a genuine order before using the report for decisions. A configured secret alone does not confirm delivery.

## Reading the report

The reporting window is a rolling 7, 30 or 90 days. A visit is a random session-storage ID for one browser tab. It is not a unique person. Each action is counted once per ID, recorded at receipt time. Reach measures exposure. Checkout and paid columns measure matched visits in that period regardless of action order. The report does not establish causation. The same visit can appear in multiple rows. Daily visits use UTC. Film percentages use the length of distinct intervals played, so jumping to a chapter does not count as watching the preceding footage.

A checkout means a click on a merchant link. Paid orders are deduplicated, signed, non-test paid order notifications that match a recorded checkout visit. Counts are gross initial orders. They exclude unmatched orders, renewals and refund adjustments. Compare with merchant records for financial reporting. Declines, blockers, network loss and cross-device purchases can reduce coverage.

The browser honors Global Privacy Control and Do Not Track. Visitors may change their choice in the footer. Consent withdrawal stops future collection. The analytics database stores random IDs, fixed event labels, timestamps and hashed order IDs. No calculator amounts, form text, contact information, full URLs, recordings or IP addresses are stored there. The service prunes records past 90 days on startup and hourly. Review local privacy and consent obligations before launch.
