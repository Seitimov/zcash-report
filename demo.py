"""Запуск из консоли на тестовых данных.

    python demo.py                                  # все платежи из mock_payments.json
    python demo.py --from 2026-12-05 --to 2026-12-16
    python demo.py --input payments.json --out otchet.xlsx
    python demo.py --offline                        # без интернета, фиксированный курс
"""

import argparse
import json
import sys
from datetime import date
from pathlib import Path

from rates import RateProvider
from report import build_report, to_excel

HERE = Path(__file__).parent


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # кириллица в консоли Windows
    ap = argparse.ArgumentParser(description="Отчёт по платежам ZEC в тенге")
    ap.add_argument("--input", default=HERE / "mock_payments.json", type=Path)
    ap.add_argument("--from", dest="start", type=date.fromisoformat)
    ap.add_argument("--to", dest="end", type=date.fromisoformat)
    ap.add_argument("--out", default=HERE / "report.xlsx", type=Path)
    ap.add_argument("--offline", action="store_true", help="не ходить в интернет")
    args = ap.parse_args()

    payments = json.loads(args.input.read_text(encoding="utf-8"))
    report = build_report(payments, args.start, args.end, RateProvider(offline=args.offline))

    print(f"{'Дата':<11} {'ZEC':>10} {'ZEC/KZT':>14} {'Сумма, ₸':>16}  Memo")
    for p in report["payments"]:
        print(f"{p['date']:<11} {p['amount_zec']:>10} {p['rate_kzt']:>14,.2f} "
              f"{p['amount_kzt']:>16,.2f}  {p.get('memo', '')}")
    t = report["totals"]
    print(f"\nИтого (платежей: {t['count']}): {t['total_zec']} ZEC = {t['total_kzt']:,.2f} ₸")

    args.out.write_bytes(to_excel(report, args.start, args.end))
    print(f"Excel: {args.out}")


if __name__ == "__main__":
    main()
