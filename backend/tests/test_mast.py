"""Hubble, JWST and Roman coverage through the MAST archive (mocked transport, no network)."""

import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import mast
from app.services.catalogs import CatalogUnavailable

TODAY = 61000.0


def row(collection, instrument, **extra):
    base = {
        "obs_collection": collection, "instrument_name": instrument, "filters": "F606W",
        "target_name": "BARNARDS-STAR", "obs_id": f"{collection.lower()}_{instrument}_1", "obsid": 1,
        "t_min": 55000.5, "t_max": 55000.6, "t_exptime": 3600.0, "em_min": 600.0, "em_max": 1000.0,
        "dataRights": "PUBLIC", "calib_level": 3, "proposal_id": "12345", "proposal_pi": "Someone",
        "intentType": "science", "dataproduct_type": "image", "jpegURL": None, "t_obs_release": 55365.0,
    }
    base.update(extra)
    return base


def transport_answering(rows, status=200, seen=None, api_status="COMPLETE"):
    def handler(request: httpx.Request) -> httpx.Response:
        if seen is not None:
            seen.append(request)
        return httpx.Response(status, json={"status": api_status, "data": rows})

    return httpx.MockTransport(handler)


def test_each_mission_gets_its_own_cone_search_inside_the_same_cone():
    from urllib.parse import parse_qs

    seen = []
    mast.query_coverage(269.452, 4.693, 0.05, transport=transport_answering([], seen=seen))
    sent = [json.loads(parse_qs(request.content.decode())["request"][0]) for request in seen]
    assert len(sent) == 3
    assert {item["service"] for item in sent} == {"Mast.Caom.Filtered.Position"}
    assert {item["params"]["position"] for item in sent} == {"269.452000, 4.693000, 0.050000"}
    assert sorted(item["params"]["filters"][0]["values"][0] for item in sent) == ["HST", "JWST", "ROMAN"]


def test_each_mission_is_reported_separately_and_empty_ones_stay_empty():
    rows = [
        row("HST", "ACS/WFC"), row("HST", "ACS/WFC", t_min=56000.5), row("HST", "WFC3/IR", filters="F160W"),
        row("JWST", "NIRCAM/IMAGE", filters="F200W", dataRights="EXCLUSIVE_ACCESS", t_obs_release=99999.0,
            t_min=60000.5),
    ]
    result = mast.query_coverage(1.0, 2.0, 0.05, transport=transport_answering(rows))
    by_key = {item["mission"]: item for item in result["missions"]}
    assert by_key["HST"]["count"] == 3
    assert by_key["JWST"]["count"] == 1
    assert by_key["ROMAN"]["count"] == 0 and by_key["ROMAN"]["by_instrument"] == []
    assert by_key["ROMAN"]["first_date"] is None
    assert result["archive"] == "MAST" and result["radius_deg"] == 0.05
    assert "searchQuery=1.00000 2.00000" in result["archive_url"]


def test_instruments_are_split_with_filters_dates_and_exposure():
    rows = [
        row("HST", "ACS/WFC", filters="F606W", t_min=55000.5, t_exptime=1800.0),
        row("HST", "ACS/WFC", filters="F814W", t_min=56000.5, t_max=56000.7, t_exptime=1800.0),
        row("HST", "STIS/CCD", dataproduct_type="spectrum", em_min=200.0, em_max=1030.0),
    ]
    summary = mast.summarize(rows, TODAY)
    acs, stis = summary["by_instrument"]
    assert acs["name"] == "ACS/WFC" and acs["count"] == 2
    assert sorted(acs["filters"]) == ["F606W", "F814W"]
    assert acs["first_date"] == "2009-06-18" and acs["last_date"] == "2012-03-14"
    assert acs["exposure_hours"] == 1.0
    assert stis["products"] == {"spectrum": 1}
    assert stis["wave_min_nm"] == 200.0 and stis["wave_max_nm"] == 1030.0


