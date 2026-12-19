"""Исторический курс ZEC к тенге.

ZEC -> USD берём у CoinGecko (у него нет тенге),
USD -> KZT — официальный курс Нацбанка РК на ту же дату.
ZEC/KZT = ZEC/USD * USD/KZT.

Курсы кэшируются в rates_cache.json, чтобы не дёргать API повторно
(у бесплатного CoinGecko маленький лимит запросов).
"""

from __future__ import annotations

import json
import os
import time
import xml.etree.ElementTree as ET
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

import requests

CACHE_FILE = Path(__file__).with_name("rates_cache.json")
COINGECKO_URL = "https://api.coingecko.com/api/v3/coins/zcash/history"
NBK_URL = "https://nationalbank.kz/rss/get_rates.cfm"

# Курсы для режима offline (если на демо пропал интернет). Примерные значения.
OFFLINE_ZEC_USD = Decimal("656.00")
OFFLINE_USD_KZT = Decimal("464.00")


class RateError(Exception):
    """Не удалось получить курс."""


class RateProvider:
    def __init__(self, offline: bool = False, cache_file: Path = CACHE_FILE):
        self.offline = offline
        self.cache_file = cache_file
        self.api_key = os.environ.get("COINGECKO_API_KEY")  # необязательно
        self._cache: dict[str, str] = {}
        if cache_file.exists():
            try:
                self._cache = json.loads(cache_file.read_text(encoding="utf-8"))
            except json.JSONDecodeError:
                self._cache = {}

    # ---------- публичное ----------

    def zec_kzt(self, day: date) -> tuple[Decimal, Decimal, Decimal]:
        """Возвращает (zec_usd, usd_kzt, zec_kzt) на дату."""
        zec_usd = self.zec_usd(day)
        usd_kzt = self.usd_kzt(day)
        return zec_usd, usd_kzt, zec_usd * usd_kzt

    def zec_usd(self, day: date) -> Decimal:
        if self.offline:
            return OFFLINE_ZEC_USD
        return self._cached(f"zec_usd:{day.isoformat()}", lambda: self._fetch_zec_usd(day))

    def usd_kzt(self, day: date) -> Decimal:
        if self.offline:
            return OFFLINE_USD_KZT
        return self._cached(f"usd_kzt:{day.isoformat()}", lambda: self._fetch_usd_kzt(day))

    # ---------- кэш ----------

    def _cached(self, key: str, fetch) -> Decimal:
        if key in self._cache:
            return Decimal(self._cache[key])
        value = fetch()
        self._cache[key] = str(value)
        self.cache_file.write_text(json.dumps(self._cache, indent=2), encoding="utf-8")
        return value

    # ---------- источники ----------

    def _fetch_zec_usd(self, day: date) -> Decimal:
        headers = {"x-cg-demo-api-key": self.api_key} if self.api_key else {}
        params = {"date": day.strftime("%d-%m-%Y"), "localization": "false"}
        for attempt in range(4):
            resp = requests.get(COINGECKO_URL, params=params, headers=headers, timeout=20)
            if resp.status_code == 429:  # лимит запросов: ждём и пробуем снова
                time.sleep(15 * (attempt + 1))
                continue
            if resp.status_code in (401, 403):
                raise RateError(
                    f"CoinGecko не дал курс за {day} (код {resp.status_code}). "
                    "Бесплатный тариф отдаёт историю только за последний год; "
                    "можно задать COINGECKO_API_KEY."
                )
            resp.raise_for_status()
            try:
                return Decimal(str(resp.json()["market_data"]["current_price"]["usd"]))
            except KeyError:
                raise RateError(f"У CoinGecko нет курса ZEC за {day}") from None
        raise RateError("CoinGecko: превышен лимит запросов, попробуйте позже")

    def _fetch_usd_kzt(self, day: date) -> Decimal:
        # В выходные и праздники курса может не быть — берём последний рабочий день.
        for back in range(8):
            d = day - timedelta(days=back)
            resp = requests.get(NBK_URL, params={"fdate": d.strftime("%d.%m.%Y")}, timeout=20)
            resp.raise_for_status()
            root = ET.fromstring(resp.content)
            for item in root.iter("item"):
                if item.findtext("title") == "USD":
                    rate = Decimal(item.findtext("description"))
                    quant = Decimal(item.findtext("quant") or "1")
                    return rate / quant
        raise RateError(f"У Нацбанка нет курса USD за неделю до {day}")
