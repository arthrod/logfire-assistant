import { FileText, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export interface AttachedFile {
  id: string;
  file: File;
  preview?: string; // Data URL for images
  isUploading: boolean;
  uploadProgress?: number;
  uploadedUrl?: string;
  storagePath?: string; // Backend storage path for linking to message
  error?: string;
}

interface FileCarouselProps {
  files: AttachedFile[];
  onRemove: (id: string) => void;
}

export function FileCarousel({ files, onRemove }: FileCarouselProps) {
  if (files.length === 0) return null;

  return (
    <div className="flex gap-2 p-2 overflow-x-auto scrollbar-thin">
      {files.map((file) => (
        <FilePreviewCard key={file.id} file={file} onRemove={() => onRemove(file.id)} />
      ))}
    </div>
  );
}

interface FilePreviewCardProps {
  file: AttachedFile;
  onRemove: () => void;
}

function FilePreviewCard({ file, onRemove }: FilePreviewCardProps) {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const isImage = file.file.type.startsWith('image/');
  const isPdf = file.file.type === 'application/pdf';

  // Generate preview for images
  useEffect(() => {
    if (isImage && !file.preview) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file.file);
    } else if (file.preview) {
      setImagePreview(file.preview);
    }
  }, [file, isImage]);

  // Format file size
  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div
      className={cn(
        'relative shrink-0 rounded-lg border border-[var(--border-default)] bg-[var(--bg-tertiary)]',
        'overflow-hidden group',
        file.error && 'border-[var(--accent-red)]'
      )}
    >
      {/* Remove button */}
      <button
        onClick={onRemove}
        disabled={file.isUploading}
        className={cn(
          'absolute top-1 right-1 z-10 p-1 rounded-full',
          'bg-[var(--bg-primary)]/80 hover:bg-[var(--bg-primary)]',
          'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
          'opacity-0 group-hover:opacity-100 transition-opacity',
          file.isUploading && 'hidden'
        )}
      >
        <X className="h-3 w-3" />
      </button>

      {/* Loading overlay */}
      {file.isUploading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--bg-primary)]/60">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-cyan)]" />
        </div>
      )}

      {/* Error indicator */}
      {file.error && (
        <div className="absolute bottom-0 left-0 right-0 z-10 px-1.5 py-0.5 bg-[var(--accent-red)]/90 text-white text-2xs truncate">
          {file.error}
        </div>
      )}

      {/* Content */}
      {isImage ? (
        <div className="w-16 h-16">
          {imagePreview ? (
            <img src={imagePreview} alt={file.file.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <ImageIcon className="h-6 w-6 text-[var(--text-muted)]" />
            </div>
          )}
        </div>
      ) : (
        <div className="w-24 h-16 p-2 flex flex-col items-center justify-center">
          <FileText
            className={cn(
              'h-5 w-5 mb-1',
              isPdf ? 'text-[var(--accent-red)]' : 'text-[var(--accent-cyan)]'
            )}
          />
          <span className="text-2xs text-[var(--text-muted)] truncate max-w-full">
            {file.file.name.length > 12
              ? `${file.file.name.slice(0, 9)}...${file.file.name.slice(-3)}`
              : file.file.name}
          </span>
          <span className="text-2xs text-[var(--text-muted)]">{formatSize(file.file.size)}</span>
        </div>
      )}
    </div>
  );
}
