"""Временный бэкенд, чтобы Мадина делала сайт, не дожидаясь Чингиса.

Адреса те же, что будут в настоящем бэкенде. Платежи пока выдуманные
(mock_payments.json), а курсы и тенге — настоящие.

Когда Чингис закончит, он меняет только get_payments(): вместо чтения
mock_payments.json — свой вызов ZecLedger по viewing key. Сайт менять не нужно.

Запуск:
    venv\\Scripts\\python -m uvicorn server:app --reload --port 8000
Документация и кнопки «попробовать»: http://localhost:8000/docs
"""

import json
from datetime import date
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

from rates import RateError
from report import build_report, to_excel

MOCK_FILE = Path(__file__).with_name("mock_payments.json")
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

app = FastAPI(title="Zcash → тенге для бухгалтера (временный бэкенд)")

# Сайт Мадины может открываться с другого адреса (другой порт, файл) — разрешаем.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def get_payments(key: str) -> list[dict]:
    """ЗАГЛУШКА. Чингис заменит на: viewing key -> список платежей из ZecLedger."""
    return json.loads(MOCK_FILE.read_text(encoding="utf-8"))


def _make_report(key: str, start: date | None, end: date | None) -> dict:
    key = key.strip()
    if not key:
        raise HTTPException(400, "Вставьте viewing key")
    if start and end and start > end:
        raise HTTPException(400, "Дата «с» позже даты «по»")
    try:
        return build_report(get_payments(key), start, end)
    except RateError as e:
        raise HTTPException(502, f"Не удалось получить курс: {e}") from e


@app.get("/")
def health():
    return {"status": "ok", "mock": True, "docs": "/docs"}


@app.get("/report")
def report(key: str = Query(..., description="Viewing key"),
           start: date | None = Query(None, description="С даты, ГГГГ-ММ-ДД"),
           end: date | None = Query(None, description="По дату, ГГГГ-ММ-ДД")):
    """Таблица для сайта: {"payments": [...], "totals": {...}}."""
    return _make_report(key, start, end)


@app.get("/report.xlsx")
def report_xlsx(key: str = Query(..., description="Viewing key"),
                start: date | None = None, end: date | None = None):
    """Тот же отчёт файлом Excel — для кнопки «Скачать Excel»."""
    data = to_excel(_make_report(key, start, end), start, end)
    return Response(data, media_type=XLSX,
                    headers={"Content-Disposition": 'attachment; filename="zec-report.xlsx"'})
