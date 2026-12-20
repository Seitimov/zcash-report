"""
Настоящий поиск платежей: viewing key -> ZecLedger (в Docker) -> наш формат.

Главная функция: get_payments(viewing_key, birthday=None).
Она возвращает список платежей в общем формате (см. README):
    [{"date": "2026-12-20", "timestamp_utc": "2026-12-20T08:02:40Z",
      "amount_zec": 0.125, "memo": ""}, ...]
date: дата по времени Астаны (UTC+5), timestamp_utc: исходное время блока в UTC.

Как это работает:
1. Запускаем Linux-версию ZecLedger в Docker-контейнере
   (Windows-версию блокирует Smart App Control, см. docs/zecledger_notes.md).
2. `sync`: ZecLedger скачивает блоки и ищет в них наши платежи.
   Ключ и birthday подаём через stdin, пароль базы через ZECLEDGER_PASSPHRASE.
3. `wallet-report -o /tmp/report`: ZecLedger пишет report.json, мы его читаем.
4. Оставляем только входящие платежи и переводим в наш формат.

База ZecLedger хранится в Docker-томе, свой том у каждого ключа.
Поэтому только первый запрос долгий, а следующие досинхронизируют
лишь новые блоки (меньше секунды).

БЕЗОПАСНОСТЬ: viewing key не попадает ни в командную строку, ни в логи,
ни в тексты ошибок. Docker получает его через переменную окружения.

Настройки (переменные окружения или backend/.env):
    ZECLEDGER_PASSPHRASE  пароль, которым ZecLedger шифрует свою базу (обязателен)
    ZEC_BIRTHDAY          birthday по умолчанию, если его не передали в функцию
    ZECLEDGER_DIR         папка с Linux-версией ZecLedger (по умолчанию tools/...)
    ZECLEDGER_TIMEOUT     сколько секунд ждать ZecLedger (по умолчанию 1800)
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
REPO_DIR = BACKEND_DIR.parent
DEFAULT_ZECLEDGER_DIR = (
    REPO_DIR / "tools" / "zecledger" / "linux" / "zecledger-0.2.0-x86_64-unknown-linux-gnu"
)
DOCKER_IMAGE = "debian:bookworm-slim"

# Метки, между которыми контейнер печатает report.json.
# Так мы отделяем JSON от остального вывода ZecLedger.
JSON_BEGIN = "===REPORT_JSON_BEGIN==="
JSON_END = "===REPORT_JSON_END==="

# Команды внутри контейнера. Ключ и birthday берутся из переменных окружения
# контейнера и идут в ZecLedger через stdin. Если база уже есть,
# ZecLedger их не спрашивает, и лишний ввод просто игнорируется.
CONTAINER_SCRIPT = f"""
set -e
printf '%s\\n%s\\n' "$ZEC_VIEWING_KEY" "$ZEC_BIRTHDAY" | /zl/zecledger sync "$ZEC_NET_FLAG"
/zl/zecledger wallet-report "$ZEC_NET_FLAG" -o /tmp/report </dev/null >/dev/null
echo '{JSON_BEGIN}'
cat /tmp/report.json
echo
echo '{JSON_END}'
"""

# Одновременно с одной базой ZecLedger должен работать только один процесс.
_lock = threading.Lock()


class ZecLedgerError(Exception):
    """ZecLedger не смог найти платежи. Текст ошибки можно показать пользователю."""


def load_env_file(path: Path = BACKEND_DIR / ".env") -> None:
    """Читает backend/.env в os.environ (только то, чего там ещё нет).

    Формат простой: строки ИМЯ=значение, строки с # пропускаются.
    Значения в лог не печатаем.
    """
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        name, value = line.split("=", 1)
        os.environ.setdefault(name.strip(), value.strip())


def network_of(viewing_key: str) -> str:
    """По началу ключа понимаем сеть: uviewtest... -> testnet, uview1... -> mainnet."""
    if viewing_key.startswith("uviewtest"):
        return "testnet"
    if viewing_key.startswith("uview1"):
        return "mainnet"
    raise ZecLedgerError(
        "Это не похоже на viewing key: он должен начинаться с uview1 (mainnet) "
        "или uviewtest (testnet)."
    )


def volume_name(viewing_key: str) -> str:
    """Имя Docker-тома с базой для этого ключа. В имени хеш, а не сам ключ."""
    digest = hashlib.sha256(viewing_key.encode("utf-8")).hexdigest()[:16]
    return f"zecledger-{network_of(viewing_key)}-{digest}"


def hide_secrets(text: str) -> str:
    """Прячет длинные строки (ключи, txid), чтобы их не было в логах и ошибках."""
    return re.sub(r"[A-Za-z0-9]{60,}", "<hidden>", text)


# Время Казахстана (Asia/Almaty). С 1 марта 2024 года во всём Казахстане
# единое время UTC+5 без перехода на летнее, поэтому берём фиксированное смещение:
# в Windows-Python нет встроенной базы часовых поясов, а пакет tzdata не нужен.
# До марта 2024 в Алматы было UTC+6, но такие даты нам не нужны:
# бесплатный CoinGecko всё равно отдаёт курсы только за последний год.
ALMATY = timezone(timedelta(hours=5), "Asia/Almaty")


def to_almaty(utc_text: str) -> tuple[str, str]:
    """"2026-12-20 19:30:00" (UTC от ZecLedger) -> ("2026-12-21", "2026-12-20T19:30:00Z").

    Первое: дата платежа по времени Астаны (для поля date и курса).
    Второе: исходное время в UTC, ISO 8601 (для поля timestamp_utc).
    """
    utc = datetime.fromisoformat(utc_text.strip()).replace(tzinfo=timezone.utc)
    return utc.astimezone(ALMATY).date().isoformat(), utc.strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_report(report: list[dict]) -> list[dict]:
    """report.json от ZecLedger -> наш общий формат. Только входящие платежи.

    Пример записи ZecLedger (проверено на testnet, см. docs/zecledger_notes.md):
        {"txid": "...", "height": 4765185, "date": "2026-12-20 08:02:40",
         "amount_zec": 0.125, "fee_zec": 0.0, "kind": "received"}

    Результат:
        {"date": "2026-12-20", "timestamp_utc": "2026-12-20T08:02:40Z",
         "amount_zec": 0.125, "memo": ""}

    - date ZecLedger отдаёт в UTC; мы переводим в дату по Астане (UTC+5).
    - memo: если ZecLedger его не отдал, пустая строка "".
    """
    payments = []
    for row in report:
        if row.get("kind") != "received":
            continue
        local_date, timestamp_utc = to_almaty(str(row["date"]))
        payments.append(
            {
                "date": local_date,
                "timestamp_utc": timestamp_utc,
                "amount_zec": float(row["amount_zec"]),
                "memo": str(row.get("memo") or ""),
            }
        )
    payments.sort(key=lambda p: p["timestamp_utc"])
    return payments


def _volume_exists(volume: str) -> bool:
    result = subprocess.run(["docker", "volume", "inspect", volume], capture_output=True)
    return result.returncode == 0


def _extract_json(stdout: str) -> list[dict]:
    try:
        start = stdout.index(JSON_BEGIN) + len(JSON_BEGIN)
        end = stdout.index(JSON_END, start)
        return json.loads(stdout[start:end])
    except (ValueError, json.JSONDecodeError) as e:
        raise ZecLedgerError("ZecLedger не вернул отчёт в формате JSON.") from e


def get_payments(viewing_key: str, birthday: int | None = None) -> list[dict]:
    """viewing key -> список входящих платежей в нашем формате.

    birthday: номер блока, с которого искать платежи. Нужен только при первом
    запросе с этим ключом; если не передан, берём ZEC_BIRTHDAY из .env.
    Чем ближе birthday к первому платежу, тем быстрее первая синхронизация.
    """
    load_env_file()
    viewing_key = viewing_key.strip()
    net = network_of(viewing_key)

    passphrase = os.environ.get("ZECLEDGER_PASSPHRASE", "")
    if not passphrase:
        raise ZecLedgerError("Не задан ZECLEDGER_PASSPHRASE (пароль базы ZecLedger) в backend/.env.")

    if birthday is None:
        birthday_text = os.environ.get("ZEC_BIRTHDAY", "")
        if not birthday_text.isdigit():
            raise ZecLedgerError("Не указан birthday (номер блока, с которого искать платежи).")
        birthday = int(birthday_text)

    zl_dir = Path(os.environ.get("ZECLEDGER_DIR", DEFAULT_ZECLEDGER_DIR))
    if not (zl_dir / "zecledger").exists():
        raise ZecLedgerError(f"Не найдена Linux-версия ZecLedger в папке {zl_dir}.")

    timeout = int(os.environ.get("ZECLEDGER_TIMEOUT", "1800"))

    volume = volume_name(viewing_key)

    # Секреты передаём через окружение процесса docker: в `-e ИМЯ` без значения
    # docker сам берёт значение из окружения. Так ключа нет в командной строке.
    env = os.environ.copy()
    env["ZEC_VIEWING_KEY"] = viewing_key
    env["ZEC_BIRTHDAY"] = str(birthday)
    env["ZEC_NET_FLAG"] = f"--{net}"

    cmd = [
        "docker", "run", "--rm", "-i",
        "-e", "ZEC_VIEWING_KEY",
        "-e", "ZEC_BIRTHDAY",
        "-e", "ZEC_NET_FLAG",
        "-e", "ZECLEDGER_PASSPHRASE",
        "-v", f"{zl_dir}:/zl:ro",
        "-v", f"{volume}:/root/.cache/zecledger",  # если тома нет, docker создаст его сам
        DOCKER_IMAGE,
        "sh", "-c", CONTAINER_SCRIPT,
    ]

    with _lock:
        is_new_volume = not _volume_exists(volume)
        try:
            result = subprocess.run(
                cmd,
                env=env,
                stdin=subprocess.DEVNULL,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=timeout,
            )
        except FileNotFoundError as e:
            raise ZecLedgerError("Не найдена программа docker. Docker Desktop запущен?") from e
        except subprocess.TimeoutExpired as e:
            raise ZecLedgerError(
                f"ZecLedger не успел за {timeout} секунд. Первая синхронизация бывает долгой: "
                "попробуйте ещё раз или укажите birthday ближе к первому платежу."
            ) from e

        # Неправильный ключ: не оставляем после него пустой том.
        if result.returncode != 0 and is_new_volume:
            subprocess.run(["docker", "volume", "rm", volume], capture_output=True)

    if result.returncode != 0:
        # Последние строки вывода помогают понять причину; секреты прячем.
        tail = hide_secrets((result.stderr or result.stdout).strip())[-800:]
        raise ZecLedgerError(f"ZecLedger завершился с ошибкой (код {result.returncode}): {tail}")

    return parse_report(_extract_json(result.stdout))


if __name__ == "__main__":
    # Ручная проверка на ключе из backend/.env:
    #     venv\Scripts\python zecledger.py
    # Печатает только платежи, ключ не печатает.
    load_env_file()
    key = os.environ.get("ZEC_VIEWING_KEY", "")
    if not key:
        raise SystemExit("В backend/.env нет ZEC_VIEWING_KEY")
    for p in get_payments(key):
        print(p)
