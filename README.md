# Zcash-отчёт для бухгалтера

Проект для хакатона **Zcash Build Weekend**, категория I «Платежи, финансы и коммерция».

## О проекте

Сайт для бухгалтера. Пользователь вставляет **viewing key** своего Zcash-кошелька и получает отчёт:

- список всех входящих платежей;
- сумму каждого платежа в тенге по курсу на дату платежа;
- итог за выбранный период;
- выгрузку в Excel.

**Viewing key даёт только просмотр.** С ним нельзя потратить деньги, поэтому бухгалтеру можно его передать без риска для средств.

Платежи ищет готовая программа [ZecLedger](https://github.com/vancube2/zecledger). Мы вызываем её из Python и сами на Rust ничего не пишем. Подробности: [docs/zecledger_notes.md](docs/zecledger_notes.md).

## Как устроено

```
Сайт (frontend/)  →  API  →  ZecLedger (в Docker)  →  блокчейн Zcash
                      ↓
         пересчёт в тенге + Excel (report.py, rates.py)
```

## Команда

| Кто     | Где                                                          | Что делает                         |
|---------|--------------------------------------------------------------|------------------------------------|
| Чингис  | `backend/`                                                   | ZecLedger + Python + FastAPI (API) |
| Жасулан | `report.py`, `rates.py`, `server.py`, `demo.py` (пока в корне) | пересчёт в тенге и выгрузка в Excel |
| Мадина  | `frontend/`                                                  | сайт и презентация                 |

> Файлы Жасулана пока лежат в корне репозитория. Переносить ли их в `report/`, решаем вместе.

## Формат данных (общий для всех)

Не менять без согласования с командой. Примеры: [docs/sample_payments.json](docs/sample_payments.json) и [mock_payments.json](mock_payments.json).

Список платежей. Каждый платёж выглядит так:

```json
{"date": "2026-12-19", "amount_zec": 0.5, "memo": "Заказ 15"}
```

- `date`: дата платежа в формате `ГГГГ-ММ-ДД`;
- `amount_zec`: сумма в ZEC (число);
- `memo`: текстовая заметка к платежу (может быть пустой строкой).

После пересчёта (`report.py`) у каждого платежа появляются:

- `rate_kzt`: курс 1 ZEC в тенге на дату платежа;
- `amount_kzt`: сумма в тенге;
- `zec_usd`, `usd_kzt`: из чего посчитан курс (для прозрачности).

## API

Сейчас в репозитории два API. `server.py` пока работает на выдуманных платежах, `backend/main.py` уже на настоящих:

| Файл | Адреса | Что отдаёт |
|---|---|---|
| `server.py` (Жасулан) | `GET /report`, `GET /report.xlsx` | платежи с тенге, итоги, Excel |
| `backend/main.py` (Чингис) | `POST /payments` | только платежи в ZEC, **настоящие** (через ZecLedger) |

Дальше они объединятся: настоящий `get_payments()` из `backend/` (вызов ZecLedger) подключится к адресам `/report` и `/report.xlsx`.

## Как запустить

Нужен Python 3.11 или новее.

### Пересчёт в тенге и Excel (Жасулан)

Из корня репозитория:

```powershell
python -m venv venv
venv\Scripts\python -m pip install -r requirements.txt
venv\Scripts\python demo.py
venv\Scripts\python demo.py --from 2026-12-05 --to 2026-12-16
venv\Scripts\python demo.py --offline    # без интернета, фиксированный курс
```

Временный сервер для сайта:

```powershell
venv\Scripts\python -m uvicorn server:app --reload --port 8000
```

Документация с кнопкой «попробовать»: http://localhost:8000/docs

### Backend (Чингис)

Нужны запущенный Docker Desktop и Linux-версия ZecLedger в `tools/zecledger/linux/` (см. [docs/zecledger_notes.md](docs/zecledger_notes.md)).

```powershell
cd backend
copy .env.example .env      # затем впишите свой пароль в .env
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```

API откроется на http://127.0.0.1:8000, документация на http://127.0.0.1:8000/docs.

`POST /payments` принимает `{"viewing_key": "...", "date_from": "ГГГГ-ММ-ДД", "date_to": "ГГГГ-ММ-ДД", "birthday": 4765000}` (`birthday` необязателен) и отдаёт входящие платежи в общем формате. Первый запрос с новым ключом синхронизирует кошелёк и может быть долгим; следующие занимают несколько секунд. Пока что `date` в UTC, а `memo` всегда пустой: ZecLedger его не отдаёт.

Оба сервера по умолчанию используют порт 8000. Чтобы запустить их одновременно, одному из них укажите другой порт: `--port 8001`.

### ZecLedger

Работает через Docker (Linux-версия): на Windows с включённым Smart App Control файл `zecledger.exe` блокируется. Подробности: [docs/zecledger_notes.md](docs/zecledger_notes.md).

### Frontend

Инструкции появятся по мере готовности.

## Курсы валют

**Курс:** ZEC/KZT = ZEC/USD (CoinGecko) × USD/KZT (официальный курс Нацбанка РК).
У CoinGecko нет тенге, поэтому считаем через доллар. Курсы кэшируются в `rates_cache.json` (файл не попадает в git).

Ограничения:

- Бесплатный CoinGecko отдаёт историю только за последний год и примерно 10–30 запросов в минуту.
  Если упрёмся в лимит, получим бесплатный demo-ключ и зададим `COINGECKO_API_KEY`.
- Курс CoinGecko берётся на 00:00 UTC даты платежа.
- В выходные у Нацбанка берётся курс последнего рабочего дня.

## Безопасность

- **Никогда не коммитьте** настоящие viewing key, seed-фразы и API-ключи.
- Секреты храним только в файле `.env`, а он уже добавлен в `.gitignore`.
- Для разработки используем **testnet**-кошельки, где нет настоящих денег.
