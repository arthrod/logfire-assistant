import type { ChatMessage } from '@/types';
import { MessageItem } from './MessageItem';

interface MessageListProps {
  messages: ChatMessage[];
}

/**
 * Check if a message has meaningful content to display.
 * Filter out empty assistant messages (no content, no tool calls, not streaming).
 */
function hasContent(message: ChatMessage): boolean {
  // User messages always have content
  if (message.role === 'user') return true;

  // Assistant message is valid if:
  // - It has text content, OR
  // - It has tool calls, OR
  // - It's currently streaming (will show "Thinking...")
  return !!(
    message.content?.trim() ||
    (message.toolCalls && message.toolCalls.length > 0) ||
    message.isStreaming
  );
}

export function MessageList({ messages }: MessageListProps) {
  // Filter out empty assistant messages
  const visibleMessages = messages.filter(hasContent);

  return (
    <div className="flex flex-col">
      {visibleMessages.map((message, index) => {
        // Show avatar only for first message in a sequence of same-role messages
        const prevMessage = index > 0 ? visibleMessages[index - 1] : null;
        const isFirstInGroup = !prevMessage || prevMessage.role !== message.role;

        return <MessageItem key={message.id} message={message} showAvatar={isFirstInGroup} />;
      })}
    </div>
  );
}
