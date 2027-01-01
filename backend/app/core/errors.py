"""Centralized error types and FastAPI exception handlers."""

import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.schemas.common import ErrorBody, ErrorDetail, ErrorResponse

logger = logging.getLogger("third_prescription.errors")


class AppError(Exception):
    """Base structured application error mapped to ErrorResponse."""

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        details: list[ErrorDetail] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details or []


class ValidationAppError(AppError):
    """Domain or schema validation failure (HTTP 422)."""

    def __init__(
        self,
        message: str = "A required field is missing or invalid.",
        code: str = "VALIDATION_ERROR",
        details: list[ErrorDetail] | None = None,
    ) -> None:
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            details=details,
        )


class AuthenticationError(AppError):
    """Missing or invalid authentication credentials (HTTP 401)."""

    def __init__(
        self,
        message: str = "Authentication is required.",
        code: str = "UNAUTHENTICATED",
    ) -> None:
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_401_UNAUTHORIZED,
        )


class AuthorizationError(AppError):
    """Forbidden resource, revoked consent, or disallowed mode (HTTP 403)."""

    def __init__(
        self,
        message: str = "You are not authorized to access this resource.",
        code: str = "FORBIDDEN",
    ) -> None:
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_403_FORBIDDEN,
        )


class NotFoundError(AppError):
    """Requested resource does not exist or is inaccessible (HTTP 404)."""

    def __init__(
        self,
        message: str = "The requested resource was not found.",
        code: str = "NOT_FOUND",
    ) -> None:
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_404_NOT_FOUND,
        )


class NotImplementedAppError(AppError):
    """Endpoint reserved in the API structure for an upcoming milestone (HTTP 501)."""

    def __init__(
        self,
        message: str = "This endpoint is not implemented in Milestone 1.",
        code: str = "NOT_IMPLEMENTED",
    ) -> None:
        super().__init__(
            code=code,
            message=message,
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
        )


def _error_json_response(
    status_code: int,
    code: str,
    message: str,
    details: list[ErrorDetail] | None = None,
) -> JSONResponse:
    """Serialize an error payload conforming to ErrorResponse."""
    payload = ErrorResponse(
        error=ErrorBody(code=code, message=message, details=details or [])
    )
    return JSONResponse(status_code=status_code, content=payload.model_dump())


def _http_status_to_code(status_code: int) -> str:
    """Map standard HTTP error codes to stable application error codes."""
    mapping = {
        400: "BAD_REQUEST",
        401: "UNAUTHENTICATED",
        403: "FORBIDDEN",
        404: "NOT_FOUND",
        405: "METHOD_NOT_ALLOWED",
        422: "VALIDATION_ERROR",
        501: "NOT_IMPLEMENTED",
    }
    return mapping.get(status_code, "HTTP_ERROR")


def register_exception_handlers(app: FastAPI) -> None:
    """Attach centralized, non-leaking exception handlers to the FastAPI app."""

    @app.exception_handler(AppError)
    async def handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        return _error_json_response(
            status_code=exc.status_code,
            code=exc.code,
            message=exc.message,
            details=exc.details,
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _: Request, exc: RequestValidationError
    ) -> JSONResponse:
        sanitized_details: list[ErrorDetail] = []
        for err in exc.errors():
            loc = ".".join(str(part) for part in err.get("loc", ()))
            sanitized_details.append(
                ErrorDetail(
                    field=loc or None,
                    issue=str(err.get("msg", "Invalid input.")),
                    error_type=str(err.get("type", "validation_error")),
                )
            )
        return _error_json_response(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="VALIDATION_ERROR",
            message="A required field is missing or invalid.",
            details=sanitized_details,
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_exception(
        _: Request, exc: StarletteHTTPException
    ) -> JSONResponse:
        detail_msg = (
            exc.detail if isinstance(exc.detail, str) else "HTTP request failed."
        )
        return _error_json_response(
            status_code=exc.status_code,
            code=_http_status_to_code(exc.status_code),
            message=detail_msg,
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, exc: Exception) -> JSONResponse:
        # Log event metadata without leaking request bodies, prescription text, or secrets.
        logger.error(
            "Unhandled server exception on %s %s (%s)",
            request.method,
            request.url.path,
            type(exc).__name__,
        )
        return _error_json_response(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            code="INTERNAL_SERVER_ERROR",
            message="An unexpected server error occurred.",
        )
