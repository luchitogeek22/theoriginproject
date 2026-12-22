"""Sky reference data: bright-star visual references (catalog J2000, approximate).

These are orientation landmarks only — clearly labeled in the UI as
reference visuals, never as SPHEREx detections.
"""

import json
import os

from fastapi import APIRouter, HTTPException, Query

from app.schemas import MissionsResponse, NeossatCoverage, ReferenceStar
from app.services import mast, neossat
from app.services.catalogs import CatalogUnavailable

router = APIRouter()


def _load() -> list[dict]:
    path = os.path.join(os.path.dirname(__file__), "..", "data", "reference_stars.json")
    with open(path, encoding="utf-8") as fh:
        return json.load(fh)


@router.get("/sky/reference-stars", response_model=list[ReferenceStar])
def reference_stars() -> list[ReferenceStar]:
    return [ReferenceStar(**row) for row in _load()]


@router.get("/sky/neossat", response_model=NeossatCoverage)
def neossat_coverage(
    ra: float = Query(..., ge=0.0, lt=360.0),
    dec: float = Query(..., ge=-90.0, le=90.0),
) -> NeossatCoverage:
    """How many CSA NEOSSat observations (CADC) cover this position, and when."""
    try:
        return NeossatCoverage(**neossat.neossat_coverage(ra, dec))
    except CatalogUnavailable as exc:
        raise HTTPException(status_code=503, detail="CADC (NEOSSat archive) could not be reached.") from exc


@router.get("/sky/missions", response_model=MissionsResponse)
def mission_coverage(
    ra: float = Query(..., ge=0.0, lt=360.0),
    dec: float = Query(..., ge=-90.0, le=90.0),
    radius_deg: float = Query(0.05, ge=0.005, le=0.5),
) -> MissionsResponse:
    """Hubble, JWST and Roman observations (MAST) around this position, by instrument."""
    try:
        return MissionsResponse(**mast.mission_coverage(ra, dec, radius_deg))
    except CatalogUnavailable as exc:
        raise HTTPException(status_code=503, detail="MAST (Hubble, JWST, Roman archive) could not be reached.") from exc
