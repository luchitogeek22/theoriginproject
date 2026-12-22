"""Hubble, JWST and Roman coverage of a sky position, from the MAST archive (STScI).

All three missions publish through MAST. This module answers "did this telescope observe here,
with which instrument and filters, when, and can I download it yet" for a cone on the sky and
links back to MAST; it never downloads science files. Everything comes from the live archive:
a mission with no rows is reported as having no observations, never filled in.
"""

import json
from collections import defaultdict
from typing import Any

import httpx

from app.config import get_settings
from app.services.catalogs import CatalogUnavailable
from app.services.store import cache_get_json, cache_set_json

MAST_API = "https://mast.stsci.edu/api/v0/invoke"
MAST_PORTAL = "https://mast.stsci.edu/portal/Mashup/Clients/Mast/Portal.html"
MISSION_KEYS = ("HST", "JWST", "ROMAN")
MAX_ROWS = 1000
RECENT_LIMIT = 12
FILTERS_PER_INSTRUMENT = 10
COLUMNS = ",".join(
    [
        "obs_collection", "instrument_name", "filters", "target_name", "obs_id",
        "t_min", "t_max", "t_exptime", "em_min", "em_max", "dataRights",
        "proposal_id", "intentType", "dataproduct_type", "jpegURL", "t_obs_release",
    ]
)
# Guide-star sensors and calibration frames are not science coverage of the target.
NON_SCIENCE_INSTRUMENTS = ("FGS",)


def _mjd_to_date(value: Any) -> str | None:
    if value in (None, ""):
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    if number <= 0:
        return None
    from astropy.time import Time  # type: ignore[import-untyped]

    return str(Time(number, format="mjd").to_value("iso", "date"))


def _number(value: Any) -> float | None:
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return number if number == number else None  # drop NaN


def _is_science(row: dict[str, Any]) -> bool:
    if str(row.get("intentType") or "science").lower() != "science":
        return False
    instrument = str(row.get("instrument_name") or "").upper()
    return not instrument.startswith(NON_SCIENCE_INSTRUMENTS)


def _preview_url(value: Any) -> str | None:
    if not value:
        return None
    text = str(value)
    if text.startswith("mast:"):
        return "https://mast.stsci.edu/api/v0.1/Download/file?uri=" + text
    return text if text.startswith("https://") else None


def _is_public(row: dict[str, Any], today_mjd: float | None) -> bool:
    if str(row.get("dataRights") or "").upper() == "PUBLIC":
        return True
    release = _number(row.get("t_obs_release"))
    return bool(release and today_mjd and release <= today_mjd)


def _split_filters(value: Any) -> list[str]:
    return [part.strip() for part in str(value or "").replace(";", ",").split(",") if part.strip()]


def summarize(rows: list[dict[str, Any]], today_mjd: float | None = None) -> dict[str, Any]:
    """Per-instrument and per-observation summary of one mission's science rows."""
    instruments: dict[str, dict[str, Any]] = {}
    for row in rows:
        name = str(row.get("instrument_name") or "?")
        info = instruments.setdefault(
            name,
            {
                "name": name, "count": 0, "public": 0, "exclusive": 0, "products": defaultdict(int),
                "filters": defaultdict(int), "tmin": None, "tmax": None, "exptime_s": 0.0,
                "wave_min_nm": None, "wave_max_nm": None,
            },
        )
        info["count"] += 1
        info["public" if _is_public(row, today_mjd) else "exclusive"] += 1
        info["products"][str(row.get("dataproduct_type") or "unknown")] += 1
        for flt in _split_filters(row.get("filters")):
            info["filters"][flt] += 1
        start, end = _number(row.get("t_min")), _number(row.get("t_max"))
        if start:
            info["tmin"] = start if info["tmin"] is None else min(info["tmin"], start)
        if end or start:
            last = end or start
            info["tmax"] = last if info["tmax"] is None else max(info["tmax"], last)
        info["exptime_s"] += _number(row.get("t_exptime")) or 0.0
        low, high = _number(row.get("em_min")), _number(row.get("em_max"))
        if low:
            info["wave_min_nm"] = low if info["wave_min_nm"] is None else min(info["wave_min_nm"], low)
        if high:
            info["wave_max_nm"] = high if info["wave_max_nm"] is None else max(info["wave_max_nm"], high)

    by_instrument = []
    for info in sorted(instruments.values(), key=lambda item: -item["count"]):
        top_filters = sorted(info["filters"].items(), key=lambda kv: (-kv[1], kv[0]))
        by_instrument.append(
            {
                "name": info["name"],
                "count": info["count"],
                "public_count": info["public"],
                "exclusive_count": info["exclusive"],
                "products": dict(info["products"]),
                "filters": [name for name, _ in top_filters[:FILTERS_PER_INSTRUMENT]],
                "first_date": _mjd_to_date(info["tmin"]),
                "last_date": _mjd_to_date(info["tmax"]),
                "exposure_hours": round(info["exptime_s"] / 3600.0, 2),
                "wave_min_nm": info["wave_min_nm"],
                "wave_max_nm": info["wave_max_nm"],
            }
        )

    ordered = sorted(rows, key=lambda row: _number(row.get("t_min")) or 0.0, reverse=True)
    recent = [
        {
            "obs_id": str(row.get("obs_id") or ""),
            "instrument": str(row.get("instrument_name") or ""),
            "filters": str(row.get("filters") or ""),
            "target": str(row.get("target_name") or ""),
            "date": _mjd_to_date(row.get("t_min")),
            "exposure_s": _number(row.get("t_exptime")),
            "product": str(row.get("dataproduct_type") or ""),
            "program": str(row.get("proposal_id") or ""),
            "public": _is_public(row, today_mjd),
            "release_date": _mjd_to_date(row.get("t_obs_release")),
            "preview_url": _preview_url(row.get("jpegURL")),
        }
        for row in ordered[:RECENT_LIMIT]
    ]
    return {"by_instrument": by_instrument, "recent": recent}


