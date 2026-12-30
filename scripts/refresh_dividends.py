"""Refresh the static Athens dividend dataset. Publish only a complete snapshot."""
import json
import re
import time
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from urllib.parse import urljoin, quote

import requests
from lxml import html

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/dividends.json'
SITE = 'https://athens.euronext.com'
MARKET = SITE + '/en/market-data/'
CASH = MARKET + 'cash-distribution'
CAL = SITE + '/en/fin-cal-api'
ANN = MARKET + 'announcements?search_api_fulltext=dividend'
NOTICES = json.loads((ROOT / 'scripts/dividend-notices.json').read_text(encoding='utf-8'))
KINDS = {
    'DIVIDEND': 'ordinary',
    'PRE DIVIDEND': 'interim',
    'PRE DIVIDENT': 'interim',
    'CAPITAL RETURN': 'capital',
    "PREVIOUS YEARS' PROFITS": 'special',
    'PREVIOUS PROFITS': 'special',
    'SPECIAL RESERVE': 'special',
    'SPECIAL RESERVES': 'special',
    'EXTRA DIVIDEND': 'special',
    'PREFERRED INTEREST': 'other',
}
session = requests.Session()


def distribution_kind(label, symbol, ex):
    # Accept formatting variants, but never assume an unfamiliar payment is income.
    normalized = re.sub(r'[-\s]+', ' ', label.strip().upper().replace('’', "'"))
    if normalized not in KINDS:
        raise ValueError(f'Unknown distribution type {label!r} for {symbol} on {ex}')
    return KINDS[normalized]


def fetch(url):
    for delay in (.35, 3, 10):
        time.sleep(delay)
        try:
            response = session.get(url, timeout=30)
            response.raise_for_status()
            return response.content
        except requests.RequestException:
            if delay == 10:
                raise


def page(url):
    return html.fromstring(fetch(url).decode('utf-8'))


def clean(node):
    return ' '.join(node.text_content().split())


def parsed(value, pattern='%Y.%m.%d'):
    return datetime.strptime(value, pattern).date()


def money(value, scale=1):
    amount = Decimal(value) / scale
    if not amount.is_finite() or amount < 0:
        raise ValueError(value)
    return format(amount, 'f')


def quotes():
    stocks, markets = {}, {}
    for market in ('regulated', 'alternative'):
        path = 'statistics/eod-closing-prices/' + market + '/stocks'
        href = page(MARKET + path).xpath('//main//a[contains(@href,"/txt")]/@href')[0]
        url = urljoin(SITE, href)
        stamp = url.split('/')[-2]
        day = parsed(stamp, '%Y%m%d')
        markets[market] = {'url': url, 'date': day.isoformat()}

        def lines(source):
            return [line.split() for line in fetch(source).decode('cp1253').splitlines()[1:] if line.strip()]

        if market == 'regulated':
            greek = {r[-1]: r[0] for r in lines(url.replace('/en/', '/el/'))}
        for row in lines(url):
            if market == 'regulated':
                symbol, dt, price, _, volume, _, _, value, _, _, isin = row
                local = greek.get(isin, symbol)
                dt, scale = parsed(dt, '%d/%m/%Y'), 1
            else:
                dt, isin, local, symbol, price, volume, _, _, value, _, _, _ = row
                dt, scale = parsed(dt, '%Y%m%d'), 10000
            if dt != day or symbol in stocks:
                raise ValueError((day, row))
            stocks[symbol] = dict(ticker=symbol, local=local, isin=isin, market=market,
                                  price=money(price, scale) if Decimal(price) > 0 else None,
                                  turnover=money(value, scale), events=[])
    if len({m['date'] for m in markets.values()}) != 1 or len(stocks) < 120:
        raise ValueError('Incomplete or mixed closing sessions')
    return stocks, markets, day


