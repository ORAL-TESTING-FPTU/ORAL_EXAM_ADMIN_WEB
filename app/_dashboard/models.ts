export type User = {
  id: string;
  email: string;
  fullName: string;
  role: 'ADMIN' | 'COUNCIL' | 'PROCTOR';
  isActive?: boolean;
  createdAt?: string;
};
export const roleLabel = (role: User['role']) =>
  role === 'ADMIN' ? 'Quản trị viên' : role === 'COUNCIL' ? 'Hội đồng' : 'Giám thị';

export type Candidate = {
  id: string;
  candidateRef: string;
  fullName: string;
  studentId: string | null;
  attendanceStatus?: 'PENDING' | 'PRESENT' | 'ABSENT';
  attendanceUpdatedAt?: string | null;
};
export type CandidateLock = { reason: string; lockedAt: string; lockedBy: string; lockedByName?: string | null };
export type CandidateProgress = Candidate & {
  submissionId: string | null;
  submissionStatus: string | null;
  examStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'SUBMITTED' | 'LOCKED';
  connectionStatus: 'ONLINE' | 'OFFLINE' | 'UNKNOWN' | 'NOT_APPLICABLE';
  lastSeenAt: string | null;
  startedAt: string | null;
  updatedAt: string | null;
  reentryApprovedAt: string | null;
  reentryReason: string | null;
  lock?: CandidateLock | null;
  violationCount?: number;
  reentryPending: boolean;
};
export type CandidateRecordings = {
  submissionId: string | null;
  submissionStatus: string | null;
  answeredCount: number;
  questionCount: number;
  recordings: Array<{ id: string; status: string; late: boolean }>;
};
export type MonitorFilter = 'all' | CandidateProgress['examStatus'] | 'late' | 'missing';
export type Session = {
  id: string;
  code: string;
  name: string;
  subject: string;
  startsAt: string;
  endsAt: string;
  subjectCode?: string | null;
  subjectId?: string | null;
  slotId?: string | null;
  slotNo?: number | null;
  examComponent?: 'FE' | 'PE' | null;
  room?: string | null;

  lateUploadGraceSeconds?: number;
  examCode: string | null;
  previousExamCode: string | null;
  formSourceId: string | null;
  examRevisionNo: number | null;
  examChecksum: string | null;
  examImportedAt: string | null;
  status: string;
  proctors: User[];
  candidates: Candidate[];
  termId: string | null;
  waveId: string | null;
  term: { id: string; code: string; name: string } | null;
  wave: { id: string; code: string; name: string; startsAt: string; endsAt: string } | null;
};
export type Proctor = User;
export type StudentActivityEntry = {
  id: string;
  studentId: string | null;
  studentName: string | null;
  candidateRef: string | null;
  sessionId: string | null;
  sessionCode: string | null;
  submissionId: string | null;
  action: string;
  source: 'SERVER' | 'CLIENT';
  partIndex: number | null;
  sectionIndex: number | null;
  questionIndex: number | null;
  detail?: string | null;
  createdAt: string;
  occurredAt: string | null;
};
