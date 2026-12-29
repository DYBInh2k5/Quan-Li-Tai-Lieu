import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  FileText,
  Upload,
  Link2,
  Search,
  Star,
  Download,
  Trash2,
  LayoutGrid,
  List,
  Plus,
  X,
  Eye,
} from 'lucide-react';
import type { DocumentCategory, DocumentItem } from '../../shared/types';
import { apiFetch, formatBytes, formatDate } from '../lib/api';
import { tryDirectBlobUpload } from '../lib/upload';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { PreviewModal } from '../components/PreviewModal';

const CATEGORY_LABELS: Record<DocumentCategory, string> = {
  lecture: 'Bài giảng',
  exercise: 'Bài tập',
  reference: 'Tham khảo',
  exam: 'Đề thi',
  other: 'Khác',
};

export function DocumentsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('newest');
  const [onlyFav, setOnlyFav] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [uploadMode, setUploadMode] = useState<'file' | 'url'>('file');
  const [title, setTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('lecture');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        category,
        sort,
        favorite: String(onlyFav),
      });
      if (search.trim()) params.set('search', search.trim());
      const data = await apiFetch<DocumentItem[]>(`/api/documents?${params.toString()}`);
      setDocs(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải tài liệu', 'error');
    } finally {
      setLoading(false);
    }
  }, [category, sort, onlyFav, search, notify]);

  useEffect(() => {
    void loadDocs();
  }, [loadDocs]);

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (uploadMode === 'file') {
        if (!file) {
          notify('Vui lòng chọn tệp', 'error');
          setSubmitting(false);
          return;
        }
        const direct = await tryDirectBlobUpload(file, 'documents');
        if (direct) {
          await apiFetch('/api/documents/metadata', {
            method: 'POST',
            body: JSON.stringify({
              title: title || file.name,
              category: docCategory,
              description,
              tags,
              ...direct,
            }),
          });
        } else {
          const form = new FormData();
          form.append('file', file);
          form.append('title', title || file.name);
          form.append('category', docCategory);
          form.append('description', description);
          form.append('tags', tags);
          await apiFetch('/api/documents', { method: 'POST', body: form });
        }
      } else {
        await apiFetch('/api/documents/from-url', {
          method: 'POST',
          body: JSON.stringify({ title, url, category: docCategory, description, tags }),
        });
      }
      notify('Đã thêm tài liệu thành công', 'success');
      setShowModal(false);
      setTitle('');
      setDescription('');
      setTags('');
      setFile(null);
      setUrl('');
      await loadDocs();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Tải lên thất bại', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleFavorite = async (doc: DocumentItem) => {
    try {
      const updated = await apiFetch<DocumentItem>(`/api/documents/${doc.id}/favorite`, {
        method: 'PATCH',
      });
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi cập nhật', 'error');
    }
  };

  const handleDownload = async (doc: DocumentItem) => {
    try {
      const updated = await apiFetch<DocumentItem>(`/api/documents/${doc.id}/download`, {
        method: 'POST',
      });
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? updated : d)));
      window.open(doc.fileUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể tải xuống', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Bạn chắc chắn muốn xóa tài liệu này?')) return;
    try {
      await apiFetch(`/api/documents/${id}`, { method: 'DELETE' });
      setDocs((prev) => prev.filter((d) => d.id !== id));
      notify('Đã xóa tài liệu', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xóa tài liệu', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Kho tài liệu</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Lưu trữ, phân loại và chia sẻ tài liệu học tập
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Thêm tài liệu
        </button>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo tên hoặc mô tả..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
        >
          <option value="all">Tất cả danh mục</option>
          {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
        >
          <option value="newest">Mới nhất</option>
          <option value="oldest">Cũ nhất</option>
          <option value="name">Tên A-Z</option>
          <option value="downloads">Tải nhiều nhất</option>
        </select>

        <button
          onClick={() => setOnlyFav((v) => !v)}
          className={`px-3 py-2 text-sm rounded-xl border flex items-center gap-1.5 cursor-pointer ${
            onlyFav
              ? 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-950/60 dark:border-amber-700 dark:text-amber-300'
              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Star className={`w-4 h-4 ${onlyFav ? 'fill-amber-400 text-amber-500' : ''}`} />
          Yêu thích
        </button>

        <div className="flex rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <button
            onClick={() => setView('grid')}
            className={`p-2 cursor-pointer ${
              view === 'grid' ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400' : ''
            }`}
            title="Dạng lưới"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => setView('list')}
            className={`p-2 cursor-pointer ${
              view === 'list' ? 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400' : ''
            }`}
            title="Dạng danh sách"
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-40 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center">
          <FileText className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
          <p className="text-sm text-slate-500 dark:text-slate-400">Chưa có tài liệu nào phù hợp.</p>
        </div>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between shadow-sm hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <span className="px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                    {CATEGORY_LABELS[doc.category] || 'Khác'}
                  </span>
                  <button
                    onClick={() => toggleFavorite(doc)}
                    className="text-slate-400 hover:text-amber-500 cursor-pointer"
                    aria-label="Yêu thích"
                  >
                    <Star className={`w-4 h-4 ${doc.isFavorite ? 'fill-amber-400 text-amber-500' : ''}`} />
                  </button>
                </div>
                <h3 className="font-semibold text-slate-900 dark:text-white line-clamp-2">{doc.title}</h3>
                {doc.description && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2">
                    {doc.description}
                  </p>
                )}
                {doc.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {doc.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                <span>
                  {doc.fileSize > 0 ? formatBytes(doc.fileSize) : 'URL'} • {doc.downloadCount} lượt tải
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPreviewDoc(doc)}
                    className="p-1.5 rounded-lg hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-slate-800 cursor-pointer"
                    title="Xem trước & Bình luận"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDownload(doc)}
                    className="p-1.5 rounded-lg hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950 cursor-pointer"
                    title="Tải xuống / Mở"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  {(doc.userId === user?.id || user?.role === 'admin' || user?.role === 'teacher') && (
                    <button
                      onClick={() => handleDelete(doc.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950 cursor-pointer"
                      title="Xóa"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Tài liệu</th>
                  <th className="px-4 py-3">Danh mục</th>
                  <th className="px-4 py-3">Kích thước</th>
                  <th className="px-4 py-3">Ngày tạo</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {docs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-medium">{doc.title}</td>
                    <td className="px-4 py-3 text-xs">{CATEGORY_LABELS[doc.category] || 'Khác'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {doc.fileSize > 0 ? formatBytes(doc.fileSize) : 'URL'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(doc.createdAt)}</td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <button
                        onClick={() => toggleFavorite(doc)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Star className={`w-4 h-4 inline ${doc.isFavorite ? 'fill-amber-400 text-amber-500' : ''}`} />
                      </button>
                      <button
                        onClick={() => setPreviewDoc(doc)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 dark:hover:bg-slate-800 cursor-pointer"
                        title="Xem trước & Bình luận"
                      >
                        <Eye className="w-4 h-4 inline" />
                      </button>
                      <button
                        onClick={() => handleDownload(doc)}
                        className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600 cursor-pointer"
                      >
                        <Download className="w-4 h-4 inline" />
                      </button>
                      {(doc.userId === user?.id || user?.role === 'admin' || user?.role === 'teacher') && (
                        <button
                          onClick={() => handleDelete(doc.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold">Thêm tài liệu mới</h2>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 mb-4">
              <button
                type="button"
                onClick={() => setUploadMode('file')}
                className={`py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer ${
                  uploadMode === 'file' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                <Upload className="w-3.5 h-3.5" /> Tải tệp lên
              </button>
              <button
                type="button"
                onClick={() => setUploadMode('url')}
                className={`py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer ${
                  uploadMode === 'url' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" /> Từ liên kết URL
              </button>
            </div>

            <form onSubmit={handleUpload} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Tiêu đề</label>
                <input
                  type="text"
                  required={uploadMode === 'url'}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Slide chương 1..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Danh mục</label>
                  <select
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Tags (cách bởi dấu phẩy)</label>
                  <input
                    type="text"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="toán, ôn thi"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              {uploadMode === 'file' ? (
                <div>
                  <label className="block text-xs font-medium mb-1">Chọn tệp</label>
                  <input
                    type="file"
                    required
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                    className="w-full text-sm file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 dark:file:bg-indigo-950 dark:file:text-indigo-300"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium mb-1">Đường dẫn URL</label>
                  <input
                    type="url"
                    required
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium mb-1">Mô tả</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? 'Đang lưu...' : 'Lưu tài liệu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {previewDoc && (
        <PreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      )}
    </div>
  );
}
