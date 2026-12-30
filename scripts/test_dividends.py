"""Offline tests for the Euronext dividend importer."""
from datetime import date
from unittest import TestCase, main
from unittest.mock import patch

import refresh_dividends as importer


class DistributionTests(TestCase):
    def test_previous_profits_and_reserves_are_special(self):
        for label, ticker, ex in [
            ("PREVIOUS YEARS' PROFITS", 'ASCO', '2024-12-19'),
            ('PREVIOUS PROFITS', 'ASCO', '2026-12-22'),
            ('SPECIAL RESERVE', 'TPEIR', '2026-12-21'),
            ('SPECIAL-RESERVES', 'TPEIR', '2026-12-21'),
            ('  special  reserves ', 'TPEIR', '2026-12-21'),
        ]:
            with self.subTest(label=label):
                self.assertEqual(importer.distribution_kind(label, ticker, date.fromisoformat(ex)), 'special')

    def test_known_types_stay_distinct(self):
        for label, expected in [
            ('DIVIDEND', 'ordinary'),
            ('PRE-DIVIDEND', 'interim'),
            ('PRE-DIVIDENT', 'interim'),
            ('EXTRA DIVIDEND', 'special'),
            ('CAPITAL RETURN', 'capital'),
            ('PREFERRED INTEREST', 'other'),
        ]:
            with self.subTest(label=label):
                self.assertEqual(importer.distribution_kind(label, 'TEST', date(2026, 12, 21)), expected)

    def test_unrecognised_cash_row_stops_refresh_with_context(self):
        ex = date(2026, 12, 22)
        row = ['Example SA', 'TEST', '0.2', 'NEW DIVIDEND', '2026.12.22', '', '-']
        with patch.object(importer, 'quotes', return_value=({'TEST': {}}, {}, ex)), \
             patch.object(importer, 'table', return_value=[(row, [], ex)]):
            with self.assertRaisesRegex(ValueError, 'NEW DIVIDEND.*TEST.*2026-12-22'):
                importer.build()


if __name__ == '__main__':
    main()