def table(url, since, date_column, symbol=None):
    # Keep paging to the boundary, including repeated rows on page boundaries.
    for i in range(200):
        suffix = ('&' if '?' in url else '?') + f'page={i}' if i else ''
        doc = page(url + suffix)
        rows = doc.xpath('//table//tbody//tr')
        if not rows and symbol and "Currently there isn't any active result" in doc.text_content():
            return
        if not rows:
            raise ValueError('Missing table ' + url + suffix)
        for tr in rows:
            values = [clean(c) for c in tr.xpath('./td[not(@class="arrow")]')]
            stamp = parsed(values[date_column]) if symbol else parsed(values[date_column][:10], '%d-%m-%Y')
            if stamp >= since and (not symbol or values[1] == symbol):
                yield values, tr.xpath('.//a/@href'), stamp
        if stamp < since or not doc.xpath('//*[contains(@class,"pager__item--next")]//a/@href'):
            return
    raise ValueError('Incomplete history')


def calendar(day):
    # Euronext supplies calendar months as paginated HTML fragments in JSON.
    for offset in range(-12, 13):
        year, month = divmod(day.month - 1 + offset, 12)
        base = f'{CAL}?date={day.year + year}-{month + 1}&cat=dividends'
        for i in range(60):
            url = base + (f'&page={i}' if i else '')
            body = json.loads(fetch(url))
            frag = html.fromstring(body['itemsHtml'] or '<p>')
            for item in frag.xpath('descendant-or-self::div[@class="item"]'):
                name = clean(item.xpath('.//a')[0])
                dt = parsed(clean(item.xpath('.//div[@class="date"]')[0]), '%d.%m.%Y')
                label = clean(item.xpath('.//div[@class="title-calendar"]')[0]).lower()
                match = re.fullmatch(r'(?:(interim|special|extra) )?dividen[dt](?: -)? (payment date|ex-date|cut)', label)
                if match:
                    kind = {None:'ordinary', 'interim':'interim'}.get(match[1], 'special')
                    field = 'pay' if match[2] == 'payment date' else 'ex'
                    yield name, dict(date=dt.isoformat(), type=field, kind=kind, url=url)
            if not frag.xpath('//li[contains(@class,"next")]/a'):
                break
        else:
            raise ValueError('Incomplete calendar ' + base)


def announcements(start):
    by_name = defaultdict(list)
    for (company, title, _), links, dt in table(ANN, start, 2):
        if re.search('unclaimed|lapse|limitation|write.off|proposal|forfeit|rights to', title, re.I):
            continue
        if links and links[0].startswith('/en/'):
            by_name[company].append((dt, links[0]))
    return by_name


def enrich(stock, entries, posts, day):
    def related(dt):
        when = date.fromisoformat(dt)
        return next((url for stamp, url in posts if 0 <= (when - stamp).days <= 32), None)

    prefix = stock['ticker'] + ' '
    scheduled = []
    for key, note in NOTICES.items():
        if not key.startswith(prefix):
            continue
        ex = key.split(' ')[1]
        for field, node in (('ex', 'node'), ('pay', 'dateNode')):
            if 'node' in note and (field == 'ex' or 'pay' in note):
                stamp = ex if field == 'ex' else note['pay']
                if stamp >= day.isoformat():
                    scheduled.append(dict(type=field, date=stamp, kind=note.get('kind','ordinary'),
                                          url=f"{SITE}/en/node/{note.get(node, note['node'])}"))

    for event in stock['events']:
        ex = event['ex']
        note = NOTICES.get(prefix + ex, {})
        if 'node' in note:
            event['notice'] = f"{SITE}/en/node/{note['node']}"
            if 'dateNode' in note:
                event['datesNotice'] = f"{SITE}/en/node/{note['dateNode']}"
        elif 'notice' not in event and event['kind'] in ('ordinary', 'interim', 'special') and (url := related(ex)):
            event['related'] = SITE + url
        if 'amount' in note and abs(Decimal(note['amount']) - Decimal(event['amount'])) <= Decimal('.00005'):
            event['amount'] = note['amount']
        if 'pay' in note and (not event['pay'] or event['pay'][:4] > str(int(ex[:4])+1)):
            event['pay'] = note['pay']
        if event['pay'] and not 0 <= (date.fromisoformat(event['pay']) - date.fromisoformat(ex)).days <= 180:
            event['pay'] = None
        if event['kind'] in ('ordinary', 'interim'):
            event['kind'] = note.get('kind', event['kind'])
            for item in entries:
                if item['type'] == 'ex' and item['date'] == ex and item['kind'] == 'special':
                    event.update(kind='special', calendar=item['url'])

    for item in entries:
        if item['date'] < day.isoformat():
            continue
        if not any(s['date'] == item['date'] and s['type'] == item['type'] for s in scheduled):
            scheduled.append(item)
    if scheduled:
        stock['calendar'] = sorted(scheduled, key=lambda x: x['date'])


