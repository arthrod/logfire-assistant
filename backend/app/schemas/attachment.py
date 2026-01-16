from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


class AttachmentUploadResponse(BaseModel):
    """Response after uploading an attachment."""

    id: str = Field(..., description="Temporary ID for the attachment")
    filename: str = Field(..., description="Original filename")
    content_type: str = Field(..., description="MIME type")
    file_size: int = Field(..., description="Size in bytes")
    storage_path: str = Field(..., description="Internal storage path")
    url: str = Field(..., description="URL to access the file")


class AttachmentRead(BaseModel):
    """Attachment info returned when reading messages."""

    id: UUID
    filename: str
    content_type: str
    file_size: int
    url: str
    created_at: datetime

    model_config = {"from_attributes": True}


class AttachmentCreate(BaseModel):
    """Data needed to link an uploaded file to a message."""

    filename: str
    content_type: str
    file_size: int
    storage_path: str
