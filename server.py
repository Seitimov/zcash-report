"""Бэкенд для сайта: viewing key -> платежи из ZecLedger -> тенге, итоги, Excel.

Платежи ищет ZecLedger в Docker (backend/zecledger.py), курсы и тенге
считает report.py + rates.py.

Viewing key принимаем только в ТЕЛЕ POST-запроса, а не в адресе (?key=...):
адрес попадает в логи сервера и историю браузера, тело запроса туда не пишется.

Демо без Docker и ZecLedger: задайте USE_MOCK_PAYMENTS=1, и платежи
будут браться из mock_payments.json (курсы при этом настоящие).

Запуск (из корня репозитория):
    python -m uvicorn server:app --reload --port 8000
    $env:USE_MOCK_PAYMENTS="1"; python -m uvicorn server:app --port 8000   # демо
Документация и кнопки «попробовать»: http://localhost:8000/docs
Настройки ZecLedger: backend/.env (см. backend/.env.example).
"""

import json
import os
from datetime import date
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

from backend.zecledger import ZecLedgerError, get_payments as zecledger_payments, network_of
from rates import RateError
from report import build_report, to_excel

MOCK_FILE = Path(__file__).with_name("mock_payments.json")
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

app = FastAPI(title="Zcash → тенге для бухгалтера")

# Сайт Мадины может открываться с другого адреса (другой порт, файл) — разрешаем.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def use_mock() -> bool:
    return os.environ.get("USE_MOCK_PAYMENTS") == "1"


class ReportRequest(BaseModel):
    """Что присылает сайт. Даты FastAPI проверяет сам (формат ГГГГ-ММ-ДД)."""

    viewing_key: str = Field(description="Viewing key: uview1... (mainnet) или uviewtest... (testnet)")
    start: date | None = Field(None, description="С даты, ГГГГ-ММ-ДД")
    end: date | None = Field(None, description="По дату, ГГГГ-ММ-ДД")
    birthday: int | None = Field(
        None,
        description="Номер блока, с которого искать платежи. Нужен только при первом "
                    "запросе с этим ключом; без него берётся ZEC_BIRTHDAY из backend/.env",
    )


def get_payments(key: str, birthday: int | None = None) -> list[dict]:
    """viewing key -> список входящих платежей {"date", "amount_zec", "memo"}."""
    if use_mock():
        return json.loads(MOCK_FILE.read_text(encoding="utf-8"))
    try:
        network_of(key)  # неправильное начало ключа: ошибка пользователя
    except ZecLedgerError as e:
        raise HTTPException(400, str(e)) from e
    try:
        return zecledger_payments(key, birthday)
    except ZecLedgerError as e:
        raise HTTPException(502, f"Не удалось получить платежи: {e}") from e


def _make_report(req: ReportRequest) -> dict:
    # ВАЖНО: viewing key никуда не печатаем и не сохраняем.
    key = req.viewing_key.strip()
    if not key:
        raise HTTPException(400, "Вставьте viewing key")
    if req.start and req.end and req.start > req.end:
        raise HTTPException(400, "Дата «с» позже даты «по»")
    payments = get_payments(key, req.birthday)
    try:
        return build_report(payments, req.start, req.end)
    except RateError as e:
        raise HTTPException(502, f"Не удалось получить курс: {e}") from e


@app.get("/")
def health():
    return {"status": "ok", "mock": use_mock(), "docs": "/docs"}


@app.post("/report")
def report(req: ReportRequest):
    """Таблица для сайта: {"payments": [...], "totals": {...}}."""
    return _make_report(req)


@app.post("/report.xlsx")
def report_xlsx(req: ReportRequest):
    """Тот же отчёт файлом Excel — для кнопки «Скачать Excel»."""
    return _xlsx(to_excel(_make_report(req), req.start, req.end))


class ExportRow(BaseModel):
    date: date
    amount_zec: float = Field(gt=0)
    memo: str = ""


class ExportRequest(BaseModel):
    """Excel из строк, которые сайт уже получил от /report. Ключ второй раз не нужен."""

    start: date | None = None
    end: date | None = None
    payments: list[ExportRow] = Field(max_length=10_000)


@app.post("/export.xlsx")
def export_xlsx(req: ExportRequest):
    """Excel для сайта без повторной передачи viewing key.

    Сайт присылает дату, сумму ZEC и memo каждой строки. Курсы и тенге
    сервер считает заново (report.py), чтобы суммы в Excel не зависели от браузера.
    """
    if req.start and req.end and req.start > req.end:
        raise HTTPException(400, "Дата «с» позже даты «по»")
    payments = [{"date": p.date.isoformat(), "amount_zec": p.amount_zec, "memo": p.memo}
                for p in req.payments]
    try:
        report = build_report(payments, req.start, req.end)
    except RateError as e:
        raise HTTPException(502, f"Не удалось получить курс: {e}") from e
    return _xlsx(to_excel(report, req.start, req.end))


def _xlsx(data: bytes) -> Response:
    return Response(data, media_type=XLSX,
                    headers={"Content-Disposition": 'attachment; filename="zec-report.xlsx"'})
