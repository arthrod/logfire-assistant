import { FileText, Image as ImageIcon, User } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useSettingsStore } from '@/stores/settings-store';
import type { ChatMessage, MessageAttachment, ToolCall } from '@/types';
import { ChartImage } from './ChartImage';
import { INLINE_TOOLS, InlineToolDisplay } from './InlineToolDisplay';
import { MarkdownContent } from './MarkdownContent';
import { ToolCallCard } from './ToolCallCard';

interface MessageItemProps {
  message: ChatMessage;
  showAvatar?: boolean;
}

// Helper to find a tool call by its ID
function findToolCall(toolCalls: ToolCall[] | undefined, toolCallId: string): ToolCall | undefined {
  return toolCalls?.find((tc) => tc.id === toolCallId);
}

// Helper to format file size
function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Attachment preview component
function AttachmentPreview({ attachment }: { attachment: MessageAttachment }) {
  const isImage = attachment.contentType.startsWith('image/');
  const isPdf = attachment.contentType === 'application/pdf';

  const handleClick = () => {
    const url = attachment.url || attachment.preview;
    if (url) {
      window.open(url, '_blank');
    }
  };

  if (isImage) {
    const imageUrl = attachment.preview || attachment.url;
    return (
      <button
        onClick={handleClick}
        className="relative w-16 h-16 rounded-lg overflow-hidden border border-[var(--border-default)] hover:border-[var(--accent-cyan)] transition-colors cursor-pointer"
        title={`Open ${attachment.filename}`}
      >
        {imageUrl ? (
          <img src={imageUrl} alt={attachment.filename} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-[var(--bg-tertiary)]">
            <ImageIcon className="h-6 w-6 text-[var(--text-muted)]" />
          </div>
        )}
      </button>
    );
  }

  return (
    <button
      onClick={handleClick}
      className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-tertiary)] hover:border-[var(--accent-cyan)] transition-colors cursor-pointer"
      title={`Open ${attachment.filename}`}
    >
      <FileText
        className={cn('h-4 w-4', isPdf ? 'text-[var(--accent-red)]' : 'text-[var(--accent-cyan)]')}
      />
      <div className="flex flex-col items-start">
        <span className="text-xs text-[var(--text-primary)] truncate max-w-[100px]">
          {attachment.filename}
        </span>
        <span className="text-2xs text-[var(--text-muted)]">{formatSize(attachment.fileSize)}</span>
      </div>
    </button>
  );
}

