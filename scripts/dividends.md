# Athens dividend refresh

The Tools page reads `assets/dividends.json` on demand. All user calculations stay in the browser.

The refresh runs daily at 19:37 UTC, on demand, and when the importer or reviewed notices change on main. Publishing the snapshot does not trigger another refresh. To build locally use Python 3.12 with requests 2 and lxml 6, then run these commands from the repo root.

```
python3 -B scripts/test_dividends.py
python3 -B scripts/refresh_dividends.py
node --test scripts/dividends.test.mjs
```

The updater uses both Euronext Athens closing bulletins, joins the local ticker by ISIN, and queries [cash distributions](https://athens.euronext.com/en/market-data/cash-distribution) by symbol. Paging the full unfiltered list can skip rows on busy ex-dates. Only stocks in both the current bulletin and the distribution archive are shown. The archive starts six calendar years before the current closing year to provide a baseline for cuts. Years before the first observed distribution are unknown. A zero after coverage begins means no ordinary distribution was recorded. Turnover is from one session. Per-share amounts use published units, without split adjustments.

Ordinary and interim dividends count by ex-date. Special reserves, previous years' profits, extra dividends, capital repayments and other payments are excluded. The [exchange calendar](https://athens.euronext.com/en/market-data/financial-calendar) supplements upcoming dates and special classifications. The [issuer announcement index](https://athens.euronext.com/en/market-data/announcements?search_api_fulltext=dividend) supplies related links from the same company before an ex-date. Related links are for context only.

Check unusual payments, changes and conflicting dates against the underlying notice before updating `dividend-notices.json`. Each key is the exchange ticker and ex-date. The node number identifies the issuer notice at `https://athens.euronext.com/en/node/NUMBER`. An optional dateNode records a separate announcement for the payment date. Extra precision is accepted only within the exchange's rounding tolerance. The split of TITAN's 2025 distribution and its two earlier capital repayments have direct issuer links in the script.

A fetch error, unknown distribution type, conflicting records, missing previous ex-dates or a failed test stops publication. For an unknown type, use the ticker and ex-date in the error to check the exchange and issuer notice before adding a label to `KINDS`. Check the exchange before reconciling any legitimate date correction. The previous published snapshot remains available. A warning appears if refreshes fall behind.
