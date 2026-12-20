"""
API для Zcash-отчёта.

POST /payments: по viewing key находит входящие платежи через ZecLedger
(см. zecledger.py) и отдаёт их в общем формате (см. README).

Перед запуском нужен файл backend/.env с ZECLEDGER_PASSPHRASE
(и, по желанию, ZEC_BIRTHDAY), а также запущенный Docker Desktop.

Запуск (из папки backend, с активированным venv):
    uvicorn main:app --reload
"""

from datetime import date

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from zecledger import ZecLedgerError, get_payments, network_of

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
    # Номер блока, с которого искать платежи. Нужен только при первом запросе
    # с этим ключом. Если не указан, берём ZEC_BIRTHDAY из backend/.env.
    birthday: int | None = None


class Payment(BaseModel):
    """Один платёж в нашем общем формате (см. README)."""

    date: date           # дата по времени Астаны (UTC+5)
    timestamp_utc: str   # исходное время блока в UTC, например "2026-12-20T08:02:40Z"
    amount_zec: float
    memo: str            # "" если memo нет


@app.get("/")
def health():
    """Простая проверка, что сервер жив."""
    return {"status": "ok"}


@app.post("/payments", response_model=list[Payment])
def payments(req: PaymentsRequest):
    key = req.viewing_key.strip()
    if not key:
        raise HTTPException(status_code=400, detail="viewing_key пустой")
    if req.date_from > req.date_to:
        raise HTTPException(status_code=400, detail="date_from позже, чем date_to")

    # ВАЖНО: viewing key никуда не печатаем и не сохраняем (кроме зашифрованной базы ZecLedger).
    try:
        network_of(key)  # неправильное начало ключа: ошибка пользователя, код 400
    except ZecLedgerError as e:
        raise HTTPException(status_code=400, detail=str(e)) from e

    try:
        all_payments = get_payments(key, req.birthday)
    except ZecLedgerError as e:
        raise HTTPException(status_code=502, detail=str(e)) from e

    # У ZecLedger нет фильтра по датам, поэтому фильтруем сами.
    return [
        p for p in all_payments
        if req.date_from <= date.fromisoformat(p["date"]) <= req.date_to
    ]