export function MessageItem({ message, showAvatar = true }: MessageItemProps) {
  const isUser = message.role === 'user';
  const isStreaming = message.isStreaming;
  const hasToolCalls = message.toolCalls && message.toolCalls.length > 0;
  const hasSegments = message.segments && message.segments.length > 0;
  // Only show "Thinking..." if streaming, no content, and no tool calls yet
  const showThinking = isStreaming && !message.content && !hasToolCalls;

  // Track if cursor should be visible (hides after 1s of no updates)
  const [showCursor, setShowCursor] = useState(true);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastContentRef = useRef(message.content);

  useEffect(() => {
    // If content changed, show cursor and reset timeout
    if (message.content !== lastContentRef.current) {
      lastContentRef.current = message.content;
      setShowCursor(true);

      // Clear existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      // Hide cursor after 1 second of no updates
      timeoutRef.current = setTimeout(() => {
        setShowCursor(false);
      }, 1000);
    }

    // If not streaming anymore, hide cursor
    if (!isStreaming) {
      setShowCursor(false);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    }

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [message.content, isStreaming]);

  const { backendUrl, authToken } = useSettingsStore();

  // Don't render empty assistant messages (no content, no tool calls, not streaming)
  if (!isUser && !message.content?.trim() && !hasToolCalls && !isStreaming) {
    return null;
  }

  // Collect chart URLs from tool calls
  const chartUrls =
    message.toolCalls
      ?.filter((tc) => tc.chartUrl)
      .map((tc) => ({
        id: tc.id,
        url: tc.chartUrl!,
        name: tc.name,
      })) ?? [];

  return (
    <div
      className={cn(
        'group flex gap-3',
        isUser ? 'flex-row-reverse py-3' : showAvatar ? 'pt-4 pb-1' : 'py-1'
      )}
    >
      {/* Avatar - aligned to top, or spacer when hidden for continuation messages */}
      {showAvatar ? (
        isUser ? (
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--bg-tertiary)] text-[var(--text-secondary)] self-start mt-0.5">
            <User className="h-3.5 w-3.5" />
          </div>
        ) : (
          <img
            src="/icons/icon-32.png"
            alt="Pydra"
            className="h-6 w-6 shrink-0 self-start mt-0.5"
          />
        )
      ) : (
        // Spacer to maintain alignment with avatar-containing messages
        <div className="w-6 shrink-0" />
      )}

      {/* Content */}
      <div
        className={cn('flex flex-1 flex-col min-w-0', isUser ? 'items-end max-w-[85%]' : 'gap-3')}
      >
        {/* Render based on segments if present, otherwise use legacy flat rendering */}
        {hasSegments ? (
          // Segment-based rendering (preserves streaming order from database)
          <div className="flex flex-col gap-3 w-full">
            {message.segments?.map((segment) => {
              if (segment.segment_type === 'text' && segment.content) {
                return (
                  <div
                    key={segment.id}
                    className="text-[13px] text-[var(--text-primary)] leading-relaxed"
                  >
                    <MarkdownContent content={segment.content} />
                  </div>
                );
              } else if (segment.segment_type === 'tool_call' && segment.tool_call_id) {
                const toolCall = findToolCall(message.toolCalls, segment.tool_call_id);
                if (toolCall) {
                  if (INLINE_TOOLS.includes(toolCall.name)) {
                    return <InlineToolDisplay key={segment.id} toolCall={toolCall} />;
                  } else {
                    return <ToolCallCard key={segment.id} toolCall={toolCall} />;
                  }
                }
              }
              return null;
            })}
          </div>
        ) : (
          // Legacy flat rendering (for streaming and old messages without segments)
          <>
            {/* Message content */}
            {(message.content || showThinking) && (
              <div
                className={cn(
                  'text-[13px] leading-relaxed',
                  isUser
                    ? 'rounded-2xl rounded-tr-md px-3.5 py-2.5 bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                    : 'text-[var(--text-primary)]'
                )}
              >
                {message.content ? (
                  <div className={cn(isStreaming && showCursor && 'streaming-cursor')}>
                    <MarkdownContent content={message.content} />
                  </div>
                ) : (
                  <span
                    className={cn(showCursor && 'streaming-cursor', 'text-[var(--text-muted)]')}
                  >
                    Thinking...
                  </span>
                )}
              </div>
            )}

            {/* User attachments */}
            {isUser && message.attachments && message.attachments.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2 justify-end">
                {message.attachments.map((attachment) => (
                  <AttachmentPreview key={attachment.id} attachment={attachment} />
                ))}
              </div>
            )}

            {/* Tool calls */}
            {message.toolCalls && message.toolCalls.length > 0 && (
              <div className="flex w-full flex-col gap-2 mt-1">
                {/* Inline tools (query_logfire_data, generate_chart, write_todos) */}
                {message.toolCalls
                  .filter((tc) => INLINE_TOOLS.includes(tc.name))
                  .map((toolCall) => (
                    <InlineToolDisplay key={toolCall.id} toolCall={toolCall} />
                  ))}
                {/* Standard tool cards for other tools */}
                {message.toolCalls
                  .filter((tc) => !INLINE_TOOLS.includes(tc.name))
                  .map((toolCall) => (
                    <ToolCallCard key={toolCall.id} toolCall={toolCall} />
                  ))}
              </div>
            )}
          </>
        )}

        {/* Chart images - always shown at the end */}
        {chartUrls.length > 0 && (
          <div className="flex w-full flex-col gap-3 mt-3">
            {chartUrls.map((chart) => {
              // Build full URL with auth token
              const fullUrl = `${backendUrl}${chart.url}`;
              const urlWithAuth = authToken ? `${fullUrl}?token=${authToken}` : fullUrl;

              return (
                <ChartImage key={chart.id} src={urlWithAuth} alt={`Chart from ${chart.name}`} />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
