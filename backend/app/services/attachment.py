import asyncio
import base64
import logging
import uuid as uuid_module
from dataclasses import dataclass
from pathlib import Path
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AuthorizationError, NotFoundError, ValidationError
from app.db.models.conversation import Attachment, Conversation, Message

logger = logging.getLogger(__name__)

ATTACHMENTS_BASE_DIR = Path("static/attachments")
MAX_FILE_SIZE = 10 * 1024 * 1024

ALLOWED_TYPES = {
    "image/png",
    "image/jpeg",
    "image/gif",
    "image/webp",
    "application/pdf",
    "text/plain",
    "text/markdown",
}

EXTENSION_TO_CONTENT_TYPE = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".md": "text/markdown",
}

CONTENT_TYPE_TO_EXTENSION = {v: k for k, v in EXTENSION_TO_CONTENT_TYPE.items() if k != ".jpeg"}


@dataclass
class FileDownloadInfo:
    """Info needed for serving a file download."""

    path: Path
    content_type: str
    filename: str


@dataclass
class AttachmentUploadResult:
    """Result of uploading an attachment."""

    id: str
    filename: str
    content_type: str
    file_size: int
    storage_path: str
    url: str


def _get_attachment_directory(user_id: str) -> Path:
    """Get the directory path for storing attachments."""
    return ATTACHMENTS_BASE_DIR / user_id


def _ensure_directory_exists(path: Path) -> None:
    """Create directory if it doesn't exist."""
    path.mkdir(parents=True, exist_ok=True)


def _get_extension(content_type: str) -> str:
    """Get file extension from content type."""
    return CONTENT_TYPE_TO_EXTENSION.get(content_type, "")


def _get_content_type(file_path: Path) -> str:
    """Get content type from file extension."""
    suffix = file_path.suffix.lower()
    return EXTENSION_TO_CONTENT_TYPE.get(suffix, "application/octet-stream")


def decode_path(encoded_path: str) -> str:
    """Decode base64-encoded storage path.

    Raises:
        ValidationError: If path cannot be decoded.
    """
    try:
        return base64.urlsafe_b64decode(encoded_path.encode()).decode()
    except Exception:
        raise ValidationError(
            message="Invalid file path",
            details={"encoded_path": encoded_path},
        ) from None


def get_attachment_url(storage_path: str) -> str:
    """Generate the URL for accessing an attachment."""
    encoded_path = base64.urlsafe_b64encode(storage_path.encode()).decode()
    return f"/api/v1/attachments/file/{encoded_path}"


def _write_file_sync(file_path: Path, content: bytes) -> None:
    """Synchronous file write (to be run in thread)."""
    with open(file_path, "wb") as f:
        f.write(content)