def _request(mission: str, ra: float, dec: float, radius_deg: float) -> dict[str, Any]:
    return {
        "service": "Mast.Caom.Filtered.Position",
        "format": "json",
        "pagesize": MAX_ROWS,
        "page": 1,
        "params": {
            "columns": COLUMNS,
            "filters": [{"paramName": "obs_collection", "values": [mission]}],
            "position": f"{ra:.6f}, {dec:.6f}, {radius_deg:.6f}",
        },
    }


def _fetch_mission(
    mission: str, ra: float, dec: float, radius_deg: float, transport: httpx.BaseTransport | None
) -> list[dict[str, Any]]:
    """One cone search for one mission, so a crowded HST field cannot hide JWST or Roman."""
    settings = get_settings()
    with httpx.Client(transport=transport, timeout=settings.mast_timeout_seconds, follow_redirects=True) as client:
        response = client.post(MAST_API, data={"request": json.dumps(_request(mission, ra, dec, radius_deg))})
    response.raise_for_status()
    payload = response.json()
    if payload.get("status") not in ("COMPLETE", None):
        raise ValueError(str(payload.get("msg") or payload.get("status")))
    rows = payload.get("data") or []
    if not isinstance(rows, list):
        raise ValueError("unexpected MAST payload")
    return rows


def query_coverage(
    ra: float, dec: float, radius_deg: float, transport: httpx.BaseTransport | None = None
) -> dict[str, Any]:
    from concurrent.futures import ThreadPoolExecutor

    from astropy.time import Time  # type: ignore[import-untyped]

    def run(mission: str) -> tuple[list[dict[str, Any]] | None, bool]:
        try:
            rows = _fetch_mission(mission, ra, dec, radius_deg, transport)
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            return None, False
        return rows, len(rows) >= MAX_ROWS

    with ThreadPoolExecutor(max_workers=len(MISSION_KEYS)) as pool:
        fetched = dict(zip(MISSION_KEYS, pool.map(run, MISSION_KEYS)))
    if all(rows is None for rows, _ in fetched.values()):
        raise CatalogUnavailable("MAST query failed")

    today_mjd = float(Time.now().mjd)
    missions = []
    for key in MISSION_KEYS:
        rows, _ = fetched[key]
        science = [
            row for row in (rows or [])
            if str(row.get("obs_collection") or "").upper() == key and _is_science(row)
        ]
        summary = summarize(science, today_mjd)
        missions.append(
            {
                "mission": key,
                "error": rows is None,
                "count": len(science),
                "public_count": sum(item["public_count"] for item in summary["by_instrument"]),
                "exclusive_count": sum(item["exclusive_count"] for item in summary["by_instrument"]),
                "first_date": min((i["first_date"] for i in summary["by_instrument"] if i["first_date"]), default=None),
                "last_date": max((i["last_date"] for i in summary["by_instrument"] if i["last_date"]), default=None),
                "by_instrument": summary["by_instrument"],
                "recent": summary["recent"],
            }
        )
    return {
        "archive": "MAST",
        "radius_deg": radius_deg,
        "truncated": any(cut for _, cut in fetched.values()),
        "missions": missions,
        "archive_url": f"{MAST_PORTAL}?searchQuery={ra:.5f} {dec:.5f}",
    }

def mission_coverage(ra: float, dec: float, radius_deg: float = 0.05) -> dict[str, Any]:
    key = f"mast:{ra:.4f}:{dec:.4f}:{radius_deg:.3f}"
    cached = cache_get_json(key)
    if cached is not None:
        return cached
    result = query_coverage(ra, dec, radius_deg)
    cache_set_json(key, result, get_settings().catalog_cache_ttl_seconds)
    return result
