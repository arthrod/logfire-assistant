import { Loader2, Send } from 'lucide-react';
import { nanoid } from 'nanoid';
import {
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { api } from '@/lib/api';
import type { SlashCommand } from '@/lib/slash-commands';
import { cn } from '@/lib/utils';
import { ACCEPTED_TYPES, AttachmentButton } from './AttachmentButton';
import { type AttachedFile, FileCarousel } from './FileCarousel';
import { SlashCommandsMenu } from './SlashCommandsMenu';

interface ChatInputProps {
  onSend: (message: string, attachments?: AttachedFile[]) => void;
  disabled?: boolean;
  isLoading?: boolean;
  placeholder?: string;
}

export function ChatInput({
  onSend,
  disabled = false,
  isLoading = false,
  placeholder = 'Ask about your traces...',
}: ChatInputProps) {
  const [message, setMessage] = useState('');
  const [showSlashMenu, setShowSlashMenu] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFile[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Check if any file is still uploading
  const hasUploadingFiles = attachedFiles.some((f) => f.isUploading);

  // Check if should show slash menu (starts with "/" and no spaces yet)
  const shouldShowSlashMenu = message.startsWith('/') && !message.includes(' ');

  // Update menu visibility
  useEffect(() => {
    setShowSlashMenu(shouldShowSlashMenu);
  }, [shouldShowSlashMenu]);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = '20px';
      const newHeight = Math.max(20, Math.min(textarea.scrollHeight, 120));
      textarea.style.height = `${newHeight}px`;
    }
  }, []);

  // Set initial height on mount
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = '20px';
    }
  }, []);

  // Validate file type
  const isValidFileType = (file: File): boolean => {
    return (
      ACCEPTED_TYPES.images.includes(file.type) || ACCEPTED_TYPES.documents.includes(file.type)
    );
  };

  // Add files to attachments and upload them
  const handleFilesSelected = async (files: File[]) => {
    const validFiles = files.filter(isValidFileType);
    if (validFiles.length === 0) return;

    // Create initial attachments with uploading state
    const newAttachments: AttachedFile[] = validFiles.map((file) => ({
      id: nanoid(),
      file,
      isUploading: true,
      preview: undefined,
    }));

    // Add them to state immediately (with uploading indicator)
    setAttachedFiles((prev) => [...prev, ...newAttachments]);

    // Generate previews for images (local preview while uploading)
    for (const attachment of newAttachments) {
      if (attachment.file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
          setAttachedFiles((prev) =>
            prev.map((f) =>
              f.id === attachment.id ? { ...f, preview: e.target?.result as string } : f
            )
          );
        };
        reader.readAsDataURL(attachment.file);
      }
    }

    // Upload each file
    for (const attachment of newAttachments) {
      try {
        const result = await api.uploadAttachment(attachment.file);
        // Update with uploaded info
        setAttachedFiles((prev) =>
          prev.map((f) =>
            f.id === attachment.id
              ? {
                  ...f,
                  isUploading: false,
                  uploadedUrl: api.getAttachmentUrl(result.url),
                  storagePath: result.storage_path,
                }
              : f
          )
        );
      } catch (error) {
        // Mark as failed
        setAttachedFiles((prev) =>
          prev.map((f) =>
            f.id === attachment.id
              ? {
                  ...f,
                  isUploading: false,
                  error: error instanceof Error ? error.message : 'Upload failed',
                }
              : f
          )
        );
      }
    }
  };

  // Remove attachment
  const handleRemoveFile = (id: string) => {
    setAttachedFiles((prev) => prev.filter((f) => f.id !== id));
  };

  // Handle paste (for images)
  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    const files: File[] = [];
    for (const item of items) {
      if (item.kind === 'file') {
        const file = item.getAsFile();
        if (file && isValidFileType(file)) {
          files.push(file);
        }
      }
    }

    if (files.length > 0) {
      e.preventDefault();
      handleFilesSelected(files);
    }
  };

  // Handle drag events
  const handleDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer?.files || []);
    if (files.length > 0) {
      handleFilesSelected(files);
    }
  };

  const handleSend = () => {
    // Require text message (attachments alone are not enough)
    if (message.trim() && !disabled && !hasUploadingFiles) {
      onSend(message.trim(), attachedFiles.length > 0 ? attachedFiles : undefined);
      setMessage('');
      setAttachedFiles([]);
      setShowSlashMenu(false);
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (showSlashMenu) {
      if (['ArrowUp', 'ArrowDown', 'Tab', 'Escape'].includes(e.key)) {
        return;
      }
      if (e.key === 'Enter' && !e.shiftKey) {
        return;
      }
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleCommandSelect = (command: SlashCommand) => {
    setMessage(command.prompt);
    setShowSlashMenu(false);
    textareaRef.current?.focus();
  };

  const handleCloseMenu = () => {
    setShowSlashMenu(false);
  };

  // Must have text message to send (attachments alone are not enough)
  const canSend = message.trim() && !hasUploadingFiles;

  return (
    <div
      ref={containerRef}
      className="relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Slash Commands Menu */}
      {showSlashMenu && (
        <SlashCommandsMenu
          query={message}
          onSelect={handleCommandSelect}
          onClose={handleCloseMenu}
          position={{ bottom: attachedFiles.length > 0 ? 120 : 48 }}
        />
      )}

      {/* Drag overlay */}
      {isDragOver && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg border-2 border-dashed border-[var(--accent-cyan)] bg-[var(--accent-cyan)]/10">
          <span className="text-sm text-[var(--accent-cyan)]">Drop files here</span>
        </div>
      )}

      {/* Input Container */}
      <div
        className={cn(
          'rounded-lg border border-[var(--border-default)] bg-[var(--bg-secondary)]',
          'focus-within:border-[var(--accent-cyan)] focus-within:ring-1 focus-within:ring-[var(--accent-cyan)]/20',
          isDragOver && 'border-[var(--accent-cyan)]'
        )}
      >
        {/* File Carousel */}
        {attachedFiles.length > 0 && (
          <div className="border-b border-[var(--border-subtle)]">
            <FileCarousel files={attachedFiles} onRemove={handleRemoveFile} />
          </div>
        )}

        {/* Text input row */}
        <div className="flex items-center gap-2 px-3 py-2">
          {/* Attachment Button */}
          <AttachmentButton
            onFilesSelected={handleFilesSelected}
            disabled={disabled}
            hasAttachments={attachedFiles.length > 0}
          />

          <textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={placeholder}
            disabled={disabled}
            rows={1}
            style={{ height: '20px' }}
            className={cn(
              'flex-1 resize-none bg-transparent text-sm text-[var(--text-primary)] leading-5 min-h-[20px] max-h-[120px]',
              'placeholder:text-[var(--text-muted)]',
              'focus:outline-none',
              'disabled:cursor-not-allowed disabled:opacity-50'
            )}
          />
          <button
            onClick={handleSend}
            disabled={disabled || !canSend}
            className={cn(
              'flex h-7 w-7 shrink-0 items-center justify-center rounded self-end',
              'bg-[var(--accent-cyan)] text-[var(--bg-primary)]',
              'transition-colors',
              'hover:bg-[var(--accent-teal)]',
              'disabled:opacity-30 disabled:cursor-not-allowed'
            )}
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
