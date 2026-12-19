"""Update the ATHEX lesson from public exchange bulletins and consolidated ESEF reports."""
import json
import re
import time
from datetime import datetime, timezone
from decimal import Decimal
from io import BytesIO
from statistics import median
from urllib.parse import unquote, urljoin, urlsplit
from zipfile import ZipFile, BadZipFile

import requests
from lxml import etree, html

from refresh_dividends import ROOT, SITE, MARKET, clean, quotes as latest_close

OUTPUT = ROOT / 'assets/screener.json'
LOGOS = ROOT / 'assets/issuers'
DETAILS = SITE + '/sites/default/files/json_data_files/stocks_details_en.json'
DIRECTORY = DETAILS.replace('_details_', '_')
SESSION = requests.Session()
SYMBOL = re.compile('[A-Z0-9]{1,16}')


def get(url):
    if urlsplit(url).netloc != 'athens.euronext.com' or not url.startswith('https://'):
        raise ValueError('Non-exchange URL')
    for attempt in range(3):
        time.sleep(.32 + attempt * 2)
        try:
            response = SESSION.get(url, timeout=65, allow_redirects=False)
            if response.is_redirect:
                raise ValueError('Unexpected redirect')
            response.raise_for_status()
            return response.content
        except requests.RequestException:
            if attempt == 2:
                raise


def report_urls(index):
    page = html.fromstring(get(index).decode('utf8'))
    out = {}
    for row in page.xpath('//table//tbody//tr'):
        title = clean(row.xpath('./td')[0])
        year = re.search(r'\b(20\d\d)\b', title)
        links = row.xpath('.//a/@href')
        if year and 'ixbrl' in title.lower() and links:
            out.setdefault(int(year[1]), urljoin(SITE, links[-1]))
    return out


def numeric(fact):
    value = ''.join(fact.itertext()).strip().replace('\xa0', '').replace(' ', '')
    fmt = fact.get('format', '').lower()
    if 'zero' in fmt and value in ('-', '–', '—', '0'):
        return 0
    if not re.fullmatch(r'[0-9.,]+', value):
        return None
    if 'comma-decimal' in fmt or 'commadecimal' in fmt:
        value = value.replace('.', '').replace(',', '.')
    else:
        value = value.replace(',', '')
    if not re.fullmatch(r'\d+(\.\d+)?', value):
        return None
    sign = -1 if fact.get('sign') == '-' else 1
    scale = int(fact.get('scale', 0))
    if abs(scale) > 9:
        return None
    return float(Decimal(value).scaleb(scale) * sign)


def eps_number(fact):
    # Some issuers label 2,3839 as dot-decimal and 0.8333 as comma-decimal.
    # An unscaled per-share amount with one separator uses printed decimals.
    printed = ''.join(fact.itertext()).strip()
    if re.fullmatch(r'\d+[.,]\d{1,8}', printed) and fact.get('scale','0') == '0':
        return float(printed.replace(',', '.')) * (-1 if fact.get('sign') == '-' else 1)
    return numeric(fact)


def parse_report(data, symbol, year):
    with ZipFile(BytesIO(data)) as archive:
        files = [f for f in archive.infolist() if f.filename.lower().endswith('.xhtml')]
        if len(files) != 1 or files[0].file_size > 200_000_000:
            raise ValueError('Unsupported ESEF package')
        report = archive.read(files[0])
        if b'<!ENTITY' in report:
            raise ValueError('Entity declarations not accepted')
        doc = etree.fromstring(report, parser=etree.XMLParser(huge_tree=True,
            resolve_entities=False, load_dtd=False, no_network=True))
    contexts = {}
    for ctx in doc.iter('{*}context'):
        if ctx.find('.//{*}segment') is not None or ctx.find('.//{*}scenario') is not None:
            continue
        period = ctx.find('{*}period')
        if period is None:
            continue
        for y in (year, year-1):
            dates = [d.text for d in period]
            if dates in ([f'{y}-12-31'], [f'{y}-01-01', f'{y}-12-31']):
                contexts[ctx.get('id')] = y
    units = {u.get('id'): [m.text.split(':')[-1].lower() for m in u.iter('{*}measure') if m.text]
             for u in doc.iter('{*}unit')}
    facts = {year: {}, year-1: {}}
    for fact in doc.iter('{*}nonFraction'):
        y = contexts.get(fact.get('contextRef'))
        if y is None:
            continue
        key = fact.get('name','').split(':')[-1]
        eps = key.startswith('Basic') and 'PerShare' in key
        unit = units.get(fact.get('unitRef'), [])
        if 'eur' not in unit or (not eps and len(unit) != 1):
            continue
        value = eps_number(fact) if eps else numeric(fact)
        if value is not None:
            facts[y].setdefault(key, set()).add(value)
    return facts


def one(row, *keys):
    for key in keys:
        values = row.get(key)
        if values:
            if len(values) != 1:
                raise ValueError('Conflicting ' + key)
            return next(iter(values))
    return None


