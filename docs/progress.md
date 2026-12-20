# Прогресс: ZecLedger и тестовый кошелёк

Обновлено: 2026-12-20. Ведёт: Чингис (`backend/`).

Здесь нет ключей, seed-фраз и адресов: они не должны попадать в git.

## Что уже сделано

- [x] Разведка ZecLedger 0.2.0: команды, testnet, как передать ключ и пароль. Подробности: [zecledger_notes.md](zecledger_notes.md).
- [x] ZecLedger запускается в Docker (Linux-версия, образ `debian:bookworm-slim`). Windows-версию блокирует Smart App Control.
- [x] Собраны Docker-образы консольного кошелька zingo-cli из официальных исходников zingolib:
  - **`zingo-cli:9.0.0-rc.0-nym`**: основной. Версия 9 (кандидат в релиз) плюс `nym-proxy`, чтобы выходить в сеть через Mixnet;
  - `zingo-cli:8.0.0` и `zingo-cli:8.0.0-nym`: старые. Версия 8 не знает сетевое обновление **NU8** (testnet уже на нём, ошибка `invalid consensus branch id 0x42e13092`) и синхронизироваться не может.
  - Dockerfile лежит в `tools/zingo/Dockerfile`, версия задаётся параметрами: `--build-arg ZINGO_TAG=zingolib_v9.0.0-rc.0 --build-arg ZINGO_PKG=zingolib-cli`. Папка `tools/` в `.gitignore`, поэтому у других участников этого файла нет.
- [x] Отправлен платёж самому себе с memo «Заказ 15»: memo в блокчейне есть, а ZecLedger 0.2.0 его не отдаёт. Подробности: [zecledger_notes.md](zecledger_notes.md#проверка-memo-2026-12-20-zecledger-020-memo-не-отдаёт).
- [x] Создан тестовый кошелёк в **testnet**, получено 0.125 TAZ из faucet.
- [x] Viewing key, birthday и пароль для базы ZecLedger записаны в `backend/.env` (файл не попадает в git).
- [x] ZecLedger проверен на настоящем ключе: `sync`, `balance`, `history`, `wallet-report`. Платёж найден, настоящий JSON записан в [zecledger_notes.md](zecledger_notes.md#настоящий-json).

## Где что лежит

| Что | Где |
|---|---|
| Тестовый кошелёк (seed-фраза) | Docker-том **`zingo-testnet-wallet`**. Рабочая копия: `/restored/zingo-wallet.dat` (тот же seed, birthday 4765000, синхронизирована). Исходная, с birthday 4133900: `/zingo-wallet.dat`. Не удалять и никуда не копировать |
| База ZecLedger (синхронизированный кошелёк, зашифрована) | Docker-том `zecledger-testnet-<хеш ключа>` (свой у каждого ключа), внутри контейнера `/root/.cache/zecledger` |
| Viewing key, birthday, пароль базы | `backend/.env`: `ZEC_NETWORK`, `ZEC_VIEWING_KEY`, `ZEC_BIRTHDAY`, `ZECLEDGER_PASSPHRASE` |

Это кошелёк testnet: настоящих денег в нём нет.

Посмотреть адрес кошелька (команда не выходит в интернет):

```powershell
docker run --rm --network none -v zingo-testnet-wallet:/wallet zingo-cli:9.0.0-rc.0-nym --chain testnet --offline --data-dir /wallet/restored addresses
```

### zingo-cli и сеть

zingo-cli 8 и 9 выходят в сеть только через Mixnet (сеть Nym), для этого нужна программа `nym-proxy`. Она есть в образе `zingo-cli:9.0.0-rc.0-nym`.

- Для адреса и viewing key сеть не нужна: запускаем с `--offline` и `--network none`.
- Чтобы синхронизироваться или отправить платёж, запускаем с `--server https://testnet.zec.rocks:443`. Через Mixnet всё медленно: 860 блоков синхронизировались примерно 15–40 минут.
- ⚠️ Флаг `--waitsync` не завершается: кошелёк продолжает следить за новыми блоками. Прогресс лучше смотреть в интерактивном режиме командой `sync status`.
- Отправка в версии 9 идёт в два шага: `send '[{"address":"...","amount":<zatoshi>,"memo":"..."}]'`, затем `confirm`.

## Birthday height: проверено

- zingo-cli без интернета поставил birthday **4133900**. Он ниже текущей высоты testnet (около 4 765 000), так что ошибкой не был, но синхронизация шла бы через 630 тысяч лишних блоков.
- В `backend/.env` записан birthday **4765000**: это немного раньше платежа из faucet (блок 4765185). Первая синхронизация заняла 6 секунд.

## Где мы остановились

- Пункт 3 плана выполнен: ZecLedger работает с тестовым ключом, формат JSON известен.
- Пункт 4 начат: `get_payments()` в [backend/zecledger.py](../backend/zecledger.py) работает, `POST /payments` в `backend/main.py` отдаёт настоящие платежи. Проверено на тестовом ключе: платёж находится, фильтр по датам, ошибки неправильного ключа.
- База ZecLedger теперь своя у каждого ключа: Docker-том `zecledger-<сеть>-<хеш ключа>`. Старый том `zecledger-testnet-data` удалён.

## Что делать дальше

1. ✅ Решено командой: `date` по Астане (UTC+5), исходное время в новом поле `timestamp_utc`, `memo` пустая строка при отсутствии. Реализовано, формат описан в README.
   - [x] Проверено: ZecLedger 0.2.0 memo не отдаёт. **Решение команды (2026-12-20): `memo` оставляем пустой строкой `""`.** Другие варианты (чтение из базы ZecLedger, просьба автору) записаны в [zecledger_notes.md](zecledger_notes.md) на будущее.
2. ✅ `get_payments()` подключён к `server.py` (с согласия команды). Адреса теперь `POST /report` и `POST /report.xlsx`, ключ в теле запроса. Проверено на тестовом ключе: тенге, итоги, Excel, ошибки; демо-режим `USE_MOCK_PAYMENTS=1`.
3. ✅ Сайт Мадины подключён к API: адаптеры в `madina-frontend/src/services/api.ts`, Excel через новый `POST /export.xlsx` (без ключа). Проверено в Chrome на testnet-ключе: подключение, обзор (39 351,1 ₸, 0.125 ZEC, 1 платёж), экспорт. Тесты Мадины (unit и браузерный) проходят. Заодно исправлено: memo в Excel теперь текст, а не формула (`report.py`).
   - Ограничение: на сайте нет поля birthday, сервер берёт `ZEC_BIRTHDAY` из `backend/.env`. Для чужого кошелька первая синхронизация может не найти ранние платежи.
4. ✅ Исходящий платёж проверен: `kind: "sent"`, сумма отрицательная. `parse_report` такие платежи пропускает.
