import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Plus,
  Search,
  Download,
  Trash2,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  X,
  MessageSquare,
} from 'lucide-react';
import type { AssignmentItem } from '../../shared/types';
import { apiFetch, formatBytes, formatDate } from '../lib/api';
import { tryDirectBlobUpload } from '../lib/upload';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { CommentsPanel } from '../components/CommentsPanel';

export function AssignmentsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const canGrade = user?.role === 'admin' || user?.role === 'teacher';

  const [items, setItems] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');

  const [showSubmit, setShowSubmit] = useState(false);
  const [title, setTitle] = useState('');
  const [studentName, setStudentName] = useState(user?.fullName || '');
  const [studentEmail, setStudentEmail] = useState(user?.email || '');
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [gradingItem, setGradingItem] = useState<AssignmentItem | null>(null);
  const [gradeValue, setGradeValue] = useState('');
  const [feedback, setFeedback] = useState('');
  const [commentItem, setCommentItem] = useState<AssignmentItem | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ status, sort });
      if (search.trim()) params.set('search', search.trim());
      const data = await apiFetch<AssignmentItem[]>(`/api/assignments?${params.toString()}`);
      setItems(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải bài tập', 'error');
    } finally {
      setLoading(false);
    }
  }, [status, sort, search, notify]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const handleSubmitAssignment = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      notify('Vui lòng chọn tệp bài tập', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const direct = await tryDirectBlobUpload(file, 'assignments');
      if (direct) {
        await apiFetch('/api/assignments/metadata', {
          method: 'POST',
          body: JSON.stringify({
            title,
            studentName,
            studentEmail,
            note,
            fileName: direct.fileName,
            fileUrl: direct.fileUrl,
            fileSize: direct.fileSize,
          }),
        });
      } else {
        const form = new FormData();
        form.append('file', file);
        form.append('title', title);
        form.append('studentName', studentName);
        form.append('studentEmail', studentEmail);
        form.append('note', note);
        await apiFetch('/api/assignments', { method: 'POST', body: form });
      }
      notify('Nộp bài tập thành công', 'success');
      setShowSubmit(false);
      setTitle('');
      setNote('');
      setFile(null);
      await loadItems();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Nộp bài thất bại', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGrade = async (e: FormEvent) => {
    e.preventDefault();
    if (!gradingItem) return;
    try {
      const updated = await apiFetch<AssignmentItem>(`/api/assignments/${gradingItem.id}/grade`, {
        method: 'PATCH',
        body: JSON.stringify({ grade: Number(gradeValue), feedback }),
      });
      setItems((prev) => prev.map((it) => (it.id === updated.id ? updated : it)));
      setGradingItem(null);
      notify('Đã chấm điểm bài tập', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Chấm điểm thất bại', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Xóa bài tập này?')) return;
    try {
      await apiFetch(`/api/assignments/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((it) => it.id !== id));
      notify('Đã xóa bài tập', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xóa thất bại', 'error');
    }
  };

  const exportCsv = () => {
    const headers = ['ID', 'Tiêu đề', 'Học sinh', 'Email', 'Trạng thái', 'Điểm', 'Nhận xét', 'Ngày nộp'];
    const rows = items.map((it) => [
      it.id,
      `"${it.title.replace(/"/g, '""')}"`,
      `"${it.studentName.replace(/"/g, '""')}"`,
      it.studentEmail || '',
      it.status === 'graded' ? 'Đã chấm' : 'Chờ chấm',
      it.grade ?? '',
      `"${(it.feedback || '').replace(/"/g, '""')}"`,
      formatDate(it.submitDate),
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `bai-tap-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Quản lý bài tập</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Nộp bài, theo dõi trạng thái và chấm điểm trực tuyến
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={exportCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            Xuất CSV
          </button>
          <button
            onClick={() => setShowSubmit(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nộp bài tập
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên bài tập hoặc học sinh..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
        >
          <option value="all">Tất cả trạng thái</option>
          <option value="pending">Chờ chấm</option>
          <option value="graded">Đã chấm</option>
        </select>
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
        >
          <option value="newest">Mới nhất</option>
          <option value="oldest">Cũ nhất</option>
          <option value="grade-high">Điểm cao nhất</option>
          <option value="grade-low">Điểm thấp nhất</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center text-sm text-slate-500">
          Chưa có bài tập nào.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((it) => (
            <div
              key={it.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-slate-900 dark:text-white">{it.title}</h3>
                  {it.status === 'graded' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Đã chấm: {it.grade}/10
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                      <Clock className="w-3.5 h-3.5" /> Chờ chấm
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Học sinh: <span className="font-medium text-slate-700 dark:text-slate-200">{it.studentName}</span> •{' '}
                  {it.fileName} ({formatBytes(it.fileSize)}) • Nộp lúc {formatDate(it.submitDate)}
                </p>
                {it.note && <p className="text-xs text-slate-600 dark:text-slate-400">Ghi chú: {it.note}</p>}
                {it.feedback && (
                  <p className="text-xs text-indigo-600 dark:text-indigo-400">
                    Nhận xét ({it.gradedBy}): {it.feedback}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {canGrade && (
                  <button
                    onClick={() => {
                      setGradingItem(it);
                      setGradeValue(it.grade !== null ? String(it.grade) : '');
                      setFeedback(it.feedback || '');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    {it.status === 'graded' ? 'Sửa điểm' : 'Chấm điểm'}
                  </button>
                )}
                <button
                  onClick={() => setCommentItem(it)}
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  title="Bình luận"
                >
                  <MessageSquare className="w-4 h-4" />
                </button>
                <a
                  href={it.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  title="Tải bài nộp"
                >
                  <Download className="w-4 h-4" />
                </a>
                {(it.userId === user?.id || canGrade) && (
                  <button
                    onClick={() => handleDelete(it.id)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950 cursor-pointer"
                    title="Xóa"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showSubmit && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Nộp bài tập</h2>
              <button onClick={() => setShowSubmit(false)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmitAssignment} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Tên bài tập</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Bài tập tuần 1"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Họ tên học sinh</label>
                  <input
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Email</label>
                  <input
                    type="email"
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Tệp bài làm</label>
                <input
                  type="file"
                  required
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="w-full text-sm file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Ghi chú</label>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSubmit(false)}
                  className="px-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 text-white cursor-pointer"
                >
                  {submitting ? 'Đang nộp...' : 'Gửi bài'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {gradingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Chấm điểm: {gradingItem.studentName}</h2>
              <button onClick={() => setGradingItem(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleGrade} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Điểm (0 - 10)</label>
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  max={10}
                  required
                  value={gradeValue}
                  onChange={(e) => setGradeValue(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Nhận xét</label>
                <textarea
                  rows={3}
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGradingItem(null)}
                  className="px-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-emerald-600 text-white cursor-pointer"
                >
                  Lưu điểm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {commentItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold truncate">
                {commentItem.title} — {commentItem.studentName}
              </h2>
              <button onClick={() => setCommentItem(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <CommentsPanel entityType="assignment" entityId={commentItem.id} />
          </div>
        </div>
      )}
    </div>
  );
}
