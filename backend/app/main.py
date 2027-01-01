"""FastAPI application factory and entrypoint for The Third Prescription."""

from datetime import UTC, datetime

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.api.router import api_v1_router
from app.core.config import Settings, get_settings
from app.core.errors import register_exception_handlers
from app.repositories.memory_store import InMemoryStore
from app.schemas.common import (
    INFORMATIONAL_DISCLAIMER,
    ErrorBody,
    ErrorResponse,
    HealthResponse,
)

MULTIPART_OVERHEAD_ALLOWANCE_BYTES = 64 * 1024


class UploadBodySizeLimitMiddleware:
    """ASGI middleware enforcing a hard request-body cap before multipart parsing."""

    def __init__(
        self, app: ASGIApp, upload_path: str, max_body_bytes: int
    ) -> None:
        self.app = app
        self.upload_path = upload_path
        self.max_body_bytes = max_body_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if (
            scope["type"] != "http"
            or scope.get("method") != "POST"
            or scope.get("path") != self.upload_path
        ):
            await self.app(scope, receive, send)
            return

        for header_name, header_val in scope.get("headers", []):
            if header_name.lower() == b"content-length":
                try:
                    if int(header_val.decode("ascii")) > self.max_body_bytes:
                        await self._send_too_large(send)
                        return
                except ValueError:
                    pass

        buffered_messages: list[Message] = []
        received_total = 0

        while True:
            message = await receive()
            msg_type = message.get("type")
            if msg_type == "http.disconnect":
                buffered_messages.append(message)
                break
            if msg_type == "http.request":
                received_total += len(message.get("body", b""))
                if received_total > self.max_body_bytes:
                    await self._send_too_large(send)
                    return
                buffered_messages.append(message)
                if not message.get("more_body", False):
                    break
            else:
                buffered_messages.append(message)

        idx = 0

        async def replay_receive() -> Message:
            nonlocal idx
            if idx < len(buffered_messages):
                msg = buffered_messages[idx]
                idx += 1
                return msg
            return await receive()

        await self.app(scope, replay_receive, send)

    async def _send_too_large(self, send: Send) -> None:
        payload = ErrorResponse(
            error=ErrorBody(
                code="FILE_TOO_LARGE",
                message="Upload request body exceeds configured maximum size.",
                details=[],
            )
        )
        response = JSONResponse(status_code=422, content=payload.model_dump())
        await response(
            {"type": "http"},
            self._noop_receive,
            send,
        )

    @staticmethod
    async def _noop_receive() -> Message:
        return {"type": "http.request", "body": b"", "more_body": False}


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
    application.state.store = InMemoryStore(
        preload_synthetic=resolved_settings.ALLOW_SYNTHETIC_DEMO_RULES
    )

    application.add_middleware(
        UploadBodySizeLimitMiddleware,
        upload_path=f"{resolved_settings.API_V1_PREFIX}/sources/upload",
        max_body_bytes=(
            resolved_settings.MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD_ALLOWANCE_BYTES
        ),
    )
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
