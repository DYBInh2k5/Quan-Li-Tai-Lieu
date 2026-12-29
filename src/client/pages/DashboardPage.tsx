import { useEffect, useState } from 'react';
import {
  FileText,
  ClipboardCheck,
  Clock,
  Award,
  CalendarClock,
  StickyNote,
  CheckSquare,
  Activity,
  Trophy,
} from 'lucide-react';
import type { StatsSummary } from '../../shared/types';
import { apiFetch, formatDate } from '../lib/api';
import { useToast } from '../contexts/ToastContext';

export function DashboardPage() {
  const { notify } = useToast();
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<StatsSummary>('/api/stats')
      .then(setStats)
      .catch((err) => notify(err instanceof Error ? err.message : 'Không tải được thống kê', 'error'))
      .finally(() => setLoading(false));
  }, [notify]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!stats) return null;

  const maxBucket = Math.max(1, ...stats.gradeDistribution.map((b) => b.count));

  const kpis = [
    {
      label: 'Tổng tài liệu',
      value: stats.totalDocuments,
      icon: FileText,
      color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400',
    },
    {
      label: 'Bài tập chờ chấm',
      value: `${stats.pendingAssignments} / ${stats.totalAssignments}`,
      icon: Clock,
      color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400',
    },
    {
      label: 'Điểm trung bình',
      value: stats.averageGrade ? `${stats.averageGrade}/10` : '—',
      icon: Award,
      color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400',
    },
    {
      label: 'Lịch hẹn sắp tới',
      value: stats.upcomingDeadlines,
      icon: CalendarClock,
      color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-center justify-between shadow-sm"
            >
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {item.label}
                </p>
                <p className="text-2xl font-bold mt-1 text-slate-900 dark:text-white">
                  {item.value}
                </p>
              </div>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${item.color}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3">
          <ClipboardCheck className="w-5 h-5 text-emerald-500" />
          <div className="text-sm">
            <span className="text-slate-500 dark:text-slate-400">Đã chấm: </span>
            <span className="font-semibold">{stats.gradedAssignments} bài</span>
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3">
          <StickyNote className="w-5 h-5 text-amber-500" />
          <div className="text-sm">
            <span className="text-slate-500 dark:text-slate-400">Ghi chú cá nhân: </span>
            <span className="font-semibold">{stats.totalNotes}</span>
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3">
          <CheckSquare className="w-5 h-5 text-indigo-500" />
          <div className="text-sm">
            <span className="text-slate-500 dark:text-slate-400">Việc chưa xong: </span>
            <span className="font-semibold">{stats.pendingTodos}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <Award className="w-4 h-4 text-indigo-500" />
            Phân bố điểm số
          </h2>
          <div className="space-y-3">
            {stats.gradeDistribution.map((bucket) => (
              <div key={bucket.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">{bucket.label}</span>
                  <span className="font-semibold">{bucket.count}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all"
                    style={{ width: `${(bucket.count / maxBucket) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
          <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-500" />
            Bảng xếp hạng học sinh
          </h2>
          {stats.leaderboard.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              Chưa có bài tập nào được chấm điểm.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.leaderboard.map((entry, idx) => (
                <div key={entry.studentName} className="py-2.5 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">{entry.studentName}</p>
                      <p className="text-xs text-slate-500">{entry.submissionCount} bài đã chấm</p>
                    </div>
                  </div>
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">
                    {entry.averageGrade}/10
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <h2 className="text-base font-semibold mb-4 flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-500" />
          Nhật ký hoạt động gần đây
        </h2>
        {stats.recentActivities.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
            Chưa có hoạt động nào được ghi nhận.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {stats.recentActivities.map((act) => (
              <div key={act.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm">
                <div>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {act.userName || 'Hệ thống'}
                  </span>{' '}
                  <span className="text-slate-600 dark:text-slate-400">
                    {act.details || `${act.action} ${act.entityTitle ?? ''}`}
                  </span>
                </div>
                <span className="text-xs text-slate-400 shrink-0">{formatDate(act.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
