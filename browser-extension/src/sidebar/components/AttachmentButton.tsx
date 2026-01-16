import { Paperclip } from 'lucide-react';
import { useRef } from 'react';
import { cn } from '@/lib/utils';

interface AttachmentButtonProps {
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
  hasAttachments?: boolean;
}

// Supported file types
const ACCEPTED_TYPES = {
  images: ['image/png', 'image/jpeg', 'image/gif', 'image/webp'],
  documents: ['application/pdf', 'text/plain', 'text/markdown'],
};

const ACCEPT_STRING = [...ACCEPTED_TYPES.images, ...ACCEPTED_TYPES.documents].join(',');

export function AttachmentButton({
  onFilesSelected,
  disabled = false,
  hasAttachments = false,
}: AttachmentButtonProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleClick = () => {
    if (!disabled) {
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      onFilesSelected(files);
    }
    // Reset input so same file can be selected again
    e.target.value = '';
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT_STRING}
        multiple
        onChange={handleFileChange}
        className="hidden"
      />
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled}
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded',
          'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
          'hover:bg-[var(--bg-hover)] transition-colors',
          disabled && 'opacity-50 cursor-not-allowed',
          hasAttachments && 'text-[var(--accent-cyan)]'
        )}
        title="Attach files or images"
      >
        <Paperclip className="h-4 w-4" />
      </button>
    </>
  );
}

export { ACCEPTED_TYPES };
