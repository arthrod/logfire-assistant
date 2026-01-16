import { Check, Copy, Download } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

interface ChartImageProps {
  src: string;
  alt: string;
}

export function ChartImage({ src, alt }: ChartImageProps) {
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const handleCopy = async () => {
    try {
      // Fetch the image and convert to blob
      const response = await fetch(src);
      const blob = await response.blob();

      // Copy to clipboard
      await navigator.clipboard.write([
        new ClipboardItem({
          [blob.type]: blob,
        }),
      ]);

      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy image:', err);
      // Fallback: try to copy the URL
      try {
        await navigator.clipboard.writeText(src);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        console.error('Failed to copy image URL');
      }
    }
  };

  const handleDownload = async () => {
    try {
      setDownloading(true);

      // Fetch the image
      const response = await fetch(src);
      const blob = await response.blob();

      // Create download link
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pydra-chart-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download image:', err);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="group/chart relative rounded-lg overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-secondary)]">
      {/* Action buttons - visible on hover */}
      <div
        className={cn(
          'absolute top-2 right-2 flex gap-1.5 z-10',
          'opacity-0 group-hover/chart:opacity-100 transition-opacity'
        )}
      >
        <button
          onClick={handleCopy}
          className={cn(
            'p-1.5 rounded-md',
            'bg-[var(--bg-primary)]/90 backdrop-blur-sm border border-[var(--border-subtle)]',
            'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
            'transition-colors',
            copied && 'text-[var(--accent-green)]'
          )}
          title={copied ? 'Copied!' : 'Copy image'}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
        <button
          onClick={handleDownload}
          disabled={downloading}
          className={cn(
            'p-1.5 rounded-md',
            'bg-[var(--bg-primary)]/90 backdrop-blur-sm border border-[var(--border-subtle)]',
            'text-[var(--text-muted)] hover:text-[var(--text-primary)]',
            'transition-colors',
            downloading && 'opacity-50'
          )}
          title="Download image"
        >
          <Download className={cn('h-3.5 w-3.5', downloading && 'animate-pulse')} />
        </button>
      </div>

      <img src={src} alt={alt} className="w-full h-auto" loading="lazy" />
    </div>
  );
}
