import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import type { CommentItem } from '../../shared/types';
import { apiFetch, formatDate } from '../lib/api';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

interface CommentsPanelProps {
  entityType: 'document' | 'assignment';
  entityId: number;
}

export function CommentsPanel({ entityType, entityId }: CommentsPanelProps) {
  const { user } = useAuth();
  const { notify } = useToast();
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<CommentItem[]>(`/api/comments/${entityType}/${entityId}`);
      setComments(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải bình luận', 'error');
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId, notify]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setSending(true);
    try {
      const created = await apiFetch<CommentItem>(`/api/comments/${entityType}/${entityId}`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
      setComments((prev) => [...prev, created]);
      setContent('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể gửi bình luận', 'error');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/api/comments/${id}`, { method: 'DELETE' });
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xóa bình luận', 'error');
    }
  };

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-indigo-500" />
        Bình luận ({comments.length})
      </h3>

      <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
        {loading ? (
          <p className="text-xs text-slate-400">Đang tải bình luận...</p>
        ) : comments.length === 0 ? (
          <p className="text-xs text-slate-400">Chưa có bình luận nào.</p>
        ) : (
          comments.map((c) => {
            const canDelete =
              c.userId === user?.id || user?.role === 'admin' || user?.role === 'teacher';
            return (
              <div
                key={c.id}
                className="rounded-xl bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {c.userName}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400">{formatDate(c.createdAt)}</span>
                    {canDelete && (
                      <button
                        onClick={() => handleDelete(c.id)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Xóa bình luận"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{c.content}</p>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Viết bình luận..."
          className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={sending || !content.trim()}
          className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 cursor-pointer"
          aria-label="Gửi"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
