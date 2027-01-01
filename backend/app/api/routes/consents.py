"""Patient and clinician consent API routes (reserved for Milestone 2/3)."""

from fastapi import APIRouter

router = APIRouter(prefix="/patients", tags=["consents"])
