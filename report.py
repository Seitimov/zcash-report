"""Пересчёт платежей в тенге, итоги за период и выгрузка в Excel.

Входной формат платежа (договорились с командой):
    {"date": "2026-12-19", "amount_zec": 0.5, "memo": "Заказ 15"}

После enrich() у каждого платежа появляются:
    rate_kzt   — курс 1 ZEC в тенге на дату платежа
    amount_kzt — сумма платежа в тенге
    zec_usd, usd_kzt — из чего посчитан курс (для прозрачности)
"""

from __future__ import annotations

from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from rates import RateProvider

TWO = Decimal("0.01")


def _d(value) -> Decimal:
    return Decimal(str(value))


def _money(value: Decimal) -> float:
    return float(value.quantize(TWO, rounding=ROUND_HALF_UP))


def filter_period(payments: list[dict], start: date | None = None, end: date | None = None) -> list[dict]:
    """Оставляет платежи с start по end включительно и сортирует по дате."""
    result = []
    for p in payments:
        d = date.fromisoformat(p["date"])
        if (start is None or d >= start) and (end is None or d <= end):
            result.append(p)
    return sorted(result, key=lambda p: p["date"])


def enrich(payments: list[dict], rates: RateProvider | None = None) -> list[dict]:
    """Добавляет к каждому платежу курс и сумму в тенге на дату платежа."""
    rates = rates or RateProvider()
    result = []
    for p in payments:
        zec_usd, usd_kzt, zec_kzt = rates.zec_kzt(date.fromisoformat(p["date"]))
        amount_kzt = _d(p["amount_zec"]) * zec_kzt
        result.append({
            **p,
            "zec_usd": _money(zec_usd),
            "usd_kzt": _money(usd_kzt),
            "rate_kzt": _money(zec_kzt),
            "amount_kzt": _money(amount_kzt),
        })
    return result


def totals(enriched: list[dict]) -> dict:
    """Итоги по уже пересчитанным платежам."""
    total_zec = sum((_d(p["amount_zec"]) for p in enriched), Decimal(0))
    total_kzt = sum((_d(p["amount_kzt"]) for p in enriched), Decimal(0))
    dates = [p["date"] for p in enriched]
    return {
        "count": len(enriched),
        "total_zec": float(total_zec),
        "total_kzt": _money(total_kzt),
        "date_from": min(dates) if dates else None,
        "date_to": max(dates) if dates else None,
    }


def build_report(payments: list[dict], start: date | None = None, end: date | None = None,
                 rates: RateProvider | None = None) -> dict:
    """Всё сразу: фильтр по периоду -> тенге -> итоги. Удобно звать из FastAPI."""
    enriched = enrich(filter_period(payments, start, end), rates)
    return {"payments": enriched, "totals": totals(enriched)}


def to_excel(report: dict, start: date | None = None, end: date | None = None) -> bytes:
    """Excel-файл отчёта. Возвращает байты — их можно отдать из API или записать на диск."""
    payments, tot = report["payments"], report["totals"]
    wb = Workbook()
    ws = wb.active
    ws.title = "Отчёт"

    bold = Font(bold=True)
    head_fill = PatternFill("solid", fgColor="F4B728")  # цвет Zcash
    thin = Side(style="thin", color="999999")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    p_from = (start.isoformat() if start else tot["date_from"]) or "—"
    p_to = (end.isoformat() if end else tot["date_to"]) or "—"
    ws["A1"] = "Отчёт о входящих платежах в Zcash (ZEC)"
    ws["A1"].font = Font(bold=True, size=14)
    ws["A2"] = f"Период: {p_from} — {p_to}"
    ws["A3"] = ("Курс ZEC/KZT = курс ZEC/USD (CoinGecko) × официальный курс USD/KZT "
                "Национального Банка РК на дату платежа.")
    ws["A3"].font = Font(italic=True, color="666666")

    headers = ["№", "Дата", "Сумма, ZEC", "ZEC/USD", "USD/KZT (НБ РК)",
               "Курс ZEC/KZT", "Сумма, ₸", "Назначение (memo)"]
    header_row = 5
    for col, title in enumerate(headers, start=1):
        c = ws.cell(row=header_row, column=col, value=title)
        c.font, c.fill, c.border = bold, head_fill, border
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)

    row = header_row
    for i, p in enumerate(payments, start=1):
        row += 1
        values = [i, date.fromisoformat(p["date"]), p["amount_zec"], p["zec_usd"],
                  p["usd_kzt"], p["rate_kzt"], p["amount_kzt"], p.get("memo", "")]
        for col, v in enumerate(values, start=1):
            c = ws.cell(row=row, column=col, value=v)
            c.border = border
        # memo пишет отправитель платежа: это всегда ТЕКСТ, а не формула.
        # Иначе memo вида "=HYPERLINK(...)" Excel выполнит как формулу.
        ws.cell(row=row, column=8).data_type = "s"
        ws.cell(row=row, column=2).number_format = "DD.MM.YYYY"
        ws.cell(row=row, column=3).number_format = "0.00000000"
        for col in (4, 5, 6, 7):
            ws.cell(row=row, column=col).number_format = "#,##0.00"

    total_row = row + 1
    first, last = header_row + 1, row
    ws.cell(row=total_row, column=1, value="Итого").font = bold
    ws.cell(row=total_row, column=2, value=f"{tot['count']} платеж(ей)")
    if payments:
        zec = ws.cell(row=total_row, column=3, value=f"=SUM(C{first}:C{last})")
        kzt = ws.cell(row=total_row, column=7, value=f"=SUM(G{first}:G{last})")
    else:
        zec = ws.cell(row=total_row, column=3, value=0)
        kzt = ws.cell(row=total_row, column=7, value=0)
    zec.number_format = "0.00000000"
    kzt.number_format = "#,##0.00"
    for col in range(1, len(headers) + 1):
        c = ws.cell(row=total_row, column=col)
        c.font, c.border = bold, border
        c.fill = PatternFill("solid", fgColor="FFF2CC")

    widths = [5, 12, 14, 12, 16, 14, 16, 30]
    for col, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(col)].width = w
    ws.row_dimensions[header_row].height = 30
    ws.freeze_panes = ws.cell(row=header_row + 1, column=1)

    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()
