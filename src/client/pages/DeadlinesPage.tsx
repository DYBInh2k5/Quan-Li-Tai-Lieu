import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarClock, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import type { DeadlineItem, DeadlineType, PriorityLevel } from '../../shared/types';
import { apiFetch, formatDate } from '../lib/api';
import { useToast } from '../contexts/ToastContext';

const TYPE_LABELS: Record<DeadlineType, string> = {
  deadline: 'Deadline',
  meeting: 'Họp',
  exam: 'Kiểm tra',
  event: 'Sự kiện',
};

const PRIORITY_COLORS: Record<PriorityLevel, string> = {
  low: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  normal: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  high: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
};

export function DeadlinesPage() {
  const { notify } = useToast();
  const [items, setItems] = useState<DeadlineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadlineDate, setDeadlineDate] = useState('');
  const [type, setType] = useState<DeadlineType>('deadline');
  const [priority, setPriority] = useState<PriorityLevel>('normal');

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<DeadlineItem[]>('/api/deadlines');
      setItems(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải lịch hẹn', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<DeadlineItem>('/api/deadlines', {
        method: 'POST',
        body: JSON.stringify({ title, description, deadlineDate, type, priority }),
      });
      setItems((prev) => [...prev, created]);
      setShowModal(false);
      setTitle('');
      setDescription('');
      setDeadlineDate('');
      notify('Đã thêm lịch hẹn', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tạo lịch hẹn', 'error');
    }
  };

  const toggleComplete = async (item: DeadlineItem) => {
    const nextStatus = item.status === 'completed' ? 'upcoming' : 'completed';
    try {
      const updated = await apiFetch<DeadlineItem>(`/api/deadlines/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setItems((prev) => prev.map((it) => (it.id === item.id ? updated : it)));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Cập nhật thất bại', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Xóa lịch hẹn này?')) return;
    try {
      await apiFetch(`/api/deadlines/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((it) => it.id !== id));
      notify('Đã xóa lịch hẹn', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xóa', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Lịch hẹn &amp; Deadline</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Theo dõi hạn nộp bài, lịch họp và kiểm tra
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Thêm lịch hẹn
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center">
          <CalendarClock className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
          <p className="text-sm text-slate-500">Chưa có lịch hẹn nào.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((it) => (
            <div
              key={it.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${PRIORITY_COLORS[it.priority]}`}>
                    {TYPE_LABELS[it.type]}
                  </span>
                  <h3
                    className={`font-semibold ${
                      it.status === 'completed' ? 'line-through text-slate-400' : ''
                    }`}
                  >
                    {it.title}
                  </h3>
                  {it.status === 'completed' ? (
                    <span className="px-2 py-0.5 rounded-full text-xs bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      Hoàn thành
                    </span>
                  ) : it.status === 'overdue' ? (
                    <span className="px-2 py-0.5 rounded-full text-xs bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                      Quá hạn
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-xs bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                      Sắp tới
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">{formatDate(it.deadlineDate)}</p>
                {it.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">{it.description}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => toggleComplete(it)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    it.status === 'completed'
                      ? 'border border-slate-200 dark:border-slate-700 text-slate-600'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {it.status === 'completed' ? 'Mở lại' : 'Hoàn thành'}
                </button>
                <button
                  onClick={() => handleDelete(it.id)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Thêm lịch hẹn</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Tiêu đề</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Thời gian</label>
                <input
                  type="datetime-local"
                  required
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Loại</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as DeadlineType)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {Object.entries(TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Ưu tiên</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="low">Thấp</option>
                    <option value="normal">Bình thường</option>
                    <option value="high">Cao</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Mô tả</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white cursor-pointer"
                >
                  Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
