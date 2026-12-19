# Тенге и Excel (часть Жасулана)

Берёт список платежей ZEC, переводит каждый в тенге по курсу на дату платежа,
считает итоги и делает Excel для бухгалтера.

**Курс:** ZEC/KZT = ZEC/USD (CoinGecko) × USD/KZT (официальный курс Нацбанка РК).
У CoinGecko нет тенге, поэтому через доллар. Курсы кэшируются в `rates_cache.json`.

## Запуск

```
python -m venv venv
venv\Scripts\python -m pip install -r requirements.txt
venv\Scripts\python demo.py
venv\Scripts\python demo.py --from 2026-12-05 --to 2026-12-16
venv\Scripts\python demo.py --offline    # без интернета, фиксированный курс
```

## Формат данных

Вход (от бэкенда Чингиса):
```json
{"date": "2026-12-19", "amount_zec": 0.5, "memo": "Заказ 15"}
```
Выход — тот же объект плюс `rate_kzt`, `amount_kzt` (и `zec_usd`, `usd_kzt` — из чего посчитан курс).

## Как подключить в FastAPI (для Чингиса)

```python
from datetime import date
from fastapi import FastAPI
from fastapi.responses import Response
from report import build_report, to_excel

app = FastAPI()

@app.get("/report")
def report(key: str, start: date | None = None, end: date | None = None):
    payments = get_payments(key)            # функция Чингиса: ключ -> список платежей
    return build_report(payments, start, end)

@app.get("/report.xlsx")
def report_xlsx(key: str, start: date | None = None, end: date | None = None):
    data = to_excel(build_report(get_payments(key), start, end), start, end)
    return Response(data, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": 'attachment; filename="report.xlsx"'})
```

## Ограничения

- Бесплатный CoinGecko отдаёт историю только за последний год и ~10–30 запросов в минуту.
  Если упрёмся — получить бесплатный demo-ключ и задать `COINGECKO_API_KEY`.
- Курс CoinGecko — на 00:00 UTC даты платежа.
- В выходные у Нацбанка берётся курс последнего рабочего дня.