def eps(row, symbol, year):
    value = one(row, 'BasicEarningsLossPerShare', 'BasicAndDilutedEarningsLossPerShare')
    if value is None:
        continuing = one(row, 'BasicEarningsLossPerShareFromContinuingOperations')
        discontinued = one(row, 'BasicEarningsLossPerShareFromDiscontinuedOperations')
        if continuing is not None and (discontinued is not None or (symbol == 'MOH' and year in (2024, 2025))):
            value = round(continuing + (discontinued or 0), 8)
    if value is None or abs(value) > 1000:
        raise ValueError('Unverified basic EPS')
    return value


def balance(row, symbol, year):
    assets = one(row, 'Assets')
    liabilities = one(row, 'Liabilities')
    equity = one(row, 'Equity')
    if liabilities is None and equity is not None:
        liabilities = assets - equity
    if equity is None and liabilities is not None:
        equity = assets - liabilities
    ca = one(row, 'CurrentAssets')
    cl = one(row, 'CurrentLiabilities')
    if ca is None:
        ca = assets - one(row, 'NoncurrentAssets')
    if cl is None:
        cl = liabilities - one(row, 'NoncurrentLiabilities')
    if (not assets or not cl or not equity or not 0 <= ca <= assets or not 0 < cl <= liabilities
            or abs(assets - liabilities - equity) > max(2, assets * .0001)):
        raise ValueError('Balance does not reconcile')
    long = one(row, 'LongtermBorrowings', 'NoncurrentBorrowings')
    short = one(row, 'CurrentBorrowingsAndCurrentPortionOfNoncurrentBorrowings')
    if short is None:
        current = one(row, 'ShorttermBorrowings', 'CurrentBorrowings')
        portion = one(row, 'CurrentPortionOfLongtermBorrowings')
        if current is not None or portion is not None:
            short = (current or 0) + (portion or 0)
    if (symbol, year) == ('BELA', 2025) and short == 0:
        long = 0  # FY25 annual report explicitly states zero bank debt.
    if None in (short, long) or min(short, long) < 0 or short > cl or long+short > liabilities:
        raise ValueError('Borrowings unavailable')
    return dict(assets=assets, equity=equity, currentAssets=ca, currentLiabilities=cl,
                borrowings=round(short+long, 2))


def fundamentals(symbol, urls, previous):
    year = max(urls)
    if not all(y in urls or y+1 in urls for y in range(year-4, year)):
        raise ValueError('Incomplete five years')
    if previous and year < previous['year']:
        raise ValueError('Stale filing index')
    if previous and previous['year'] == year and all(urls.get(int(y)) == url for y,url in previous['reports'].items()):
        return previous
    result = dict(year=year, reports={}, eps={})
    for y in range(year, year-5, -1):
        if y in result['eps']:
            continue
        # Use the comparative in the following filing for an older or missing year.
        fy = y+1 if (y == year-4 or y not in urls) and y+1 in urls else y
        if fy not in urls:
            raise ValueError('Incomplete five years')
        facts = parse_report(get(urls[fy]), symbol, fy)
        # A 'Parent' package can contain consolidated group statements too.
        if re.search('parent|μητρική', unquote(urls[fy]).lower()) and not (
                'ενοποιημέν' in unquote(urls[fy]).lower() or 'ProfitLossAttributableToOwnersOfParent' in facts[fy]):
            raise ValueError('No consolidated earnings')
        result['reports'][str(fy)] = urls[fy]
        if y == year:
            result.update(balance(facts[y],symbol,year))
            revenue = [one(facts[n], 'Revenue','RevenueFromContractsWithCustomers')
                       for n in (year-1, year)]
            if not all(v and 0 < v < result['assets']*100 for v in revenue):
                raise ValueError('Revenue unavailable')
            result['revenue'] = revenue
        for n in (fy, fy-1):
            if n >= year-4 and n not in result['eps']:
                try:
                    result['eps'][n] = eps(facts[n], symbol, n)
                except ValueError:
                    if n == y:
                        raise
        if y not in result['eps']:
            raise ValueError('Missing EPS')
    return result


def trading(markets, close):
    quotes = {s['isin']: dict(ticker=s['ticker'], local=s['local'], price=float(s['price']),
              market=s['market'], values=[float(s['turnover'])]) for s in close.values() if s['price']}
    links = {}
    for market, info in markets.items():
        alt = market == 'alternative'
        document = html.fromstring(get(MARKET+'statistics/eod-closing-prices/'+market+'/stocks').decode('utf8'))
        urls = [urljoin(SITE,u) for u in document.xpath('//main//a[contains(@href,"/txt")]/@href')
                if u.split('/')[-2] <= info['date'].replace('-','')][:10]
        if len(set(urls)) != 10 or urls[0] != info['url']:
            raise ValueError('Session changed, retry with fresh closing prices')
        links[market] = urls
        for url in urls[1:]:
            for line in get(url).decode('cp1253').splitlines()[1:]:
                if not line.strip():
                    continue
                fields = line.split()
                if alt:
                    isin, turnover = fields[1], float(fields[8])/10000
                    stamp = fields[0]
                else:
                    isin, turnover = fields[-1], float(fields[7])
                    stamp = datetime.strptime(fields[1], '%d/%m/%Y').strftime('%Y%m%d')
                if stamp != url.split('/')[-2]:
                    raise ValueError('Session date mismatch')
                if isin in quotes and quotes[isin]['market'] == market:
                    quotes[isin]['values'].append(turnover)
    return quotes, links


