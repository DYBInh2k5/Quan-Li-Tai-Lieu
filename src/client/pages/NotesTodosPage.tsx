import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pin, Plus, Trash2, CheckSquare, Square, StickyNote } from 'lucide-react';
import type { NoteItem, TodoItem, PriorityLevel } from '../../shared/types';
import { apiFetch, formatDate } from '../lib/api';
import { useToast } from '../contexts/ToastContext';

const NOTE_COLORS: Record<string, string> = {
  slate: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800',
  amber: 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60',
  sky: 'bg-sky-50 dark:bg-sky-950/30 border-sky-200 dark:border-sky-800/60',
  emerald: 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60',
};

export function NotesTodosPage() {
  const { notify } = useToast();
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteColor, setNoteColor] = useState('slate');

  const [todoTitle, setTodoTitle] = useState('');
  const [todoPriority, setTodoPriority] = useState<PriorityLevel>('normal');

  const loadAll = useCallback(async () => {
    try {
      const [n, t] = await Promise.all([
        apiFetch<NoteItem[]>('/api/notes'),
        apiFetch<TodoItem[]>('/api/todos'),
      ]);
      setNotes(n);
      setTodos(t);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải dữ liệu', 'error');
    }
  }, [notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const addNote = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<NoteItem>('/api/notes', {
        method: 'POST',
        body: JSON.stringify({ title: noteTitle, content: noteContent, color: noteColor }),
      });
      setNotes((prev) => [created, ...prev]);
      setNoteTitle('');
      setNoteContent('');
      notify('Đã lưu ghi chú', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi thêm ghi chú', 'error');
    }
  };

  const togglePin = async (note: NoteItem) => {
    try {
      const updated = await apiFetch<NoteItem>(`/api/notes/${note.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPinned: !note.isPinned }),
      });
      setNotes((prev) =>
        prev
          .map((n) => (n.id === note.id ? updated : n))
          .sort((a, b) => Number(b.isPinned) - Number(a.isPinned))
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi cập nhật', 'error');
    }
  };

  const deleteNote = async (id: number) => {
    try {
      await apiFetch(`/api/notes/${id}`, { method: 'DELETE' });
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xóa ghi chú', 'error');
    }
  };

  const addTodo = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<TodoItem>('/api/todos', {
        method: 'POST',
        body: JSON.stringify({ title: todoTitle, priority: todoPriority }),
      });
      setTodos((prev) => [created, ...prev]);
      setTodoTitle('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi thêm việc', 'error');
    }
  };

  const toggleTodo = async (todo: TodoItem) => {
    try {
      const updated = await apiFetch<TodoItem>(`/api/todos/${todo.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !todo.completed }),
      });
      setTodos((prev) => prev.map((t) => (t.id === todo.id ? updated : t)));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi cập nhật', 'error');
    }
  };

  const deleteTodo = async (id: number) => {
    try {
      await apiFetch(`/api/todos/${id}`, { method: 'DELETE' });
      setTodos((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xóa việc', 'error');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-5">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="text-base font-bold mb-3 flex items-center gap-2">
            <StickyNote className="w-4 h-4 text-amber-500" /> Ghi chú nhanh
          </h2>
          <form onSubmit={addNote} className="space-y-3">
            <input
              type="text"
              required
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Tiêu đề ghi chú..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <textarea
              rows={2}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Nội dung ghi chú..."
              className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {Object.keys(NOTE_COLORS).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNoteColor(c)}
                    className={`w-5 h-5 rounded-full border cursor-pointer ${
                      c === 'slate'
                        ? 'bg-slate-200'
                        : c === 'amber'
                        ? 'bg-amber-300'
                        : c === 'sky'
                        ? 'bg-sky-300'
                        : 'bg-emerald-300'
                    } ${noteColor === c ? 'ring-2 ring-indigo-500 ring-offset-1' : ''}`}
                    aria-label={c}
                  />
                ))}
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Lưu ghi chú
              </button>
            </div>
          </form>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {notes.map((n) => (
            <div
              key={n.id}
              className={`rounded-2xl border p-4 flex flex-col justify-between shadow-sm ${
                NOTE_COLORS[n.color] || NOTE_COLORS.slate
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <h3 className="font-semibold text-sm">{n.title}</h3>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => togglePin(n)}
                      className={`p-1 rounded-lg cursor-pointer ${
                        n.isPinned ? 'text-amber-500' : 'text-slate-400 hover:text-slate-600'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteNote(n.id)}
                      className="p-1 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                  {n.content}
                </p>
              </div>
              <p className="text-[11px] text-slate-400 mt-3">{formatDate(n.updatedAt)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm h-fit">
        <h2 className="text-base font-bold mb-3 flex items-center gap-2">
          <CheckSquare className="w-4 h-4 text-indigo-500" /> Việc cần làm
        </h2>
        <form onSubmit={addTodo} className="flex gap-2 mb-4">
          <input
            type="text"
            required
            value={todoTitle}
            onChange={(e) => setTodoTitle(e.target.value)}
            placeholder="Thêm việc mới..."
            className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
          <select
            value={todoPriority}
            onChange={(e) => setTodoPriority(e.target.value as PriorityLevel)}
            className="px-2 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          >
            <option value="low">Thấp</option>
            <option value="normal">Vừa</option>
            <option value="high">Cao</option>
          </select>
          <button
            type="submit"
            className="p-2 rounded-xl bg-indigo-600 text-white cursor-pointer"
            aria-label="Thêm"
          >
            <Plus className="w-4 h-4" />
          </button>
        </form>

        <div className="space-y-2">
          {todos.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">Danh sách trống.</p>
          ) : (
            todos.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60"
              >
                <button
                  onClick={() => toggleTodo(t)}
                  className="flex items-center gap-2.5 text-left flex-1 cursor-pointer"
                >
                  {t.completed ? (
                    <CheckSquare className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <span
                    className={`text-sm ${
                      t.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {t.title}
                  </span>
                </button>
                <button
                  onClick={() => deleteTodo(t.id)}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
