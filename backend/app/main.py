"""FastAPI application factory and entrypoint for The Third Prescription."""

from datetime import UTC, datetime

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.router import api_v1_router
from app.core.config import Settings, get_settings
from app.core.errors import register_exception_handlers
from app.schemas.common import HealthResponse

INFORMATIONAL_DISCLAIMER = (
    "Informational prototype only. Not a medical device or clinical decision system. "
    "Does not diagnose, prescribe, recommend medication changes, or replace "
    "qualified clinical judgment."
)


def create_app(settings: Settings | None = None) -> FastAPI:
    """Build and configure the FastAPI application instance."""
    resolved_settings = settings or get_settings()

    application = FastAPI(
        title=resolved_settings.APP_NAME,
        version=resolved_settings.APP_VERSION,
        description=(
            "Informational backend foundation for consolidating fragmented "
            "medication sources and running deterministic, evidence-linked review checks."
        ),
    )

    application.state.settings = resolved_settings

    application.add_middleware(
        CORSMiddleware,
        allow_origins=resolved_settings.ALLOWED_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    register_exception_handlers(application)

    @application.get(
        "/health",
        response_model=HealthResponse,
        tags=["health"],
        summary="Backend health check",
    )
    async def health_check() -> HealthResponse:
        """Return service health and informational-only boundary metadata."""
        return HealthResponse(
            status="ok",
            app_name=resolved_settings.APP_NAME,
            app_version=resolved_settings.APP_VERSION,
            engine_version=resolved_settings.ENGINE_VERSION,
            environment=resolved_settings.APP_ENV,
            informational_only=True,
            disclaimer=INFORMATIONAL_DISCLAIMER,
            timestamp=datetime.now(UTC),
        )

    application.include_router(
        api_v1_router,
        prefix=resolved_settings.API_V1_PREFIX,
    )

    return application


app = create_app()
