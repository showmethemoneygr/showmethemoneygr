# Φίλτρο Μετοχών ΧΑ

Open [the screener](https://showmethemoney.gr/tools.html#screener). The exercise for Module 4, Lesson 1 is at [#screener/exercise](https://showmethemoney.gr/tools.html#screener/exercise). The screener uses the [same access code as the other tools](tools.md). Watchlists, notes, comparison choices and exercise decisions stay in local storage in the student's browser profile. Use the data control in the watchlist to delete them.

## Daily publication

The screener workflow runs daily at 20:23 UTC. The workflow also supports manual runs on main. It checks the exchange, tests the results and publishes the snapshot automatically. No API key, approval or external data subscription is required. To reproduce the refresh locally, use Python 3.12 and Node 24.

```sh
python -m pip install 'requests>=2.32,<3' 'lxml>=6,<7'
python -B scripts/test_screener.py
python -B scripts/refresh_screener.py
node --test scripts/screener.test.mjs
```

The importer checks official [closing bulletins](https://athens.euronext.com/en/market-data/statistics/eod-closing-prices/regulated/stocks), [share details](https://athens.euronext.com/sites/default/files/json_data_files/stocks_details_en.json) and the Greek and English annual filing indexes on Euronext Athens. It retrieves issuer logos and reads the annual iXBRL packages. Each company page links to the specific filings and trading sessions used. The [dividend workflow](dividends.md) refreshes exchange distributions independently.

The eligible universe requires ten trading sessions, five consecutive calendar years of EUR basic EPS, current and prior sales, identifiable borrowings and a reconciled balance sheet. The tool skips banks, insurers, nonmatching reporting periods, unstructured reports and incomplete histories. It uses reported comparatives when available. It does not infer absent dividends or missing debt from a blank field. The cash history follows ex-date years. Payout compares gross ordinary dividends including interim payments for the same financial year against positive basic EPS. An interim payment alone cannot establish the final payout.

A new eligible company appears automatically. The browser recalculates categories from the snapshot in `assets/screener-math.js`. The criteria are also available in the tool. A company can match multiple categories or only the full list. The median market cap is calculated across eligible issuers. Market cap sums share classes for the same issuer. Price, liquidity and dividend history describe the largest class by share count. Leverage uses reported borrowings divided by equity. Trading liquidity uses median daily turnover across ten sessions and the exchange liquidity class.

An unavailable new filing leaves the last usable report marked as delayed for the issuer. A stale closing session, failed checks or a substantial coverage loss prevents an incomplete snapshot from replacing the last working one. The tool displays the closing date, update time, reporting year and any lag in distributions.

## Optional administration

The data pipeline does not depend on the panel. Use the editor link in the existing reports panel to change visibility, exclude an automatic match or publish an original comment in either language. An exclusion persists for that ISIN. Reset the settings and publish to restore automatic display. Comments are public. Student notes never enter the editor.

On GitHub Pages the [editor](https://showmethemoney.gr/metrics/editor.html) uses the GitHub Contents API for `assets/screener-settings.json`. Use a short-lived fine-grained token limited to this repository with Contents read and write. The editor holds the key in memory, contacts GitHub directly and uses the file SHA to detect concurrent edits. Sign out after use. Never commit or share credentials.

On the [self-hosted server](../metrics/README.md) use `/insights/editor.html` with the existing reporting key. That server stores overrides in its private SQLite database and serves the resulting public settings to its own visitors. These overrides do not change the Pages deployment.
