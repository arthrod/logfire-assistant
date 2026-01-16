from dataclasses import asdict

from fastapi import APIRouter, File, UploadFile
from fastapi.responses import FileResponse

from app.api.deps import CurrentUser, CurrentUserFlexible, DBSession
from app.schemas.attachment import AttachmentUploadResponse
from app.services.attachment import AttachmentService

router = APIRouter()


@router.post("/upload", response_model=AttachmentUploadResponse)
async def upload_attachment(
    db: DBSession,
    current_user: CurrentUser,
    file: UploadFile = File(...),
) -> AttachmentUploadResponse:
    """Upload a file attachment.

    Files are stored temporarily until attached to a message.
    Supported types: PNG, JPEG, GIF, WebP, PDF, TXT, MD.
    Maximum size: 10MB.

    Returns:
        Attachment info including URL for preview.

    Raises:
        400: File too large or type not allowed.
    """
    service = AttachmentService(db)

    # Read file content
    content = await file.read()

    result = await service.upload_attachment(
        file_content=content,
        filename=file.filename or "unnamed",
        content_type=file.content_type or "application/octet-stream",
        user_id=str(current_user.id),
    )

    return AttachmentUploadResponse(**asdict(result))


@router.get("/file/{encoded_path:path}", response_class=FileResponse)
async def get_attachment_file(
    encoded_path: str,
    db: DBSession,
    current_user: CurrentUserFlexible,
) -> FileResponse:
    """Serve an attachment file.

    The path is base64-encoded to handle special characters.
    Access control ensures only the owner can view files.

    Returns:
        The file content.

    Raises:
        404: File not found.
        403: User doesn't own the file.
    """
    service = AttachmentService(db)
    file_info = await service.get_file_for_download(
        encoded_path=encoded_path,
        user_id=str(current_user.id),
    )

    return FileResponse(
        path=file_info.path,
        media_type=file_info.content_type,
        filename=file_info.filename,
    )