def build():
    stocks, markets, day = quotes()
    start = date(day.year - 6, 1, 1)
    seen = {}
    # The unfiltered cash feed drops rows when a single ex-date spans pages.
    rows = (row for symbol in stocks for row in table(CASH + '?query=' + quote(symbol), start, 4, symbol))
    for (company, symbol, amount, label, _, pay, period), _, ex in rows:
        stock = stocks[symbol]
        stock.setdefault('company', company)
        kind = distribution_kind(label, symbol, ex)
        key = (symbol, ex, kind)
        row = dict(kind=kind, ex=ex.isoformat(), pay=parsed(pay).isoformat() if pay else None,
                   amount=money(amount))
        period_end = re.search(r'(20[0-9]{2})\.12\.31$',period)
        if period_end:
            row['fy'] = int(period_end[1])
        if key in seen:
            if seen[key] != row:
                raise ValueError(f'Conflicting distributions: {key}')
            continue
        seen[key] = row
        if symbol == 'TITC' and ex == date(2025, 6, 30) and Decimal(amount) == 3:
            # The issuer explicitly identifies €2 of the €3 as a special increase.
            source = 'https://ir.titanmaterials.com/uploads/financials/2024/tci_media_release_12m_2024_en.pdf'
            stock['events'].extend([dict(row, kind=k, amount=v, notice=source)
                                    for k, v in [('ordinary', '1.00'), ('special', '2.00')]])
        else:
            stock['events'].append(row)

    # These capital repayments appear in the issuer's history only.
    titan = stocks.get('TITC')
    if titan:
        for ex, pay, value in [('2021-04-28','2021-07-02','0.40'), ('2022-04-27','2022-07-05','0.50')]:
            if ex >= start.isoformat() and not any(e['ex'] == ex for e in titan['events']):
                titan['events'].append(dict(ex=ex, pay=pay, kind='capital', amount=value, issuerOnly=True,
                                      notice='https://ir.titanmaterials.com/en/shareholder-center/dividend'))
    covered = [s for s in stocks.values() if s['events']]
    if len(covered) < 85 or len(seen) < 435:
        raise ValueError('Insufficient distribution coverage')
    postings = announcements(start)
    indexed = defaultdict(list)
    for name, entry in calendar(day):
        indexed[name].append(entry)
    if not postings or not indexed:
        raise ValueError('Issuer announcements or calendar unavailable')
    for stock in covered:
        name = stock['company']
        enrich(stock, indexed[name], postings[name], day)
        stock['events'].sort(key=lambda e: e['ex'], reverse=True)
    return dict(version=1, asOf=day.isoformat(), start=start.isoformat(), markets=markets,
                stocks=sorted(covered, key=lambda s: s['ticker']),
                updated=datetime.now(timezone.utc).isoformat(timespec='seconds'))


def publish(data):
    if date.fromisoformat(data['asOf']) > datetime.now(timezone.utc).date():
        raise ValueError('Closing date in the future')
    if OUT.exists():
        previous = json.loads(OUT.read_text(encoding='utf-8'))
        if previous['asOf'] > data['asOf'] or len(data['stocks']) < len(previous['stocks']) * .95:
            raise ValueError('Refusing a stale or incomplete refresh')
        # Never silently turn a dropped feed row into a zero or skipped year.
        current = {s['isin']: {e['ex'] for e in s['events']} for s in data['stocks']}
        for stock in previous['stocks']:
            if stock['isin'] in current:
                missing = {e['ex'] for e in stock['events'] if e['ex'] >= data['start']} - current[stock['isin']]
                if missing:
                    raise ValueError(f"Review removed distribution dates: {stock['ticker']} {missing}")
    tmp = OUT.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n',
                   encoding='utf-8', newline='\n')
    tmp.replace(OUT)
    print(data['asOf'], len(data['stocks']), 'stocks')


if __name__ == '__main__':
    publish(build())