def test_jwst_exclusive_access_is_not_counted_as_public_until_released():
    held = row("JWST", "NIRSPEC", dataRights="EXCLUSIVE_ACCESS", t_obs_release=TODAY + 100)
    released = row("JWST", "NIRSPEC", dataRights="EXCLUSIVE_ACCESS", t_obs_release=TODAY - 10)
    summary = mast.summarize([held, released], TODAY)
    info = summary["by_instrument"][0]
    assert info["public_count"] == 1 and info["exclusive_count"] == 1
    assert {item["public"] for item in summary["recent"]} == {True, False}


def test_guide_sensors_and_calibration_frames_are_not_science_coverage():
    rows = [
        row("HST", "FGS"), row("HST", "ACS/WFC", intentType="calibration"), row("HST", "ACS/WFC"),
        row("PS1", "GPC1"),
    ]
    result = mast.query_coverage(1.0, 2.0, 0.05, transport=transport_answering(rows))
    assert {item["mission"]: item["count"] for item in result["missions"]} == {"HST": 1, "JWST": 0, "ROMAN": 0}


def test_recent_observations_are_newest_first_with_a_preview_link():
    rows = [
        row("HST", "ACS/WFC", obs_id="old", t_min=50000.5),
        row("HST", "ACS/WFC", obs_id="new", t_min=58000.5, jpegURL="mast:HST/product/new_drz.jpg"),
    ]
    recent = mast.summarize(rows, TODAY)["recent"]
    assert [item["obs_id"] for item in recent] == ["new", "old"]
    assert recent[0]["preview_url"] == "https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:HST/product/new_drz.jpg"
    assert recent[1]["preview_url"] is None


def test_one_mission_failing_does_not_hide_the_others():
    def handler(request: httpx.Request) -> httpx.Response:
        from urllib.parse import parse_qs

        mission = json.loads(parse_qs(request.content.decode())["request"][0])["params"]["filters"][0]["values"][0]
        if mission == "HST":
            return httpx.Response(500, text="busy")
        rows = [row("JWST", "NIRCAM/IMAGE")] if mission == "JWST" else []
        return httpx.Response(200, json={"status": "COMPLETE", "data": rows})

    result = mast.query_coverage(1.0, 2.0, 0.05, transport=httpx.MockTransport(handler))
    by_key = {item["mission"]: item for item in result["missions"]}
    assert by_key["HST"]["error"] is True and by_key["HST"]["count"] == 0
    assert by_key["JWST"]["error"] is False and by_key["JWST"]["count"] == 1
    assert by_key["ROMAN"]["error"] is False


@pytest.mark.parametrize("status,api_status", [(500, "COMPLETE"), (200, "ERROR")])
def test_every_mission_failing_raises_catalog_unavailable(status, api_status):
    with pytest.raises(CatalogUnavailable):
        mast.query_coverage(1.0, 2.0, 0.05, transport=transport_answering([], status, api_status=api_status))


def test_the_endpoint_returns_coverage_validates_the_radius_and_503_when_mast_is_down(monkeypatch):
    client = TestClient(app)
    payload = {
        "archive": "MAST", "radius_deg": 0.05, "truncated": False, "archive_url": "https://mast.stsci.edu/x",
        "missions": [
            {"mission": key, "count": 0, "public_count": 0, "exclusive_count": 0, "first_date": None,
             "last_date": None, "by_instrument": [], "recent": []}
            for key in ("HST", "JWST", "ROMAN")
        ],
    }
    monkeypatch.setattr(mast, "mission_coverage", lambda ra, dec, radius_deg=0.05: payload)
    ok = client.get("/api/v1/sky/missions", params={"ra": 269.452, "dec": 4.693})
    assert ok.status_code == 200
    assert [item["mission"] for item in ok.json()["missions"]] == ["HST", "JWST", "ROMAN"]

    def down(*args, **kwargs):
        raise CatalogUnavailable("MAST query failed")

    monkeypatch.setattr(mast, "mission_coverage", down)
    failed = client.get("/api/v1/sky/missions", params={"ra": 1, "dec": 2})
    assert failed.status_code == 503
    assert failed.json()["detail"] == "MAST (Hubble, JWST, Roman archive) could not be reached."
    assert client.get("/api/v1/sky/missions", params={"ra": 400, "dec": 0}).status_code == 422
    assert client.get("/api/v1/sky/missions", params={"ra": 1, "dec": 2, "radius_deg": 5}).status_code == 422
