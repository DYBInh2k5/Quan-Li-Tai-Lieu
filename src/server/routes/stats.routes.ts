import { Router } from 'express';
import { query } from '../db/index.js';
import { requireAuth, type AuthRequest } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req: AuthRequest, res) => {
    const [
      docsCount,
      assignStats,
      deadlinesCount,
      notesCount,
      todosCount,
      gradedGrades,
      leaderboardRows,
      activitiesRows,
    ] = await Promise.all([
      query<{ count: string }>('SELECT COUNT(*)::text AS count FROM documents'),
      query<{
        total: string;
        pending: string;
        graded: string;
        avg_grade: string | null;
      }>(`
        SELECT
          COUNT(*)::text AS total,
          COUNT(*) FILTER (WHERE status = 'pending')::text AS pending,
          COUNT(*) FILTER (WHERE status = 'graded')::text AS graded,
          ROUND(AVG(grade)::numeric, 2)::text AS avg_grade
        FROM assignments
      `),
      query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM deadlines WHERE status != 'completed'"
      ),
      query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM notes WHERE user_id = $1',
        [req.user!.userId]
      ),
      query<{ count: string }>(
        'SELECT COUNT(*)::text AS count FROM todos WHERE user_id = $1 AND completed = FALSE',
        [req.user!.userId]
      ),
      query<{ grade: number }>(
        "SELECT grade FROM assignments WHERE status = 'graded' AND grade IS NOT NULL"
      ),
      query<{
        student_name: string;
        avg_grade: string;
        submission_count: string;
      }>(`
        SELECT
          student_name,
          ROUND(AVG(grade)::numeric, 2)::text AS avg_grade,
          COUNT(*)::text AS submission_count
        FROM assignments
        WHERE status = 'graded' AND grade IS NOT NULL
        GROUP BY student_name
        ORDER BY AVG(grade) DESC
        LIMIT 10
      `),
      query<{
        id: number;
        action: string;
        entity_type: string;
        entity_id: number | null;
        entity_title: string | null;
        user_name: string | null;
        details: string | null;
        created_at: string;
      }>('SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 12'),
    ]);

    const buckets = [
      { label: '9 - 10 (Xuất sắc)', min: 9, max: 10.1, count: 0 },
      { label: '8 - 8.9 (Giỏi)', min: 8, max: 9, count: 0 },
      { label: '7 - 7.9 (Khá)', min: 7, max: 8, count: 0 },
      { label: '6 - 6.9 (TB)', min: 6, max: 7, count: 0 },
      { label: '5 - 5.9 (Yếu)', min: 5, max: 6, count: 0 },
      { label: '< 5 (Kém)', min: 0, max: 5, count: 0 },
    ];

    for (const row of gradedGrades.rows) {
      const g = Number(row.grade);
      const bucket = buckets.find((b) => g >= b.min && g < b.max);
      if (bucket) bucket.count += 1;
    }

    res.json({
      totalDocuments: Number(docsCount.rows[0]?.count ?? 0),
      totalAssignments: Number(assignStats.rows[0]?.total ?? 0),
      pendingAssignments: Number(assignStats.rows[0]?.pending ?? 0),
      gradedAssignments: Number(assignStats.rows[0]?.graded ?? 0),
      averageGrade: Number(assignStats.rows[0]?.avg_grade ?? 0),
      upcomingDeadlines: Number(deadlinesCount.rows[0]?.count ?? 0),
      totalNotes: Number(notesCount.rows[0]?.count ?? 0),
      pendingTodos: Number(todosCount.rows[0]?.count ?? 0),
      gradeDistribution: buckets.map(({ label, count }) => ({ label, count })),
      leaderboard: leaderboardRows.rows.map((r) => ({
        studentName: r.student_name,
        averageGrade: Number(r.avg_grade),
        submissionCount: Number(r.submission_count),
      })),
      recentActivities: activitiesRows.rows.map((a) => ({
        id: a.id,
        action: a.action,
        entityType: a.entity_type,
        entityId: a.entity_id,
        entityTitle: a.entity_title,
        userName: a.user_name,
        details: a.details,
        createdAt: a.created_at,
      })),
    });
  })
);

export default router;
