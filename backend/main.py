"""
API для Zcash-отчёта.

Пока это ЗАГЛУШКА: вместо настоящего поиска платежей через ZecLedger
отдаём выдуманные платежи из docs/sample_payments.json.

Запуск (из папки backend, с активированным venv):
    uvicorn main:app --reload
"""

import json
from datetime import date
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Путь к файлу с примерами. Считаем его от места, где лежит этот файл,
# чтобы всё работало, из какой бы папки ни запустили сервер.
SAMPLE_FILE = Path(__file__).resolve().parent.parent / "docs" / "sample_payments.json"

app = FastAPI(title="Zcash-отчёт для бухгалтера")

# CORS: разрешаем сайту Мадины (он откроется на другом адресе/порту)
# обращаться к нашему API из браузера. Для хакатона разрешаем всем;
# перед настоящим запуском стоит вписать сюда конкретный адрес сайта.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class PaymentsRequest(BaseModel):
    """Что присылает сайт. FastAPI сам проверит, что даты в формате ГГГГ-ММ-ДД."""

    viewing_key: str
    date_from: date
    date_to: date


class Payment(BaseModel):
    """Один платёж в нашем общем формате (см. README)."""

    date: date
    amount_zec: float
    memo: str


def load_sample_payments() -> list[dict]:
    with open(SAMPLE_FILE, encoding="utf-8") as f:
        return json.load(f)


@app.get("/")
def health():
    """Простая проверка, что сервер жив."""
    return {"status": "ok"}


@app.post("/payments", response_model=list[Payment])
def payments(req: PaymentsRequest):
    if not req.viewing_key.strip():
        raise HTTPException(status_code=400, detail="viewing_key пустой")
    if req.date_from > req.date_to:
        raise HTTPException(status_code=400, detail="date_from позже, чем date_to")

    # ВАЖНО: viewing key никуда не печатаем и не сохраняем.

    # Заглушка: берём примеры и оставляем только платежи внутри периода.
    result = []
    for p in load_sample_payments():
        d = date.fromisoformat(p["date"])
        if req.date_from <= d <= req.date_to:
            result.append(p)
    return result
