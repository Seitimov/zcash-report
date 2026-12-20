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
{"date": "2026-12-19", "timestamp_utc": "2026-12-19T12:30:00Z", "amount_zec": 0.5, "memo": "Заказ 15"}
```

- `date`: дата платежа **по времени Астаны** (Asia/Almaty, UTC+5) в формате `ГГГГ-ММ-ДД`. По этой дате берётся курс и фильтруется период;
- `timestamp_utc`: исходное время блока в UTC, ISO 8601 с `Z` на конце. Для сортировки и проверки;
- `amount_zec`: сумма в ZEC (число);
- `memo`: текстовая заметка к платежу; если её нет, пустая строка `""`.

Пример: платёж в `2026-12-03T20:15:00Z` по UTC это уже 4 декабря, 01:15 по Астане, поэтому `date` = `2026-12-04`.

> Изменено 2026-12-20 по решению команды: `date` теперь по Астане (раньше по UTC), добавлено поле `timestamp_utc`.

После пересчёта (`report.py`) у каждого платежа появляются:

- `rate_kzt`: курс 1 ZEC в тенге на дату платежа;
- `amount_kzt`: сумма в тенге;
- `zec_usd`, `usd_kzt`: из чего посчитан курс (для прозрачности).

## API

**Основной API для сайта: `server.py`.** Платежи берутся из ZecLedger (`backend/zecledger.py`), тенге и Excel считает `report.py`.

| Адрес | Что отдаёт |
|---|---|
| `POST /report` | `{"payments": [...], "totals": {...}}`: платежи с тенге и итоги |
| `POST /report.xlsx` | тот же отчёт файлом Excel |
| `POST /export.xlsx` | Excel из уже полученных строк `{"start", "end", "payments": [{"date", "amount_zec", "memo"}]}`, **без ключа**: курсы и тенге сервер считает заново. Этим адресом пользуется сайт |

Memo в Excel всегда записывается как текст, а не как формула: memo пишет отправитель платежа.

Тело запроса у `/report` и `/report.xlsx` одинаковое (JSON):

```json
{"viewing_key": "uviewtest1...", "start": "2026-12-01", "end": "2026-12-31", "birthday": 4765000}
```

- `start`, `end`, `birthday` необязательны. `birthday` нужен только при первом запросе с новым ключом; без него берётся `ZEC_BIRTHDAY` из `backend/.env`.
- ⚠️ Раньше адреса были `GET /report?key=...`. Мы перешли на POST: ключ в адресе попадает в логи сервера и историю браузера.
- Ошибки: `400` (неправильный ключ или даты), `502` (ZecLedger или курс недоступны); текст в поле `detail`.
- Первый запрос с новым ключом синхронизирует кошелёк и может быть долгим; следующие занимают несколько секунд.
- `date` по Астане, `timestamp_utc` в UTC (см. «Формат данных»). `memo` пока всегда пустой: ZecLedger 0.2.0 не отдаёт его в отчёте.

`backend/main.py` (`POST /payments`, только платежи в ZEC без тенге) остался для отладки ZecLedger.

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

Сервер для сайта (нужны Docker Desktop и настройки в `backend/.env`, см. раздел Backend ниже):

```powershell
venv\Scripts\python -m uvicorn server:app --reload --port 8000
```

Демо без Docker и ZecLedger: платежи из `mock_payments.json`, ключ любой, курсы настоящие.

```powershell
$env:USE_MOCK_PAYMENTS="1"; venv\Scripts\python -m uvicorn server:app --reload --port 8000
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
