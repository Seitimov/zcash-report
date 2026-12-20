# Прогресс: ZecLedger и тестовый кошелёк

Обновлено: 2026-12-20. Ведёт: Чингис (`backend/`).

Здесь нет ключей, seed-фраз и адресов: они не должны попадать в git.

## Что уже сделано

- [x] Разведка ZecLedger 0.2.0: команды, testnet, как передать ключ и пароль. Подробности: [zecledger_notes.md](zecledger_notes.md).
- [x] ZecLedger запускается в Docker (Linux-версия, образ `debian:bookworm-slim`). Windows-версию блокирует Smart App Control.
- [x] Собран Docker-образ **`zingo-cli:8.0.0`**: консольный кошелёк Zcash (zingolib v8.0.0) из официальных исходников. Нужен только для того, чтобы создать тестовый кошелёк и получить viewing key.
  - Dockerfile лежит в `tools/zingo/Dockerfile`. Папка `tools/` в `.gitignore`, поэтому у других участников этого файла нет.
  - Сборка идёт около 20 минут.
- [x] Создан тестовый кошелёк в **testnet**, получено 0.125 TAZ из faucet.
- [x] Viewing key, birthday и пароль для базы ZecLedger записаны в `backend/.env` (файл не попадает в git).
- [x] ZecLedger проверен на настоящем ключе: `sync`, `balance`, `history`, `wallet-report`. Платёж найден, настоящий JSON записан в [zecledger_notes.md](zecledger_notes.md#настоящий-json).

## Где что лежит

| Что | Где |
|---|---|
| Тестовый кошелёк (seed-фраза) | Docker-том **`zingo-testnet-wallet`**, файл `zingo-wallet.dat`. Не удалять и никуда не копировать |
| База ZecLedger (синхронизированный кошелёк, зашифрована) | Docker-том **`zecledger-testnet-data`**, внутри контейнера `/root/.cache/zecledger` |
| Viewing key, birthday, пароль базы | `backend/.env`: `ZEC_NETWORK`, `ZEC_VIEWING_KEY`, `ZEC_BIRTHDAY`, `ZECLEDGER_PASSPHRASE` |

Это кошелёк testnet: настоящих денег в нём нет.

Посмотреть адрес кошелька (команда не выходит в интернет):

```powershell
docker run --rm --network none -v zingo-testnet-wallet:/wallet zingo-cli:8.0.0 --chain testnet --offline --data-dir /wallet addresses
```

### Почему zingo-cli работает без интернета

zingo-cli 8 подключается к сети только через Mixnet (сеть Nym), и для этого нужна отдельная программа `nym-proxy`. В нашей сборке её нет. Нам это не мешает: адрес и viewing key вычисляются из seed-фразы на месте, а блокчейн читает ZecLedger. Поэтому zingo-cli всегда запускаем с `--offline` и `--network none`.

## Birthday height: проверено

- zingo-cli без интернета поставил birthday **4133900**. Он ниже текущей высоты testnet (около 4 765 000), так что ошибкой не был, но синхронизация шла бы через 630 тысяч лишних блоков.
- В `backend/.env` записан birthday **4765000**: это немного раньше платежа из faucet (блок 4765185). Первая синхронизация заняла 6 секунд.

## Где мы остановились

- Пункт 3 плана выполнен: ZecLedger работает с тестовым ключом, формат JSON известен.
- Пункт 4 начат: `get_payments()` в [backend/zecledger.py](../backend/zecledger.py) работает, `POST /payments` в `backend/main.py` отдаёт настоящие платежи. Проверено на тестовом ключе: платёж находится, фильтр по датам, ошибки неправильного ключа.
- База ZecLedger теперь своя у каждого ключа: Docker-том `zecledger-<сеть>-<хеш ключа>`. Старый том `zecledger-testnet-data` удалён.

## Что делать дальше

1. ✅ Решено командой: `date` по Астане (UTC+5), исходное время в новом поле `timestamp_utc`, `memo` пустая строка при отсутствии. Реализовано, формат описан в README.
   - [ ] Проверить, отдаёт ли ZecLedger memo: отправить платёж самому себе с memo «Заказ 15». Нужна `nym-proxy` для zingo-cli (см. [zecledger_notes.md](zecledger_notes.md)).
2. ✅ `get_payments()` подключён к `server.py` (с согласия команды). Адреса теперь `POST /report` и `POST /report.xlsx`, ключ в теле запроса. Проверено на тестовом ключе: тенге, итоги, Excel, ошибки; демо-режим `USE_MOCK_PAYMENTS=1`.
3. Сайт Мадины: заполнить `adapters` в `madina-frontend/src/services/api.ts` под `POST /report` и `POST /report.xlsx` и задать `VITE_API_BASE_URL`, `VITE_TRANSACTIONS_PATH=report`, `VITE_REPORT_PATH=report.xlsx`.
4. По желанию: проверить исходящий платёж (`kind: "sent"`). Для этого zingo-cli должен отправить транзакцию, а без Mixnet он не выходит в сеть.
