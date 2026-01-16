import {
  AlertCircle,
  ArrowLeft,
  FolderKanban,
  Loader2,
  MessageSquare,
  Pin,
  PinOff,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, type Conversation } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useChatStore } from '@/stores/chat-store';
import { useProjectsStore } from '@/stores/projects-store';
import type { ChatMessage, MessageSegment, ToolCall } from '@/types';
import { ConfirmModal } from './ConfirmModal';

// Detect Mac for shortcut display
const isMac = typeof navigator !== 'undefined' && navigator.platform.includes('Mac');

interface ConversationListProps {
  onClose: () => void;
}

export function ConversationList({ onClose }: ConversationListProps) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadingConversationId, setLoadingConversationId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pinningId, setPinningId] = useState<string | null>(null);
  const [conversationToDelete, setConversationToDelete] = useState<Conversation | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);

  const { projects } = useProjectsStore();
  const { conversationId: currentConversationId, loadConversation, clearMessages } = useChatStore();

  const fetchConversations = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const result = await api.listConversations(0, 100, {
        projectId: selectedProjectId || undefined,
        search: searchQuery || undefined,
      });
      setConversations(result.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load conversations');
    } finally {
      setLoading(false);
    }
  }, [selectedProjectId, searchQuery]);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Load projects if not loaded
  useEffect(() => {
    if (projects.length === 0) {
      api
        .listProjects()
        .then(({ items }) => useProjectsStore.getState().setProjects(items))
        .catch((e) => console.error('Failed to load projects:', e));
    }
  }, [projects.length]);

  const handleSelectConversation = async (conv: Conversation) => {
    if (conv.id === currentConversationId) {
      onClose();
      return;
    }

    setLoadingConversationId(conv.id);
    try {
      const fullConversation = await api.getConversation(conv.id);

      // Convert API messages to ChatMessage format
      const chatMessages: ChatMessage[] = (fullConversation.messages || []).map((msg) => {
        const toolCalls: ToolCall[] = (msg.tool_calls || []).map((tc) => ({
          id: tc.id,
          name: tc.tool_name,
          args: tc.args,
          result: tc.result,
          status: tc.status === 'failed' ? 'error' : tc.status,
          chartUrl: tc.chart_url ?? undefined,
        }));

        const segments: MessageSegment[] | undefined =
          msg.segments?.length > 0
            ? msg.segments.map(
                (seg): MessageSegment => ({
                  id: seg.id,
                  sequence: seg.sequence,
                  segment_type: seg.segment_type,
                  content: seg.content ?? undefined,
                  tool_call_id: seg.tool_call_id ?? undefined,
                })
              )
            : undefined;

        // Convert attachments
        const attachments =
          msg.attachments?.length > 0
            ? msg.attachments.map((att) => ({
                id: att.id,
                filename: att.filename,
                contentType: att.content_type,
                fileSize: att.file_size,
                url: api.getAttachmentUrl(att.url),
              }))
            : undefined;

        return {
          id: msg.id,
          role: msg.role,
          content: msg.content,
          timestamp: new Date(msg.created_at),
          toolCalls,
          segments,
          attachments,
          isStreaming: false,
        };
      });

      loadConversation(conv.id, chatMessages);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load conversation');
    } finally {
      setLoadingConversationId(null);
    }
  };

  const handleNewConversation = () => {
    clearMessages();
    onClose();
  };

  const handleDeleteConversation = (e: React.MouseEvent, conv: Conversation) => {
    e.stopPropagation();
    setConversationToDelete(conv);
  };

  const confirmDeleteConversation = async () => {
    if (!conversationToDelete) return;

    const conv = conversationToDelete;
    setConversationToDelete(null);
    setDeletingId(conv.id);

    try {
      await api.deleteConversation(conv.id);
      setConversations((prev) => prev.filter((c) => c.id !== conv.id));

      if (conv.id === currentConversationId) {
        clearMessages();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete conversation');
    } finally {
      setDeletingId(null);
    }
  };

  const handleTogglePin = async (e: React.MouseEvent, conv: Conversation) => {
    e.stopPropagation();
    setPinningId(conv.id);

    try {
      const updated = await api.updateConversation(conv.id, {
        is_pinned: !conv.is_pinned,
      });
      setConversations((prev) =>
        prev
          .map((c) => (c.id === conv.id ? updated : c))
          .sort((a, b) => {
            // Pinned first
            if (a.is_pinned !== b.is_pinned) {
              return a.is_pinned ? -1 : 1;
            }
            // Then by updated_at
            return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
          })
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update conversation');
    } finally {
      setPinningId(null);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffDays === 1) {
      return 'Yesterday';
    } else if (diffDays < 7) {
      return date.toLocaleDateString([], { weekday: 'short' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  // Get unique projects from conversations for the filter dropdown
  const projectOptions = projects.map((p) => ({
    id: p.id,
    name: p.name,
  }));

  // Helper to highlight search matches in text
  const highlightMatch = (text: string, query: string) => {
    if (!query) return text;
    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, i) =>
      regex.test(part) ? (
        <span key={i} className="text-[var(--text-primary)] font-medium">
          {part}
        </span>
      ) : (
        part
      )
    );
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[var(--bg-primary)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2">
        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            className={cn(
              'flex h-7 w-7 items-center justify-center rounded',
              'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            )}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-medium text-[var(--text-primary)]">Conversations</span>
        </div>
        <button
          onClick={handleNewConversation}
          className={cn(
            'flex h-7 items-center gap-1.5 rounded px-2',
            'bg-[var(--accent-cyan)] text-[var(--bg-primary)]',
            'hover:bg-[var(--accent-teal)] transition-colors',
            'text-xs font-medium'
          )}
          title={`New conversation (${isMac ? '⌘N' : 'Ctrl+N'})`}
        >
          <Plus className="h-3.5 w-3.5" />
          New
          <kbd className="ml-1 text-2xs opacity-70 font-mono">{isMac ? '⌘N' : '^N'}</kbd>
        </button>
      </div>

      {/* Search and Filter Bar */}
      <div className="border-b border-[var(--border-default)] bg-[var(--bg-secondary)] px-3 py-2 space-y-2">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search conversations..."
            className={cn(
              'w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-tertiary)]',
              'pl-8 pr-8 py-1.5 text-xs text-[var(--text-primary)]',
              'placeholder:text-[var(--text-muted)]',
              'focus:border-[var(--accent-cyan)] focus:outline-none'
            )}
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Project Filter */}
        <div className="flex items-center gap-2">
          <FolderKanban className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <select
            value={selectedProjectId || ''}
            onChange={(e) => setSelectedProjectId(e.target.value || null)}
            className={cn(
              'flex-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-tertiary)]',
              'px-2 py-1.5 text-xs text-[var(--text-primary)]',
              'focus:border-[var(--accent-cyan)] focus:outline-none',
              'cursor-pointer'
            )}
          >
            <option value="">All Projects</option>
            {projectOptions.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[var(--text-muted)]" />
          </div>
        ) : error ? (
          <div className="p-4">
            <div className="flex items-center gap-2 rounded-lg bg-[var(--accent-red)]/10 px-3 py-2 text-sm text-[var(--accent-red)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          </div>
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <MessageSquare className="h-10 w-10 text-[var(--text-muted)] mb-3" />
            <p className="text-sm text-[var(--text-muted)]">
              {searchQuery || selectedProjectId
                ? 'No matching conversations'
                : 'No conversations yet'}
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {searchQuery || selectedProjectId
                ? 'Try adjusting your filters'
                : 'Start a new chat to begin'}
            </p>
          </div>
        ) : (
          <div className="py-2">
            {conversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => handleSelectConversation(conv)}
                disabled={loadingConversationId === conv.id || deletingId === conv.id}
                className={cn(
                  'group flex w-full items-center gap-3 px-3 py-2.5',
                  'text-left transition-colors',
                  conv.id === currentConversationId
                    ? 'bg-[var(--bg-active)]'
                    : 'hover:bg-[var(--bg-hover)]',
                  'disabled:opacity-50'
                )}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--bg-tertiary)] relative">
                  {loadingConversationId === conv.id ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-cyan)]" />
                  ) : (
                    <MessageSquare className="h-4 w-4 text-[var(--text-muted)]" />
                  )}
                  {/* Pinned indicator */}
                  {conv.is_pinned && (
                    <div className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-[var(--accent-yellow)] flex items-center justify-center">
                      <Pin className="h-2 w-2 text-[var(--bg-primary)]" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'truncate text-sm',
                        conv.id === currentConversationId
                          ? 'text-[var(--accent-cyan)] font-medium'
                          : 'text-[var(--text-primary)]'
                      )}
                    >
                      {conv.title || 'New conversation'}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      {conv.project_name && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-2xs bg-[var(--accent-cyan)]/10 text-[var(--accent-cyan)]">
                          {conv.project_name}
                        </span>
                      )}
                      <span className="text-2xs text-[var(--text-muted)]">
                        {formatDate(conv.updated_at)}
                      </span>
                    </div>
                  </div>
                  {/* Message preview / search snippet */}
                  {conv.search_snippet && (
                    <div className="mt-1 text-2xs text-[var(--text-muted)] line-clamp-2 leading-relaxed">
                      {searchQuery
                        ? highlightMatch(conv.search_snippet, searchQuery)
                        : conv.search_snippet}
                    </div>
                  )}
                </div>

                {/* Action buttons */}
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  {/* Pin/Unpin button */}
                  <button
                    onClick={(e) => handleTogglePin(e, conv)}
                    disabled={pinningId === conv.id}
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded',
                      conv.is_pinned
                        ? 'text-[var(--accent-yellow)] hover:bg-[var(--accent-yellow)]/10'
                        : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                      'transition-all'
                    )}
                    title={conv.is_pinned ? 'Unpin' : 'Pin'}
                  >
                    {pinningId === conv.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : conv.is_pinned ? (
                      <PinOff className="h-3.5 w-3.5" />
                    ) : (
                      <Pin className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {/* Delete button */}
                  <button
                    onClick={(e) => handleDeleteConversation(e, conv)}
                    disabled={deletingId === conv.id}
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded',
                      'text-[var(--text-muted)] hover:bg-[var(--accent-red)]/10 hover:text-[var(--accent-red)]',
                      'transition-all'
                    )}
                  >
                    {deletingId === conv.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Delete Conversation Confirmation */}
      <ConfirmModal
        isOpen={conversationToDelete !== null}
        title="Delete Conversation"
        message={`Are you sure you want to delete "${conversationToDelete?.title || 'this conversation'}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={confirmDeleteConversation}
        onCancel={() => setConversationToDelete(null)}
      />
    </div>
  );
}