def companies(details):
    # Count an issuer once. Its largest issue by share count supplies trading data.
    classes = {}
    for row in details:
        if row.get('_Company_ID') and row.get('Market Capitalisation'):
            classes.setdefault(row['_Company_ID'], []).append(row)
    for rows in classes.values():
        primary = max(rows, key=lambda item: int(item.get('Total Number Of Securities') or 0))
        total = sum(Decimal(item['Market Capitalisation']) for item in rows)
        yield {**primary, 'Market Capitalisation': str(total), 'issues': len(rows)}


def market_data(meta, quote):
    if meta.get('Currency') != 'EUR' or float(meta['Last Trading Close']) != quote['price']:
        raise ValueError('Closing price and market capitalisation refer to different sessions')
    classes = {'LOW LIQUIDITY CLASS':'low', 'MEDIUM LIQUIDITY CLASS':'medium',
               'HIGH LIQUIDITY CLASS':'high'}
    return dict(capitalisation=float(meta['Market Capitalisation']), issues=meta['issues'],
                liquidity=classes.get(meta.get('Liquidity Class')), **quote)


def refresh():
    old = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    close, markets, day = latest_close()
    if day.isoformat() < old.get('asOf','') or day > datetime.now(timezone.utc).date():
        raise ValueError('Invalid closing date')
    quotes, links = trading(markets, close)
    names = {s['ISIN']:s['Issuer'] for s in json.loads(get(DIRECTORY))['data']}
    details = json.loads(get(DETAILS))['data']
    result = {}
    LOGOS.mkdir(exist_ok=True)
    for meta in companies(details):
        symbol, isin = meta['Symbol'], meta['ISIN']
        quote = quotes.get(isin)
        sector = (meta.get('Sector/Sub-sector') or '').split(' (')[0]
        if (not quote or not SYMBOL.fullmatch(symbol) or symbol != quote['ticker'] or
                sector.startswith(('Banks','Insurance')) or not sector or
                not quote['price'] or len(quote['values']) != 10 or not meta.get('Market Capitalisation')):
            continue
        issuer = MARKET+'issuers/'+str(meta['_Company_ID'])
        index = issuer+'/financial-data?term_node_tid_depth=2'
        prev = old.get('stocks',{}).get(symbol)
        if prev and prev['isin'] != isin:
            prev = None
        try:
            urls = report_urls(index)
            # The Greek archive includes consolidated filings absent in English.
            # Prefer English when both archives contain the same reporting year.
            current_year = day.year
            if not urls or max(urls) < current_year-1 or len(urls)<4:
                urls = {**report_urls(index.replace('/en/', '/el/')), **urls}
            if not urls or max(urls) < current_year-2:
                raise ValueError('No recent consolidated iXBRL')
            annual = fundamentals(symbol,urls,prev and prev['annual'])
            logo = prev.get('logo') if prev else None
            if not logo or not (LOGOS/logo).is_file():
                raw = get(issuer+'/logo.gif')
                ext = next((ext for mark, ext in [(b'GIF8','gif'),(b'\x89PNG','png'),(b'\xff\xd8\xff','jpg')]
                            if raw.startswith(mark)), None)
                if not ext or len(raw)>2_000_000:
                    raise ValueError('Unsupported logo')
                logo = symbol+'.'+ext
                (LOGOS/logo).write_bytes(raw)
            delayed = False
        except (requests.RequestException, ValueError, BadZipFile, TypeError, etree.XMLSyntaxError) as error:
            print(symbol,str(error)[:95],flush=True)
            if not prev or prev['annual']['year'] < day.year-2:
                continue
            annual,delayed,logo = prev['annual'],True,prev.get('logo',symbol+'.gif')
        result[symbol] = dict(isin=isin, name=names[isin], sector=sector, issuer=issuer,
            annual=annual, logo=logo, delayed=delayed, **market_data(meta, quote))
    if len(result) < max(8,len(old.get('stocks',{}))*.85):
        raise ValueError('Insufficient coverage')
    data = dict(asOf=day.isoformat(), updated=datetime.now(timezone.utc).isoformat(timespec='seconds'),
        medianCap=median(s['capitalisation'] for s in result.values()), quotes=links, stocks=result)
    temp=OUTPUT.with_suffix('.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    temp.replace(OUTPUT)
    print(len(result),'companies',data['asOf'])


if __name__ == '__main__':
    refresh()
