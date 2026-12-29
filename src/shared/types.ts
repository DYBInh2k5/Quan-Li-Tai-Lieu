export type UserRole = 'admin' | 'teacher' | 'student';

export interface User {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  createdAt: string;
  lastLogin?: string | null;
}

export type DocumentCategory = 'lecture' | 'exercise' | 'reference' | 'exam' | 'other';

export interface DocumentItem {
  id: number;
  title: string;
  category: DocumentCategory;
  description: string | null;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  mimeType: string | null;
  uploadedBy: string | null;
  userId: number | null;
  tags: string[];
  isFavorite: boolean;
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
}

export type AssignmentStatus = 'pending' | 'graded';

export interface AssignmentItem {
  id: number;
  title: string;
  studentName: string;
  studentEmail: string | null;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  note: string | null;
  status: AssignmentStatus;
  grade: number | null;
  feedback: string | null;
  userId: number | null;
  submitDate: string;
  gradedDate: string | null;
  gradedBy: string | null;
}

export type DeadlineType = 'deadline' | 'meeting' | 'exam' | 'event';
export type DeadlineStatus = 'upcoming' | 'overdue' | 'completed';
export type PriorityLevel = 'low' | 'normal' | 'high';

export interface DeadlineItem {
  id: number;
  title: string;
  description: string | null;
  deadlineDate: string;
  type: DeadlineType;
  status: DeadlineStatus;
  priority: PriorityLevel;
  userId: number | null;
  createdAt: string;
  completedAt: string | null;
}

export interface NoteItem {
  id: number;
  title: string;
  content: string;
  color: string;
  isPinned: boolean;
  userId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface TodoItem {
  id: number;
  title: string;
  completed: boolean;
  priority: PriorityLevel;
  dueDate: string | null;
  userId: number | null;
  createdAt: string;
}

export interface ActivityLog {
  id: number;
  action: string;
  entityType: string;
  entityId: number | null;
  entityTitle: string | null;
  userName: string | null;
  details: string | null;
  createdAt: string;
}

export interface CommentItem {
  id: number;
  entityType: 'document' | 'assignment';
  entityId: number;
  userId: number | null;
  userName: string;
  content: string;
  createdAt: string;
}

export interface StatsSummary {
  totalDocuments: number;
  totalAssignments: number;
  pendingAssignments: number;
  gradedAssignments: number;
  averageGrade: number;
  upcomingDeadlines: number;
  totalNotes: number;
  pendingTodos: number;
  gradeDistribution: { label: string; count: number }[];
  leaderboard: { studentName: string; averageGrade: number; submissionCount: number }[];
  recentActivities: ActivityLog[];
}