class AttachmentService:
    """Service for attachment uploads and management."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def upload_attachment(
        self,
        file_content: bytes,
        filename: str,
        content_type: str,
        user_id: str,
    ) -> AttachmentUploadResult:
        """Upload a file attachment.

        Args:
            file_content: The raw file bytes.
            filename: Original filename.
            content_type: MIME type of the file.
            user_id: ID of the user uploading.

        Returns:
            AttachmentUploadResult with attachment info.

        Raises:
            ValidationError: If file is too large or type not allowed.
        """
        file_size = len(file_content)
        if file_size > MAX_FILE_SIZE:
            raise ValidationError(
                message=f"File too large. Maximum size is {MAX_FILE_SIZE // (1024 * 1024)}MB",
                details={"file_size": file_size, "max_size": MAX_FILE_SIZE},
            )

        if content_type not in ALLOWED_TYPES:
            raise ValidationError(
                message=f"File type not allowed: {content_type}",
                details={"content_type": content_type, "allowed_types": list(ALLOWED_TYPES)},
            )

        file_ext = Path(filename).suffix or _get_extension(content_type)
        unique_filename = f"{uuid_module.uuid4()}{file_ext}"

        attachment_dir = _get_attachment_directory(user_id)
        _ensure_directory_exists(attachment_dir)
        file_path = attachment_dir / unique_filename

        await asyncio.to_thread(_write_file_sync, file_path, file_content)

        temp_id = str(uuid_module.uuid4())
        storage_path_str = str(file_path)

        logger.info(f"Uploaded attachment {temp_id}: {filename} ({file_size} bytes)")

        return AttachmentUploadResult(
            id=temp_id,
            filename=filename,
            content_type=content_type,
            file_size=file_size,
            storage_path=storage_path_str,
            url=get_attachment_url(storage_path_str),
        )

    async def create_attachment_for_message(
        self,
        message_id: UUID,
        filename: str,
        content_type: str,
        file_size: int,
        storage_path: str,
    ) -> Attachment:
        """Create an attachment record linked to a message."""
        attachment = Attachment(
            message_id=message_id,
            filename=filename,
            content_type=content_type,
            file_size=file_size,
            storage_path=storage_path,
        )
        self.db.add(attachment)
        await self.db.flush()
        await self.db.refresh(attachment)
        return attachment

    async def get_attachment(
        self,
        attachment_id: UUID,
        user_id: str,
    ) -> Attachment:
        """Get an attachment with access control.

        Raises:
            NotFoundError: If attachment doesn't exist.
            AuthorizationError: If user doesn't own the attachment.
        """
        result = await self.db.execute(
            select(Attachment)
            .join(Message)
            .join(Conversation)
            .where(Attachment.id == attachment_id)
        )
        attachment = result.scalar_one_or_none()

        if not attachment:
            raise NotFoundError(
                message="Attachment not found",
                details={"attachment_id": str(attachment_id)},
            )

        if str(attachment.message.conversation.user_id) != user_id:
            raise AuthorizationError(
                message="You don't have access to this attachment",
                details={"attachment_id": str(attachment_id)},
            )

        return attachment

    async def get_attachment_file_path(
        self,
        attachment_id: UUID,
        user_id: str,
    ) -> Path:
        """Get the file path for an attachment with access control.

        Raises:
            NotFoundError: If attachment or file doesn't exist.
            AuthorizationError: If user doesn't own the attachment.
        """
        attachment = await self.get_attachment(attachment_id, user_id)
        file_path = Path(attachment.storage_path)

        if not file_path.exists():
            raise NotFoundError(
                message="Attachment file not found",
                details={"attachment_id": str(attachment_id)},
            )

        return file_path

    async def get_attachment_by_path(self, storage_path: str, user_id: str) -> Path:
        """Get attachment file by storage path (for temporary uploads).

        This is used before the attachment is linked to a message.
        Access is verified by checking the user_id in the path.

        Raises:
            NotFoundError: If file doesn't exist.
            AuthorizationError: If path doesn't belong to user.
        """
        file_path = Path(storage_path)

        expected_prefix = _get_attachment_directory(user_id)
        try:
            file_path.relative_to(expected_prefix)
        except ValueError:
            raise AuthorizationError(
                message="You don't have access to this file",
                details={"storage_path": storage_path},
            ) from None

        if not file_path.exists():
            raise NotFoundError(
                message="File not found",
                details={"storage_path": storage_path},
            )

        return file_path

    async def get_file_for_download(
        self,
        encoded_path: str,
        user_id: str,
    ) -> FileDownloadInfo:
        """Get file info for serving a download.

        Raises:
            ValidationError: If path cannot be decoded.
            NotFoundError: If file doesn't exist.
            AuthorizationError: If user doesn't own the file.
        """
        storage_path = decode_path(encoded_path)
        file_path = await self.get_attachment_by_path(storage_path, user_id)
        content_type = _get_content_type(file_path)

        return FileDownloadInfo(
            path=file_path,
            content_type=content_type,
            filename=file_path.name,
        )
