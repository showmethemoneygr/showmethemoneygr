"""Offline checks of exchange file handling. Run with python -B scripts/test_screener.py."""
from io import BytesIO
from unittest import TestCase, main
from unittest.mock import patch
from zipfile import ZipFile
from lxml import etree

import refresh_screener as importer


class FilingTests(TestCase):
    def test_printed_eps_and_tagged_scale(self):
        for printed in ['2,3839', '2.3839']:
            for fmt in ['num-dot-decimal', 'num-comma-decimal']:
                fact = etree.fromstring(f'<n format="{fmt}" sign="-">{printed}</n>')
                self.assertEqual(importer.eps_number(fact), -2.3839)
        amount = etree.fromstring('<n format="num-comma-decimal" scale="3">1.234,56</n>')
        self.assertEqual(importer.numeric(amount), 1234560)
        self.assertIsNone(importer.numeric(etree.fromstring('<n/>')))

    def test_consolidated_contexts(self):
        report = """<html xmlns:ix="urn:example">
        <context id="group"><period><startDate>2025-01-01</startDate><endDate>2025-12-31</endDate></period></context>
        <context id="segment"><segment/><period><instant>2025-12-31</instant></period></context>
        <unit id="amount"><measure>iso4217:EUR</measure></unit>
        <unit id="foreign"><measure>iso4217:USD</measure></unit>
        <ix:nonFraction contextRef="group" name="ifrs:Revenue" unitRef="amount" scale="3">50</ix:nonFraction>
        <ix:nonFraction contextRef="segment" name="ifrs:Revenue" unitRef="amount">8</ix:nonFraction>
        <ix:nonFraction contextRef="group" name="ifrs:Revenue" unitRef="foreign">90</ix:nonFraction></html>"""
        package = BytesIO()
        with ZipFile(package, 'w') as archive:
            archive.writestr('report.xhtml', report)
        self.assertEqual(importer.parse_report(package.getvalue(),'TEST',2025)[2025], {'Revenue':{50000}})

    def test_fail_closed_on_conflict_or_missing_information(self):
        with self.assertRaises(ValueError):
            importer.eps({'BasicEarningsLossPerShare': {2, 5}}, 'TEST', 2025)
        with self.assertRaises(ValueError):
            importer.eps({'BasicEarningsLossPerShareFromContinuingOperations': {2}}, 'TEST', 2025)
        with self.assertRaises(ValueError):
            importer.fundamentals('TEST', {2025:'latest'}, None)
        row = {'Assets':{100}, 'Equity':{60}, 'CurrentAssets':{45}, 'CurrentLiabilities':{20}}
        with self.assertRaises(ValueError):
            importer.balance(row,'TEST',2025)
        row.update(LongtermBorrowings={4}, ShorttermBorrowings={8})
        self.assertEqual(importer.balance(row,'TEST',2025)['borrowings'],12)
        with self.assertRaises(ValueError):
            importer.balance(dict(row, Liabilities={44}),'TEST',2025)

    def test_issuer_with_two_share_classes(self):
        primary = {'Symbol':'A', '_Company_ID':'12', 'Total Number Of Securities':'100',
                   'Market Capitalisation':'200'}
        second = {**primary, 'Symbol':'B', 'Total Number Of Securities':'20', 'Market Capitalisation':'22'}
        issuer, = importer.companies([second, primary])
        self.assertEqual(issuer['Symbol'], 'A')
        self.assertEqual(issuer['Market Capitalisation'], '222')

    def test_greek_index(self):
        doc = """<table><tbody><tr><td>Ετήσιος ισολογισμός (2025)-iXBRL</td>
            <td><a href="/file.zip">ZIP</a></td></tr></tbody></table>"""
        with patch.object(importer, 'get', return_value=doc.encode()):
            self.assertEqual(importer.report_urls('test'), {2025:importer.SITE+'/file.zip'})


if __name__ == '__main__':
    main()
