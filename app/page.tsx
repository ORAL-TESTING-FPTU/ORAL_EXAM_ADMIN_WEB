'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  LuArrowRight,
  LuArrowLeft,
  LuActivity,
  LuCalendarCheck2,
  LuCalendarClock,
  LuCalendarDays,
  LuClock3,
  LuCheck,
  LuCircleCheck,
  LuCircleX,
  LuDownload,
  LuEye,
  LuHash,
  LuHistory,
  LuListChecks,
  LuLock,
  LuLockOpen,
  LuClipboardList,
  LuLayoutDashboard,
  LuPlay,
  LuPlus,
  LuRefreshCw,
  LuRotateCcw,
  LuScrollText,
  LuSearch,
  LuShieldAlert,
  LuUserCheck,
  LuUserRoundPlus,
  LuUsers,
  LuX,
  LuTrash2,
} from 'react-icons/lu';
import WorkspaceSidebar, { type WorkspaceSidebarSection, type WorkspaceTab } from '@/components/WorkspaceSidebar';
import StudentDirectory, { type Student, type StudentChanges } from '@/components/StudentDirectory';
import StudentCombobox from '@/components/StudentCombobox';
import DropdownSelect from '@/components/DropdownSelect';
import DataTable from '@/components/DataTable';
import SubmissionLibrary from '@/components/SubmissionLibrary';
import RecordingOperations from '@/components/RecordingOperations';
import SystemAdminConsole from '@/components/SystemAdminConsole';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
type User = { id: string; email: string; fullName: string; role: 'ADMIN' | 'COUNCIL' | 'PROCTOR'; isActive?: boolean; createdAt?: string };
const canOperateExams = (role: User['role'] | undefined) => role === 'ADMIN' || role === 'COUNCIL';
const roleLabel = (role: User['role']) => role === 'ADMIN' ? 'Quản trị viên' : role === 'COUNCIL' ? 'Hội đồng' : 'Giám thị';
type ExamSourcePreview = { formSourceId: string; courseCode: string; formNo: string; title: string; totalMinutes: number; totalPoints: number; partCount: number; sectionCount: number; itemCount: number; revisionNo: number };
type Candidate = {
  id: string; candidateRef: string; fullName: string; studentId: string | null;
  attendanceStatus?: 'PENDING' | 'PRESENT' | 'ABSENT'; attendanceUpdatedAt?: string | null;
};
type CandidateLock = { reason: string; lockedAt: string; lockedBy: string; lockedByName?: string | null };
type CandidateProgress = Candidate & {
  submissionId: string | null;
  submissionStatus: string | null;
  examStatus: 'NOT_STARTED' | 'IN_PROGRESS' | 'DISCONNECTED' | 'SUBMITTED' | 'LOCKED';
  connectionStatus: 'ONLINE' | 'OFFLINE' | 'UNKNOWN' | 'NOT_APPLICABLE';
  lastSeenAt: string | null;
  startedAt: string | null;
  updatedAt: string | null;
  reentryApprovedAt: string | null;
  reentryReason: string | null;
  lock?: CandidateLock | null;
  violationCount?: number;
};
type CandidateRecordings = {
  submissionId: string | null;
  submissionStatus: string | null;
  answeredCount: number;
  questionCount: number;
  recordings: Array<{ id: string; status: string; late: boolean }>;
};
type MonitorFilter = 'all' | 'NOT_STARTED' | 'IN_PROGRESS' | 'DISCONNECTED' | 'SUBMITTED' | 'LOCKED' | 'late' | 'missing';
type Session = {
  id: string; code: string; name: string; subject: string; startsAt: string; endsAt: string;

  lateUploadGraceSeconds?: number;
  examCode: string | null; formSourceId: string | null; examRevisionNo: number | null;
  examChecksum: string | null; examImportedAt: string | null; status: string; proctors: User[]; candidates: Candidate[];
};
type Proctor = User;
type StudentActivityEntry = {
  id: string; studentId: string | null; studentName: string | null; candidateRef: string | null;
  sessionId: string | null; sessionCode: string | null; submissionId: string | null;
  action: string; source: 'SERVER' | 'CLIENT'; partIndex: number | null;
  sectionIndex: number | null; questionIndex: number | null; detail?: string | null; createdAt: string;
  occurredAt: string | null;
};
const activityActionLabels: Record<string, string> = {
  STUDENT_LOGIN: 'Đăng nhập', EXAM_LIST_VIEWED: 'Mở danh sách ca', EXAM_STARTED: 'Bắt đầu bài thi',
  EXAM_PACKAGE_LOADED: 'Tải đề thi', EXAM_OPENED: 'Mở bài thi', MIC_CHECK_PASSED: 'Kiểm tra micro',
  SECTION_STARTED: 'Bắt đầu phần thi', QUESTION_STARTED: 'Mở câu hỏi', ANSWER_STARTED: 'Bắt đầu trả lời',
  RECORDING_STARTED: 'Bắt đầu ghi âm', RECORDING_SAVED_LOCAL: 'Lưu bản ghi trên máy',
  RECORDING_FAILED: 'Ghi âm thất bại', CLOCK_CHANGE_DETECTED: 'Thay đổi giờ máy · cần đối chiếu audio',
  EXAM_FINISHED_CLIENT: 'Kết thúc trên máy sinh viên',
  EXAM_REENTRY_APPROVED: 'Duyệt cho vào lại bài thi',
  EXAMINER_FLAG: 'Giám khảo tự động yêu cầu kiểm tra',
  WINDOW_FOCUS_LOST: 'Thoát màn hình thi (mất focus)',
  WINDOW_FOCUS_RESTORED: 'Quay lại màn hình thi',
  BLOCKED_KEY_COMBINATION: 'Phím/tổ hợp phím bị chặn',
  EXAM_CLOSE_ATTEMPTED: 'Cố gắng đóng ứng dụng thi',
  EXAM_LOCKED_BY_PROCTOR: 'Giám thị khóa bài thi',
  EXAM_UNLOCKED_BY_PROCTOR: 'Giám thị mở khóa bài thi',
};
const blockedKeyLabels: Record<string, string> = {
  ALT_TAB: 'Alt+Tab', WIN_KEY: 'Phím Windows', ALT_F4: 'Alt+F4', ALT_ESC: 'Alt+Esc',
  CTRL_ESC: 'Ctrl+Esc', CTRL_SHIFT_ESC: 'Ctrl+Shift+Esc', F11: 'F11', F12: 'F12',
  PRINT_SCREEN: 'Print Screen', ALT_SPACE: 'Alt+Space',
};
const securityWarningActions = new Set(['WINDOW_FOCUS_LOST', 'BLOCKED_KEY_COMBINATION', 'EXAM_CLOSE_ATTEMPTED']);
const ACTIVITY_FEED_PAGE_SIZE = 20;
const activityDetailLabel = (detail: string) => blockedKeyLabels[detail] ?? detail;

type SystemLogEntry = {
  id: string; actorEmail: string; action: string; bucket: string; objectKey: string;
  reason: string; result: string; createdAt: string;
};
const systemLogActionLabels: Record<string, string> = {
  STAGING_OBJECT_DELETE: 'Xóa file chờ xác minh',
};
const systemLogResultLabels: Record<string, string> = {
  DELETED: 'Đã xóa', PENDING: 'Đang xử lý', FAILED: 'Thất bại',
};

const statusLabel: Record<string, string> = { DRAFT: 'Nháp', SCHEDULED: 'Đã lên lịch', IN_PROGRESS: 'Đang thi', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' };
const dateLabel = (value: string) => new Date(value).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const localDateTime = (value: Date) => new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

function SessionLiveLog({ sessionId, sessionStatus }: { sessionId: string; sessionStatus: string }) {
  const pageSize = 20;
  const [logs, setLogs] = useState<StudentActivityEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [connection, setConnection] = useState<'connecting' | 'live' | 'reconnecting' | 'disconnected' | 'static'>(sessionStatus === 'IN_PROGRESS' ? 'connecting' : 'static');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (action) query.set('action', action);
      const result = await request<{ logs: StudentActivityEntry[]; total: number; pageCount: number }>(`/api/v1/exam-sessions/${sessionId}/activity?${query}`);
      setLogs(result.logs);
      setTotal(result.total);
      setPageCount(result.pageCount);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được nhật ký ca thi.');
    } finally {
      setLoading(false);
    }
  }, [sessionId, page, action]);

  useEffect(() => { void load(); }, [load, refreshKey]);

  useEffect(() => {
    if (sessionStatus !== 'IN_PROGRESS') return;
    setConnection('connecting');
    const stream = new EventSource(`${API}/api/v1/exam-sessions/${sessionId}/progress/stream`, { withCredentials: true });
    let debounce = 0;
    stream.onopen = () => setConnection('live');
    stream.addEventListener('progress', () => {
      setConnection('live');
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => setRefreshKey((value) => value + 1), 300);
    });
    stream.addEventListener('session_closed', () => {
      stream.close();
      setConnection('static');
      setRefreshKey((value) => value + 1);
    });
    stream.onerror = () => setConnection(stream.readyState === EventSource.CLOSED ? 'disconnected' : 'reconnecting');
    return () => {
      window.clearTimeout(debounce);
      stream.close();
    };
  }, [sessionId, sessionStatus]);

  const connectionLabel = connection === 'live' ? 'Trực tiếp' : connection === 'reconnecting' ? 'Đang kết nối lại...' : connection === 'disconnected' ? 'Mất kết nối' : connection === 'static' ? 'Ca đã đóng · dữ liệu lưu' : 'Đang kết nối...';

  return <section className="progress-monitor" aria-label="Nhật ký trực tiếp ca thi">
    <div className="progress-monitor-head">
      <div><h3>Nhật ký trực tiếp</h3><p>{sessionStatus === 'IN_PROGRESS' ? 'Sự kiện từ máy sinh viên cập nhật ngay khi phát sinh, mới nhất trước.' : 'Toàn bộ sự kiện đã ghi của ca thi, mới nhất trước.'}</p></div>
      <div className="progress-monitor-tools">
        <span className={`progress-connection ${connection}`}><i aria-hidden="true" />{connectionLabel}</span>
        <DropdownSelect className="dropdown-select-compact" ariaLabel="Lọc theo hoạt động" value={action} onChange={(value) => { setAction(value); setPage(1); }} options={[{ value: '', label: 'Tất cả hoạt động' }, ...Object.entries(activityActionLabels).map(([value, label]) => ({ value, label }))]} placeholder="Tất cả hoạt động" />
        <button className="button secondary" type="button" disabled={loading} onClick={() => setRefreshKey((value) => value + 1)}><LuRefreshCw aria-hidden="true" />Làm mới</button>
      </div>
    </div>
    {error ? <div className="progress-error" role="alert">{error}</div> : null}
    {loading && !logs.length ? <div className="activity-empty">Đang tải nhật ký ca thi…</div> : logs.length ? <>
      <div className="progress-table-card"><div className="progress-table-wrap"><table className="session-table activity-table"><thead><tr><th>Thời điểm</th><th>Sinh viên</th><th>MSSV</th><th>Hoạt động</th><th>Vị trí</th><th>Nguồn</th></tr></thead><tbody>
        {logs.map((log) => <tr key={log.id}>
          <td className="activity-time">{dateLabel(log.createdAt)}</td>
          <td className="session-table-name">{log.studentName || 'Tài khoản đã xóa'}</td>
          <td>{log.studentId || '—'}</td>
          <td><span className={`activity-action ${securityWarningActions.has(log.action) || log.action === 'EXAM_LOCKED_BY_PROCTOR' ? 'security-warning' : log.action.startsWith('RECORDING') ? 'recording' : log.action.includes('EXAM') ? 'exam' : ''}`}>{activityActionLabels[log.action] ?? log.action}</span>{log.detail ? <small className="activity-detail" title={log.detail}>{activityDetailLabel(log.detail)}</small> : null}</td>
          <td className="activity-position">{log.partIndex ? `Phần ${log.partIndex}` : ''}{log.sectionIndex ? ` · Mục ${log.sectionIndex}` : ''}{log.questionIndex ? ` · Câu ${log.questionIndex}` : ''}{!log.partIndex && !log.sectionIndex && !log.questionIndex ? '—' : ''}</td>
          <td><span className={`activity-source ${log.source.toLowerCase()}`}>{log.source === 'CLIENT' ? 'Máy thi' : 'Máy chủ'}</span></td>
        </tr>)}
      </tbody></table></div>
      <div className="session-table-pagination">
        <span className="session-pagination-summary">Hiển thị <strong>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}</strong> trong <strong>{total}</strong> sự kiện</span>
        <div className="session-pagination-controls"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Trước</button><span>Trang <strong>{page}</strong> / {pageCount}</span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)}>Sau</button></div>
      </div></div>
    </> : <div className="progress-empty"><LuListChecks aria-hidden="true" /><strong>{loading ? 'Đang tải nhật ký ca thi…' : 'Chưa có sự kiện nào'}</strong><span>{error || 'Sự kiện từ máy sinh viên sẽ xuất hiện tại đây ngay khi phát sinh.'}</span></div>}
  </section>;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isExamSourcePreview = path === '/api/v1/exam-source/preview';
  const isExamSourceRequest = isExamSourcePreview || path.endsWith('/exam-package/import');
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      ...init, credentials: 'include', cache: 'no-store',
      headers: { ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers },
    });
  } catch (cause) {
    if (path === '/api/v1/auth/me') window.location.replace('/login');
    if (isExamSourceRequest) throw new Error('Không nhận được phản hồi từ máy chủ quản lý thi. Hãy thử lại hoặc báo quản trị viên.', { cause });
    throw cause;
  }
  if (response.status === 401) {
    window.location.assign('/login');
    throw new Error('Phiên đăng nhập đã hết hạn.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const code = typeof body?.error === 'string' ? body.error : '';
    const errors: Record<string, string> = {
      EMAIL_ALREADY_EXISTS: 'Email này đã có tài khoản.', SESSION_CODE_ALREADY_EXISTS: 'Mã ca thi đã tồn tại.',
      LAST_ACTIVE_ADMIN_REQUIRED: 'Phải giữ lại ít nhất một quản trị viên đang hoạt động.',
      CANDIDATE_ALREADY_IN_SESSION: 'Mã thí sinh đã có trong ca.', INVALID_STATUS_TRANSITION: 'Không thể chuyển trạng thái theo bước này.',
      SESSION_IS_LOCKED: 'Ca thi đã bắt đầu hoặc kết thúc, không thể sửa thông tin.',
      STUDENT_IDENTIFIER_ALREADY_EXISTS: 'Tài khoản trường hoặc email liên hệ đã tồn tại.',
      STUDENT_NOT_FOUND: 'Không tìm thấy tài khoản sinh viên phù hợp.',
      STUDENT_ALREADY_IN_SESSION: 'Tài khoản sinh viên đã được gắn với ca này.',
      CANDIDATE_ALREADY_LINKED: 'Thí sinh đã có tài khoản được gắn.',
      INVALID_FULL_NAME: 'Họ và tên phải có ít nhất 2 ký tự.',
      INVALID_TIME_RANGE: 'Thời gian kết thúc phải sau thời gian bắt đầu.',
      SESSION_CHANGED: 'Trạng thái ca thi vừa thay đổi. Hãy làm mới dữ liệu.',
      SESSION_NOT_IN_PROGRESS: 'Ca thi hiện không còn diễn ra.',
      CANDIDATE_NOT_FOUND: 'Không tìm thấy thí sinh trong ca thi.',
      CANDIDATE_NOT_LINKED: 'Thí sinh chưa được gắn với tài khoản sinh viên.',
      EXAM_NOT_STARTED: 'Sinh viên chưa bắt đầu bài thi.',
      SUBMISSION_ALREADY_SUBMITTED: 'Bài thi đã có biên nhận và không thể vào lại.',
      REENTRY_REASON_REQUIRED: 'Vui lòng nhập lý do duyệt vào lại.',
      CANDIDATE_ALREADY_LOCKED: 'Máy thi của thí sinh này đã bị khóa.',
      CANDIDATE_NOT_LOCKED: 'Máy thi của thí sinh này chưa bị khóa.',
      EXAM_LOCK_NOT_ALLOWED: 'Không thể khóa/mở khóa máy thi ở trạng thái hiện tại của bài thi.',
      SESSION_NOT_FOUND: 'Không tìm thấy ca thi. Hãy làm mới dữ liệu.',
      FORM_SOURCE_ID_REQUIRED: 'Vui lòng nhập và lưu mã nguồn đề trước khi tải.',
      FORM_SOURCE_ID_CHANGED: 'Mã nguồn đề đã thay đổi trong lúc tải. Hãy làm mới dữ liệu và thử lại.',
      EXAM_SOURCE_NOT_AVAILABLE: 'Kho đề không cung cấp đề theo mã này. Hãy kiểm tra mã nguồn, bản duyệt và quyền truy cập môn của API client.',
      EXAM_SOURCE_INVALID_TOKEN: 'Kho đề từ chối thông tin xác thực của API client. Hãy báo quản trị viên kiểm tra cấu hình kết nối.',
      EXAM_SOURCE_INSUFFICIENT_SCOPE: 'API client chưa có quyền xuất đề JSON (exam:export:json). Hãy liên hệ quản trị viên kho đề.',
      EXAM_SOURCE_RATE_LIMITED: 'Kho đề đang giới hạn số lượt tải. Hãy đợi rồi thử lại.',
      EXAM_SOURCE_INVALID_RESPONSE: 'Kho đề trả về phản hồi sai định dạng. Hãy báo quản trị viên kho đề.',
      EXAM_SOURCE_INVALID_PACKAGE: 'Kho đề trả về gói đề không hợp lệ. Hãy báo quản trị viên kho đề.',
      EXAM_SOURCE_INCLUDED_SENSITIVE_DATA: 'Gói đề bị chặn vì chứa dữ liệu nhạy cảm. Hãy báo quản trị viên kho đề.',
      EXAM_SOURCE_ID_MISMATCH: 'Mã nguồn trong gói đề không khớp với mã yêu cầu. Hãy báo quản trị viên kho đề.',
      EXAM_SOURCE_MANIFEST_MISMATCH: 'Thông tin môn hoặc mã đề trong gói tải về không khớp. Hãy báo quản trị viên kho đề.',
      EXAM_SOURCE_UNAVAILABLE: 'Kho đề chưa thể xử lý yêu cầu. Hãy thử lại hoặc báo quản trị viên kho đề.',
      EXAM_SOURCE_UNREACHABLE: 'Không kết nối được đến kho đề.',
      EXAM_SOURCE_TIMEOUT: 'Kho đề phản hồi quá lâu.',
      EXAM_SOURCE_INVALID_REQUEST: 'Kho đề từ chối mã nguồn đề. Hãy kiểm tra lại mã.',
      EXAM_IMPORT_NOT_CONFIGURED: 'Máy chủ chưa được cấu hình kết nối kho đề. Hãy báo quản trị viên.',
      EXAM_IMPORT_REQUIRES_HTTPS: 'Kết nối đến kho đề yêu cầu HTTPS. Hãy báo quản trị viên kiểm tra cấu hình.',
      EXAM_PACKAGE_TOO_LARGE: 'Gói đề vượt quá dung lượng cho phép. Hãy báo quản trị viên kho đề.',
      EXAM_CHECKSUM_MISMATCH: 'Mã kiểm tra của gói đề không khớp. Hãy báo quản trị viên kho đề.',
      EXAM_REVISION_MISMATCH: 'Thông tin phiên bản của gói đề không khớp. Hãy báo quản trị viên kho đề.',
      EXAM_MATCHING_KEY_MISMATCH: 'Mã đối chiếu của API client không khớp với cấu hình kho đề. Hãy báo quản trị viên.',
      FORBIDDEN: 'Tài khoản không có quyền thực hiện thao tác này.',
    };
    if (Object.hasOwn(errors, code)) throw new Error(errors[code]);
    if (isExamSourcePreview && code === 'INVALID_REQUEST') throw new Error('Mã nguồn đề không hợp lệ. Hãy kiểm tra lại mã.');
    if (isExamSourceRequest && response.status >= 500) {
      throw new Error(`Máy chủ chưa xử lý được yêu cầu tải đề (HTTP ${response.status}). Hãy thử lại hoặc báo quản trị viên.`);
    }
    throw new Error(code || `Yêu cầu thất bại (HTTP ${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [user, setUser] = useState<User | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [proctors, setProctors] = useState<Proctor[]>([]);
  const [staffAccounts, setStaffAccounts] = useState<User[]>([]);
  const [staffRole, setStaffRole] = useState<User['role']>('PROCTOR');
  const [staffSearch, setStaffSearch] = useState('');
  const [savingStaffRoleId, setSavingStaffRoleId] = useState('');
  const [students, setStudents] = useState<Student[]>([]);
  const [activityLogs, setActivityLogs] = useState<StudentActivityEntry[]>([]);
  const [activityNextCursor, setActivityNextCursor] = useState<string | null>(null);
  const [activityTotal, setActivityTotal] = useState<number | null>(null);
  const [activitySearch, setActivitySearch] = useState('');
  const [activityAction, setActivityAction] = useState('');
  const [activitySessionId, setActivitySessionId] = useState('');
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityLoadingMore, setActivityLoadingMore] = useState(false);
  const [activityError, setActivityError] = useState('');
  const [activityNewIds, setActivityNewIds] = useState<Set<string>>(new Set());
  const [activityStream, setActivityStream] = useState<'connecting' | 'live' | 'reconnecting'>('connecting');
  const activityLogsRef = useRef<StudentActivityEntry[]>([]);
  const activityRequestRef = useRef(0);
  const activityFlashTimeoutRef = useRef<number | undefined>(undefined);
  const activityLiveRefreshRef = useRef<() => void>(() => {});
  const [systemLogs, setSystemLogs] = useState<SystemLogEntry[]>([]);
  const [systemLogTotal, setSystemLogTotal] = useState(0);
  const [systemLogPage, setSystemLogPage] = useState(1);
  const [systemLogPageSize, setSystemLogPageSize] = useState(20);
  const [systemLogSearch, setSystemLogSearch] = useState('');
  const [systemLogLoading, setSystemLogLoading] = useState(false);
  const [systemLogError, setSystemLogError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [sessionDetailOpen, setSessionDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<'config' | 'students' | 'proctors' | 'progress' | 'logs'>('config');
  const [candidateProgress, setCandidateProgress] = useState<{ sessionId: string; candidates: CandidateProgress[]; refreshedAt: string } | null>(null);
  const [progressError, setProgressError] = useState('');
  const [progressConnection, setProgressConnection] = useState<'connecting' | 'live' | 'reconnecting' | 'disconnected'>('connecting');
  const [progressRefreshKey, setProgressRefreshKey] = useState(0);
  const [monitorSearch, setMonitorSearch] = useState('');
  const [monitorFilter, setMonitorFilter] = useState<MonitorFilter>('all');
  const [monitorSubmissionId, setMonitorSubmissionId] = useState('');
  const [candidateRecordings, setCandidateRecordings] = useState<{ sessionId: string; byCandidate: Record<string, CandidateRecordings> } | null>(null);
  const [recordingsError, setRecordingsError] = useState('');
  const [recordingsRefreshKey, setRecordingsRefreshKey] = useState(0);
  const recordingsDebounceRef = useRef<number | undefined>(undefined);
  const [reentryCandidate, setReentryCandidate] = useState<CandidateProgress | null>(null);
  const [reentryReason, setReentryReason] = useState('Mất kết nối hoặc sự cố bất ngờ');
  const [reentrySubmitting, setReentrySubmitting] = useState(false);
  const [lockDialog, setLockDialog] = useState<{ candidate: CandidateProgress; mode: 'lock' | 'unlock' } | null>(null);
  const [lockReason, setLockReason] = useState('');
  const [lockSubmitting, setLockSubmitting] = useState(false);
  const [lockDialogError, setLockDialogError] = useState('');
  const [progressPage, setProgressPage] = useState(1);
  const [progressPageSize, setProgressPageSize] = useState(10);
  const [candidateStudentId, setCandidateStudentId] = useState('');
  const [assignedProctorId, setAssignedProctorId] = useState('');
  const [sessionPage, setSessionPage] = useState(1);
  const [sessionPageSize, setSessionPageSize] = useState(10);
  const [candidatePage, setCandidatePage] = useState(1);
  const [candidatePageSize, setCandidatePageSize] = useState(10);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [previewingExam, setPreviewingExam] = useState(false);
  const [examSourcePreview, setExamSourcePreview] = useState<ExamSourcePreview | null>(null);
  const [createStep, setCreateStep] = useState(0);
  const [createStepDirection, setCreateStepDirection] = useState<'forward' | 'backward'>('forward');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (navigation?.type === 'reload') return;

    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    const sessionIdFromUrl = params.get('sessionId');
    if (sessionIdFromUrl) {
      setActiveTab('sessions');
      setSelectedId(sessionIdFromUrl);
      setSessionDetailOpen(true);
    } else if (tab && ['overview', 'sessions', 'create-session', 'proctors', 'students', 'activity', 'system-logs', 'submissions', 'recording-ops'].includes(tab)) {
      setActiveTab(tab as WorkspaceTab);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const { user: current } = await request<{ user: User | { role: 'STUDENT' } }>('/api/v1/auth/me');
      if (current.role === 'STUDENT') {
        window.location.replace('/login');
        return;
      }
      setUser(current);
      setError('');
      const canOperate = canOperateExams(current.role);
      const [sessionResult, proctorResult, studentResult, accountResult] = await Promise.allSettled([
        request<{ sessions: Session[] }>('/api/v1/exam-sessions'),
        canOperate ? request<{ users: Proctor[] }>('/api/v1/users') : Promise.resolve({ users: [] }),
        canOperate ? request<{ students: Student[] }>('/api/v1/students') : Promise.resolve({ students: [] }),
        current.role === 'ADMIN' ? request<{ accounts: User[] }>('/api/v1/admin/accounts') : Promise.resolve({ accounts: [] }),
      ]);
      if (sessionResult.status === 'fulfilled') setSessions(sessionResult.value.sessions);
      if (proctorResult.status === 'fulfilled') setProctors(proctorResult.value.users);
      if (studentResult.status === 'fulfilled') setStudents(studentResult.value.students);
      if (accountResult.status === 'fulfilled') setStaffAccounts(accountResult.value.accounts);
      for (const result of [sessionResult, proctorResult, studentResult, accountResult]) {
        if (result.status === 'rejected') throw result.reason;
      }
    } catch (cause) {
      if (!(cause instanceof Error && cause.message === 'Phiên đăng nhập đã hết hạn.')) setError(cause instanceof Error ? cause.message : 'Không tải được dữ liệu.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!user || user.role === 'ADMIN' || activeTab !== 'students') return;
    setActiveTab(canOperateExams(user.role) ? 'sessions' : 'overview');
    setSessionDetailOpen(false);
  }, [activeTab, user]);

  const activityQuery = useCallback((cursor?: string | null) => {
    const params = new URLSearchParams({ pageSize: String(ACTIVITY_FEED_PAGE_SIZE) });
    if (cursor) params.set('cursor', cursor);
    if (activitySearch.trim()) params.set('search', activitySearch.trim());
    if (activityAction) params.set('action', activityAction);
    if (activitySessionId) params.set('sessionId', activitySessionId);
    return params.toString();
  }, [activitySearch, activityAction, activitySessionId]);

  const loadActivity = useCallback(async () => {
    if (!canOperateExams(user?.role)) return;
    const requestId = ++activityRequestRef.current;
    setActivityLoading(true);
    setActivityError('');
    try {
      const result = await request<{ logs: StudentActivityEntry[]; nextCursor: string | null; total: number | null }>(`/api/v1/student-activity?${activityQuery()}`);
      if (requestId !== activityRequestRef.current) return;
      activityLogsRef.current = result.logs;
      setActivityLogs(result.logs);
      setActivityNextCursor(result.nextCursor);
      setActivityTotal(result.total);
      setActivityNewIds(new Set());
    } catch (cause) {
      if (requestId !== activityRequestRef.current) return;
      setActivityError(cause instanceof Error ? cause.message : 'Không tải được nhật ký thi.');
    } finally {
      if (requestId === activityRequestRef.current) setActivityLoading(false);
    }
  }, [user?.role, activityQuery]);

  const loadMoreActivity = useCallback(async () => {
    if (!canOperateExams(user?.role) || !activityNextCursor) return;
    const requestId = activityRequestRef.current;
    setActivityLoadingMore(true);
    setActivityError('');
    try {
      const result = await request<{ logs: StudentActivityEntry[]; nextCursor: string | null; total: number | null }>(`/api/v1/student-activity?${activityQuery(activityNextCursor)}`);
      if (requestId !== activityRequestRef.current) return;
      const existingIds = new Set(activityLogsRef.current.map((log) => log.id));
      const older = result.logs.filter((log) => !existingIds.has(log.id));
      const merged = [...activityLogsRef.current, ...older];
      activityLogsRef.current = merged;
      setActivityLogs(merged);
      setActivityNextCursor(result.nextCursor);
      if (result.total != null) setActivityTotal(result.total);
    } catch (cause) {
      if (requestId !== activityRequestRef.current) return;
      setActivityError(cause instanceof Error ? cause.message : 'Không tải được nhật ký thi.');
    } finally {
      setActivityLoadingMore(false);
    }
  }, [user?.role, activityNextCursor, activityQuery]);

  const refreshActivityLive = useCallback(async () => {
    if (!canOperateExams(user?.role)) return;
    const requestId = activityRequestRef.current;
    try {
      const result = await request<{ logs: StudentActivityEntry[]; nextCursor: string | null; total: number | null }>(`/api/v1/student-activity?${activityQuery()}`);
      if (requestId !== activityRequestRef.current) return;
      const existingIds = new Set(activityLogsRef.current.map((log) => log.id));
      const incoming = result.logs.filter((log) => !existingIds.has(log.id));
      if (incoming.length) {
        const merged = [...incoming, ...activityLogsRef.current];
        activityLogsRef.current = merged;
        setActivityLogs(merged);
        setActivityNewIds(new Set(incoming.map((log) => log.id)));
        window.clearTimeout(activityFlashTimeoutRef.current);
        activityFlashTimeoutRef.current = window.setTimeout(() => setActivityNewIds(new Set()), 2500);
      }
      if (result.total != null) setActivityTotal(result.total);
      setActivityError('');
    } catch {
      // Giữ nguyên dữ liệu đã tải; tín hiệu trực tiếp sẽ kích hoạt lại lần thử sau.
    }
  }, [user?.role, activityQuery]);

  useEffect(() => {
    activityLiveRefreshRef.current = () => void refreshActivityLive();
  }, [refreshActivityLive]);

  useEffect(() => {
    if (activeTab !== 'activity' || !canOperateExams(user?.role)) return;
    const timeout = window.setTimeout(() => void loadActivity(), activitySearch ? 250 : 0);
    return () => window.clearTimeout(timeout);
  }, [activeTab, user?.role, loadActivity, activitySearch]);

  useEffect(() => {
    if (activeTab !== 'activity' || !canOperateExams(user?.role)) return;
    setActivityStream('connecting');
    const stream = new EventSource(`${API}/api/v1/student-activity/stream`, { withCredentials: true });
    let debounce = 0;
    let opened = false;
    const scheduleRefresh = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(() => activityLiveRefreshRef.current(), 500);
    };
    stream.addEventListener('ready', () => {
      setActivityStream('live');
      if (opened) scheduleRefresh();
      opened = true;
    });
    stream.addEventListener('activity', () => {
      setActivityStream('live');
      scheduleRefresh();
    });
    stream.onerror = () => setActivityStream('reconnecting');
    return () => {
      window.clearTimeout(debounce);
      stream.close();
    };
  }, [activeTab, user?.role]);

  useEffect(() => () => window.clearTimeout(activityFlashTimeoutRef.current), []);

  const loadSystemLogs = useCallback(async () => {
    if (user?.role !== 'ADMIN') return;
    setSystemLogLoading(true);
    setSystemLogError('');
    const params = new URLSearchParams({ page: String(systemLogPage), pageSize: String(systemLogPageSize) });
    if (systemLogSearch.trim()) params.set('search', systemLogSearch.trim());
    try {
      const result = await request<{ logs: SystemLogEntry[]; total: number }>(`/api/v1/system-admin/audit-logs?${params.toString()}`);
      setSystemLogs(result.logs);
      setSystemLogTotal(result.total);
    } catch (cause) {
      setSystemLogError(cause instanceof Error ? cause.message : 'Không tải được nhật ký hệ thống.');
    } finally { setSystemLogLoading(false); }
  }, [user?.role, systemLogPage, systemLogPageSize, systemLogSearch]);

  useEffect(() => {
    if (activeTab !== 'system-logs' || user?.role !== 'ADMIN') return;
    const timeout = window.setTimeout(() => void loadSystemLogs(), systemLogSearch ? 250 : 0);
    return () => window.clearTimeout(timeout);
  }, [activeTab, user?.role, loadSystemLogs, systemLogSearch]);
  useEffect(() => {
    const pageCount = Math.max(1, Math.ceil(systemLogTotal / systemLogPageSize));
    if (systemLogPage > pageCount) setSystemLogPage(pageCount);
  }, [systemLogTotal, systemLogPage, systemLogPageSize]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 5000);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  useEffect(() => {
    if (!error) return;
    const timeout = window.setTimeout(() => setError(''), 8000);
    return () => window.clearTimeout(timeout);
  }, [error]);

  useEffect(() => {
    if (!reentryCandidate) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !reentrySubmitting) setReentryCandidate(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reentryCandidate, reentrySubmitting]);

  useEffect(() => {
    if (!lockDialog) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !lockSubmitting) setLockDialog(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lockDialog, lockSubmitting]);

  const selected = sessions.find((item) => item.id === selectedId) ?? sessions[0] ?? null;
  useEffect(() => { setCandidateStudentId(''); setAssignedProctorId(''); setCandidatePage(1); setCandidateSearch(''); setMonitorSearch(''); setMonitorFilter('all'); setProgressPage(1); setMonitorSubmissionId(''); setCandidateRecordings(null); }, [selected?.id]);
  useEffect(() => { setProgressPage(1); }, [monitorSearch, monitorFilter]);
  useEffect(() => {
    if (activeTab !== 'sessions' || !sessionDetailOpen || !selected || selected.status !== 'IN_PROGRESS' || detailTab !== 'progress') return;
    setProgressConnection('connecting');
    setProgressError('');
    const stream = new EventSource(`${API}/api/v1/exam-sessions/${selected.id}/progress/stream`, { withCredentials: true });
    stream.onopen = () => {
      setProgressConnection('live');
      setProgressError('');
    };
    stream.addEventListener('progress', (event) => {
      const result = JSON.parse((event as MessageEvent<string>).data) as { progress: { sessionId: string; sessionStatus: string; candidates: CandidateProgress[] } };
      setCandidateProgress({ sessionId: result.progress.sessionId, candidates: result.progress.candidates, refreshedAt: new Date().toISOString() });
      setProgressConnection('live');
      setProgressError('');
      if (canOperateExams(user?.role)) {
        window.clearTimeout(recordingsDebounceRef.current);
        recordingsDebounceRef.current = window.setTimeout(() => setRecordingsRefreshKey((value) => value + 1), 4000);
      }
    });
    stream.addEventListener('session_closed', () => {
      stream.close();
      void load();
    });
    stream.onerror = () => {
      if (stream.readyState === EventSource.CLOSED) {
        setProgressConnection('disconnected');
        void load();
        return;
      }
      setProgressConnection('reconnecting');
    };
    return () => {
      window.clearTimeout(recordingsDebounceRef.current);
      stream.close();
    };
  }, [activeTab, sessionDetailOpen, selected?.id, selected?.status, detailTab, progressRefreshKey, user?.role, load]);
  useEffect(() => {
    if (activeTab !== 'sessions' || !sessionDetailOpen || !selected || selected.status === 'IN_PROGRESS' || detailTab !== 'progress') return;
    const controller = new AbortController();
    setProgressConnection('connecting');
    setProgressError('');
    void fetch(`${API}/api/v1/exam-sessions/${selected.id}/progress`, { credentials: 'include', cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) {
          window.location.assign('/login');
          throw new Error('Phiên đăng nhập đã hết hạn.');
        }
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error ?? `Không tải được trạng thái sinh viên (HTTP ${response.status}).`);
        setCandidateProgress({ ...result.progress, refreshedAt: new Date().toISOString() });
        setProgressConnection('live');
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setProgressConnection('disconnected');
        setProgressError(reason instanceof Error ? reason.message : 'Không tải được trạng thái sinh viên.');
      });
    return () => controller.abort();
  }, [activeTab, sessionDetailOpen, selected?.id, selected?.status, detailTab, progressRefreshKey]);
  useEffect(() => {
    if (activeTab !== 'sessions' || !sessionDetailOpen || !selected || detailTab !== 'progress' || !canOperateExams(user?.role)) return;
    const controller = new AbortController();
    setRecordingsError('');
    void fetch(`${API}/api/v1/exam-sessions/${selected.id}/recordings`, { credentials: 'include', cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (response.status === 401) {
          window.location.assign('/login');
          throw new Error('Phiên đăng nhập đã hết hạn.');
        }
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error ?? `Không tải được dữ liệu bài làm (HTTP ${response.status}).`);
        const byCandidate: Record<string, CandidateRecordings> = {};
        for (const candidate of (result as { candidates: Array<CandidateRecordings & { id: string }> }).candidates) {
          byCandidate[candidate.id] = candidate;
        }
        setCandidateRecordings({ sessionId: selected.id, byCandidate });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setRecordingsError(reason instanceof Error ? reason.message : 'Không tải được dữ liệu bài làm.');
      });
    return () => controller.abort();
  }, [activeTab, sessionDetailOpen, selected?.id, detailTab, recordingsRefreshKey, user?.role]);
  const sessionPageCount = Math.max(1, Math.ceil(sessions.length / sessionPageSize));
  const currentSessionPage = Math.min(sessionPage, sessionPageCount);
  const visibleSessions = sessions.slice((currentSessionPage - 1) * sessionPageSize, currentSessionPage * sessionPageSize);
  const firstVisibleSession = sessions.length ? (currentSessionPage - 1) * sessionPageSize + 1 : 0;
  const lastVisibleSession = Math.min(currentSessionPage * sessionPageSize, sessions.length);
  const filteredCandidates = selected?.candidates.filter((candidate) => {
    const term = candidateSearch.trim().toLocaleLowerCase('vi-VN');
    return !term || `${candidate.fullName} ${candidate.candidateRef}`.toLocaleLowerCase('vi-VN').includes(term);
  }) ?? [];
  const detailCandidateCount = filteredCandidates.length;
  const candidatePageCount = Math.max(1, Math.ceil(detailCandidateCount / candidatePageSize));
  const currentCandidatePage = Math.min(candidatePage, candidatePageCount);
  const visibleCandidates = filteredCandidates.slice((currentCandidatePage - 1) * candidatePageSize, currentCandidatePage * candidatePageSize);
  const firstVisibleCandidate = detailCandidateCount ? (currentCandidatePage - 1) * candidatePageSize + 1 : 0;
  const lastVisibleCandidate = Math.min(currentCandidatePage * candidatePageSize, detailCandidateCount);
  const studentById = new Map(students.map((student) => [student.id, student]));
  const currentProgressCandidates = candidateProgress && candidateProgress.sessionId === selected?.id ? candidateProgress.candidates : [];
  const canViewSubmissions = canOperateExams(user?.role);
  const monitorAudioByCandidate = candidateRecordings && candidateRecordings.sessionId === selected?.id ? candidateRecordings.byCandidate : {};
  const monitorCandidates = currentProgressCandidates.filter((candidate) => {
    const term = monitorSearch.trim().toLocaleLowerCase('vi-VN');
    const username = candidate.studentId ? studentById.get(candidate.studentId)?.username ?? '' : '';
    if (term && !`${candidate.fullName} ${candidate.candidateRef} ${username}`.toLocaleLowerCase('vi-VN').includes(term)) return false;
    if (monitorFilter === 'all') return true;
    if (monitorFilter === 'late' || monitorFilter === 'missing') {
      const audio = monitorAudioByCandidate[candidate.id];
      if (!audio) return false;
      return monitorFilter === 'late'
        ? audio.recordings.some((recording) => recording.late)
        : audio.recordings.some((recording) => recording.status === 'MISSING');
    }
    return candidate.examStatus === monitorFilter;
  });
  const progressPageCount = Math.max(1, Math.ceil(monitorCandidates.length / progressPageSize));
  const currentProgressPage = Math.min(progressPage, progressPageCount);
  const visibleProgressCandidates = monitorCandidates.slice((currentProgressPage - 1) * progressPageSize, currentProgressPage * progressPageSize);
  const progressCounts = currentProgressCandidates.reduce((counts, candidate) => {
    counts[candidate.examStatus] += 1;
    return counts;
  }, { NOT_STARTED: 0, IN_PROGRESS: 0, DISCONNECTED: 0, SUBMITTED: 0, LOCKED: 0 });
  const monitorAudioTotals = canViewSubmissions ? currentProgressCandidates.reduce((totals, candidate) => {
    const audio = monitorAudioByCandidate[candidate.id];
    if (audio) {
      totals.total += audio.recordings.length;
      totals.verified += audio.recordings.filter((recording) => recording.status === 'VERIFIED').length;
    }
    return totals;
  }, { total: 0, verified: 0 }) : null;
  const hasProgressSnapshot = candidateProgress?.sessionId === selected?.id;
  const progressErrorLabel = progressError === 'SESSION_NOT_IN_PROGRESS'
    ? 'Backend đang chạy phiên bản cũ. Khởi động lại backend để tải trạng thái của ca đã kết thúc.'
    : progressError;
  const firstVisibleProgress = monitorCandidates.length ? (currentProgressPage - 1) * progressPageSize + 1 : 0;
  const lastVisibleProgress = Math.min(currentProgressPage * progressPageSize, monitorCandidates.length);
  useEffect(() => { if (progressPage > progressPageCount) setProgressPage(progressPageCount); }, [progressPage, progressPageCount]);
  useEffect(() => { if (candidatePage > candidatePageCount) setCandidatePage(candidatePageCount); }, [candidatePage, candidatePageCount]);
  const assignedStudents = new Set(selected?.candidates.map((candidate) => candidate.studentId));
  const availableStudents = students.filter((student) => student.isActive && student.username && !assignedStudents.has(student.id));
  const availableProctors = proctors.filter((proctor) => !selected?.proctors.some((assigned) => assigned.id === proctor.id));
  const canEditRoster = canOperateExams(user?.role) && (selected?.status === 'DRAFT' || selected?.status === 'SCHEDULED');
  const canEditAttendance = Boolean(selected && !['COMPLETED', 'CANCELLED'].includes(selected.status));
  const attendanceSummary = selected?.candidates.reduce((counts, candidate) => {
    const key = candidate.attendanceStatus === 'PRESENT' ? 'present' : candidate.attendanceStatus === 'ABSENT' ? 'absent' : 'pending';
    counts[key] += 1;
    return counts;
  }, { pending: 0, present: 0, absent: 0 }) ?? { pending: 0, present: 0, absent: 0 };

  async function perform(action: () => Promise<unknown>, message: string): Promise<boolean> {
    setBusy(true); setError(''); setNotice('');
    try { await action(); setNotice(message); await load(); return true; }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Thao tác thất bại.'); return false; }
    finally { setBusy(false); }
  }

  async function logout() {
    try { await request('/api/v1/auth/logout', { method: 'POST' }); } finally { window.location.assign('/login'); }
  }

  async function createSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (createStep < 2) {
      if (validateCreateStep(form, createStep)) goToCreateStep(createStep + 1);
      return;
    }
    if (!validateCreateStep(form, createStep)) return;
    const data = new FormData(form);
    const startsAt = new Date(String(data.get('startsAt'))).toISOString();
    const endsAt = new Date(String(data.get('endsAt'))).toISOString();
    const formSourceId = String(data.get('formSourceId') ?? '').trim();
    const created = await perform(() => request('/api/v1/exam-sessions', { method: 'POST', body: JSON.stringify({
      code: data.get('code'), name: data.get('name'), subject: data.get('subject'), startsAt, endsAt, examCode: data.get('examCode'),

      lateUploadGraceSeconds: Number(data.get('lateUploadGraceSeconds') ?? 0),
      ...(formSourceId ? { formSourceId } : {}),
    }) }), 'Đã tạo ca thi ở trạng thái Nháp.');
    if (created) { form.reset(); setCreateStep(0); setExamSourcePreview(null); setActiveTab('sessions'); }
  }

  function validateCreateStep(form: HTMLFormElement, step: number) {
    const group = form.querySelector<HTMLElement>(`[data-create-step="${step}"]`);
    const inputs = Array.from(group?.querySelectorAll<HTMLInputElement>('input') ?? []);
    const invalid = inputs.find((input) => !input.checkValidity());
    if (invalid) { invalid.reportValidity(); return false; }
    return true;
  }

  function goToCreateStep(step: number) {
    setCreateStepDirection(step > createStep ? 'forward' : 'backward');
    setError('');
    setCreateStep(step);
  }

  async function previewExamSource(form: HTMLFormElement | null) {
    const formSourceId = String(form ? new FormData(form).get('formSourceId') ?? '' : '').trim();
    if (!formSourceId) {
      setExamSourcePreview(null);
      setError('Nhập mã nguồn đề trước khi thử tải.');
      return;
    }
    const isLegacyUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(formSourceId);
    const isReadableSourceId = /^[A-Z0-9][A-Z0-9-]{0,19}-F(?:0[1-9]|[1-9][0-9])$/.test(formSourceId);
    if (!isLegacyUuid && !isReadableSourceId) {
      setExamSourcePreview(null);
      setError('Mã nguồn đề không hợp lệ. Dùng mã như PEN401-F04 hoặc UUID cũ.');
      return;
    }
    setPreviewingExam(true); setError(''); setNotice(''); setExamSourcePreview(null);
    try {
      const { preview } = await request<{ preview: ExamSourcePreview }>('/api/v1/exam-source/preview', {
        method: 'POST', body: JSON.stringify({ formSourceId }),
      });
      setExamSourcePreview(preview);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tải thử đề từ kho.');
    } finally { setPreviewingExam(false); }
  }

  async function createStaffAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const created = await perform(() => request('/api/v1/admin/accounts', { method: 'POST', body: JSON.stringify({
      role: data.get('role'), fullName: data.get('fullName'), email: data.get('email'), password: data.get('password'),
    }) }), 'Đã tạo tài khoản nhân sự.');
    if (created) { form.reset(); setStaffRole('PROCTOR'); }
  }

  async function updateStaffRole(account: User, role: User['role']) {
    if (role === account.role) return;
    setSavingStaffRoleId(account.id);
    const updated = await perform(() => request<{ user: User }>(`/api/v1/admin/accounts/${account.id}`, {
      method: 'PATCH', body: JSON.stringify({ role }),
    }), `Đã cập nhật vai trò của ${account.fullName}.`);
    if (updated) {
      setStaffAccounts((current) => current.map((item) => item.id === account.id ? { ...item, role } : item));
      if (account.id === user?.id && role !== 'ADMIN') setActiveTab('overview');
    }
    setSavingStaffRoleId('');
  }

  function saveStudent(id: string | null, changes: StudentChanges) {
    if (user?.role !== 'ADMIN') return Promise.resolve(false);
    return perform(
      () => request(id ? `/api/v1/students/${id}` : '/api/v1/students', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(changes),
      }),
      id ? 'Đã lưu tài khoản sinh viên.' : 'Đã tạo tài khoản sinh viên.',
    );
  }

  function setStudentActive(student: Student, isActive: boolean) {
    if (user?.role !== 'ADMIN') return Promise.resolve(false);
    return perform(
      () => request(`/api/v1/students/${student.id}`, isActive
        ? { method: 'PATCH', body: JSON.stringify({ isActive }) }
        : { method: 'DELETE' }),
      isActive ? 'Đã kích hoạt lại tài khoản sinh viên.' : 'Đã vô hiệu hóa tài khoản sinh viên.',
    );
  }

  async function addCandidate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const studentId = String(data.get('studentId') || '');
    const student = availableStudents.find((item) => item.id === studentId);
    if (!student?.username) {
      setNotice('');
      setError('Vui lòng chọn sinh viên từ danh sách.');
      return;
    }
    const added = await perform(() => request(`/api/v1/exam-sessions/${selected.id}/candidates`, { method: 'POST', body: JSON.stringify({
      candidateRef: student.username, studentId, fullName: student.fullName,
    }) }), 'Đã thêm thí sinh.');
    if (added) {
      form.reset();
      setCandidateStudentId('');
      setCandidatePage(Math.ceil((selected.candidates.length + 1) / candidatePageSize));
    }
  }

  async function assignProctor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const userId = String(data.get('userId') || '');
    if (!userId) {
      setError('Vui lòng chọn giám thị.');
      return;
    }
    const assigned = await perform(() => request(`/api/v1/exam-sessions/${selected.id}/proctors`, { method: 'POST', body: JSON.stringify({ userId }) }), 'Đã phân công giám thị.');
    if (assigned) {
      form.reset();
      setAssignedProctorId('');
    }
  }

  async function updateSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const body: Record<string, unknown> = {
      ...Object.fromEntries(data.entries()),
      formSourceId: String(data.get('formSourceId') ?? '').trim() || null,
    };
    body.startsAt = new Date(String(body.startsAt)).toISOString();
    body.endsAt = new Date(String(body.endsAt)).toISOString();

    body.lateUploadGraceSeconds = Number(body.lateUploadGraceSeconds ?? 0);
    await perform(() => request(`/api/v1/exam-sessions/${selected.id}`, { method: 'PATCH', body: JSON.stringify(body) }), 'Đã lưu thông tin ca thi.');
  }

  async function importExamPackage() {
    if (!selected?.formSourceId) {
      setError('Vui lòng nhập và lưu mã nguồn đề trước khi tải.');
      return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      const { importedExam } = await request<{ importedExam: { revisionNo: number; checksum: string } }>(
        `/api/v1/exam-sessions/${selected.id}/exam-package/import`, { method: 'POST' },
      );
      setNotice(`Đã tải và ghim đề revision ${importedExam.revisionNo} (${importedExam.checksum.slice(0, 12)}…).`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tải đề từ kho đề.');
    } finally { setBusy(false); }
  }

  async function removeProctor(userId: string) {
    if (!selected) return;
    await perform(() => request(`/api/v1/exam-sessions/${selected.id}/proctors/${userId}`, { method: 'DELETE' }), 'Đã bỏ phân công giám thị.');
  }

  async function updateStatus(status: string) {
    if (!selected) return;
    const path = status === 'SCHEDULED' || status === 'CANCELLED'
      ? `/api/v1/exam-sessions/${selected.id}`
      : `/api/v1/exam-sessions/${selected.id}/status`;
    await perform(() => request(path, { method: 'PATCH', body: JSON.stringify({ status }) }), `Đã cập nhật: ${statusLabel[status]}.`);
  }

  async function updateAttendance(candidateId: string, attendanceStatus: 'PRESENT' | 'ABSENT') {
    if (!selected) return;
    const label = attendanceStatus === 'PRESENT' ? 'Có mặt' : 'Vắng mặt';
    await perform(() => request(`/api/v1/exam-sessions/${selected.id}/candidates/${candidateId}/attendance`, {
      method: 'PATCH', body: JSON.stringify({ attendanceStatus }),
    }), `Đã ghi nhận: ${label}.`);
  }

  function openReentryDialog(candidate: CandidateProgress) {
    setReentryCandidate(candidate);
    setReentryReason('Mất kết nối hoặc sự cố bất ngờ');
  }

  async function approveReentry() {
    if (!selected || !reentryCandidate || selected.status !== 'IN_PROGRESS' || !reentryCandidate.studentId) return;
    const trimmedReason = reentryReason.trim();
    if (trimmedReason.length < 3) {
      setError('Lý do duyệt vào lại phải có ít nhất 3 ký tự.');
      return;
    }
    setReentrySubmitting(true);
    const approved = await perform(() => request(
      `/api/v1/exam-sessions/${selected.id}/candidates/${reentryCandidate.id}/reentry-approval`,
      { method: 'POST', body: JSON.stringify({ reason: trimmedReason }) },
    ), `Đã cho phép ${reentryCandidate.fullName} vào lại bài thi.`);
    setReentrySubmitting(false);
    if (approved) {
      setReentryCandidate(null);
      setProgressRefreshKey((value) => value + 1);
    }
  }

  function openLockDialog(candidate: CandidateProgress, mode: 'lock' | 'unlock') {
    setLockDialog({ candidate, mode });
    setLockReason('');
    setLockDialogError('');
  }

  async function submitCandidateLock() {
    if (!selected || !lockDialog) return;
    const { candidate, mode } = lockDialog;
    const trimmedReason = lockReason.trim();
    if (mode === 'lock' && !trimmedReason) {
      setLockDialogError('Vui lòng nhập lý do khóa máy thi.');
      return;
    }
    if (trimmedReason.length > 500) {
      setLockDialogError('Lý do không được vượt quá 500 ký tự.');
      return;
    }
    setLockSubmitting(true);
    setLockDialogError('');
    setNotice('');
    try {
      await request(
        `/api/v1/exam-sessions/${selected.id}/candidates/${candidate.id}/${mode}`,
        { method: 'POST', body: JSON.stringify(mode === 'lock' ? { reason: trimmedReason } : trimmedReason ? { reason: trimmedReason } : {}) },
      );
      setNotice(mode === 'lock' ? `Đã khóa máy thi của ${candidate.fullName}.` : `Đã mở khóa máy thi của ${candidate.fullName}.`);
      setLockDialog(null);
      setProgressRefreshKey((value) => value + 1);
    } catch (cause) {
      setLockDialogError(cause instanceof Error ? cause.message : 'Thao tác thất bại.');
    } finally { setLockSubmitting(false); }
  }
  async function removeCandidate(candidateId: string) {
    if (!selected) return;
    await perform(() => request(`/api/v1/exam-sessions/${selected.id}/candidates/${candidateId}`, { method: 'DELETE' }), 'Đã xóa thí sinh khỏi ca thi.');
  }

  function openSession(sessionId: string, nextTab: 'config' | 'students' | 'proctors' | 'progress' | 'logs' = user?.role === 'PROCTOR' ? 'students' : 'config') {
    setSelectedId(sessionId);
    setSessionDetailOpen(true);
    setActiveTab('sessions');
    setDetailTab(nextTab);
  }

  if (loading && !user) return <main className="center-state">Đang kiểm tra phiên đăng nhập…</main>;
  if (!user) return <main className="center-state">Đang chuyển đến trang đăng nhập…</main>;

  const activitySecurityCount = activityLogs.reduce((count, log) => count + (securityWarningActions.has(log.action) ? 1 : 0), 0);

  const tabMeta: Record<WorkspaceTab, { label: string; description: string }> = {
    overview: { label: 'Tổng quan', description: 'Tóm tắt tình hình các ca thi.' },
    sessions: { label: 'Ca thi', description: 'Theo dõi lịch, roster và tiến độ từng ca.' },
    'create-session': { label: 'Tạo ca thi', description: 'Lập ca thi mới và chuẩn bị thông tin ban đầu.' },
    proctors: { label: 'Tài khoản nhân sự', description: 'Tạo tài khoản Admin, Hội đồng và Giám thị.' },
    students: { label: 'Tài khoản sinh viên', description: 'Quản lý tài khoản dự thi.' },
    activity: { label: 'Nhật ký sinh viên', description: 'Thao tác của sinh viên trong ca thi, theo dõi theo từng bài.' },
    'system-logs': { label: 'Nhật ký hệ thống', description: 'Thao tác quản trị và sự kiện hệ thống, tách biệt với nhật ký sinh viên.' },
    submissions: { label: 'Bài làm', description: 'Tra cứu câu trả lời và kết quả chấm của thí sinh.' },
    'recording-ops': { label: 'Vận hành audio', description: 'Theo dõi và xử lý queue xác minh bản ghi.' },
    'system-admin': { label: 'Quản trị hệ thống', description: 'Sức khỏe dịch vụ, lưu trữ MinIO và tra cứu CSDL.' },
  };
  const normalizedStaffSearch = staffSearch.trim().toLocaleLowerCase('vi');
  const filteredStaffAccounts = staffAccounts.filter((account) =>
    [account.fullName, account.email, roleLabel(account.role)].some((value) => value.toLocaleLowerCase('vi').includes(normalizedStaffSearch)),
  );
  const navSections: WorkspaceSidebarSection[] = canOperateExams(user.role)
    ? [
      { label: 'ĐIỀU HÀNH', items: [
        { id: 'overview', label: 'Tổng quan', icon: LuLayoutDashboard },
        { id: 'sessions', label: 'Ca thi', icon: LuCalendarDays },
      ] },
      { label: 'HỘI ĐỒNG', items: [
        { id: 'create-session', label: 'Tạo ca thi', icon: LuCalendarCheck2 },
        { id: 'submissions', label: 'Bài làm', icon: LuClipboardList },
      ] },
      { label: 'HỆ THỐNG', items: [
        { id: 'activity', label: 'Nhật ký sinh viên', icon: LuHistory },
        { id: 'recording-ops', label: 'Vận hành audio', icon: LuActivity },
      ] },
      ...(user.role === 'ADMIN' ? [{ label: 'QUẢN TRỊ HỆ THỐNG', items: [
        { id: 'students' as const, label: 'Tài khoản sinh viên', icon: LuUsers },
        { id: 'proctors' as const, label: 'Tài khoản nhân sự', icon: LuUserRoundPlus },
        { id: 'system-admin' as const, label: 'Sức khỏe hệ thống', icon: LuActivity },
        { id: 'system-logs' as const, label: 'Nhật ký hệ thống', icon: LuScrollText },
      ] }] : []),
    ]
    : [{ label: 'GIÁM THỊ', items: [
      { id: 'overview', label: 'Tổng quan', icon: LuLayoutDashboard },
      { id: 'sessions', label: 'Ca thi', icon: LuCalendarDays },
    ] }];
  const scheduledSessions = sessions
    .filter((item) => item.status === 'SCHEDULED')
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    .slice(0, 4);
  const ongoingSessions = sessions
    .filter((item) => item.status === 'IN_PROGRESS')
    .sort((a, b) => new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime());
  const inProgressCount = sessions.filter((item) => item.status === 'IN_PROGRESS').length;
  const candidateCount = sessions.reduce((count, item) => count + item.candidates.length, 0);
  const sessionStatusSummary = [
    { key: 'SCHEDULED', label: 'Đã lên lịch', count: sessions.filter((item) => item.status === 'SCHEDULED').length, tone: 'scheduled' },
    { key: 'IN_PROGRESS', label: 'Đang thi', count: inProgressCount, tone: 'in-progress' },
    { key: 'DRAFT', label: 'Bản nháp', count: sessions.filter((item) => item.status === 'DRAFT').length, tone: 'draft' },
    { key: 'COMPLETED', label: 'Hoàn tất', count: sessions.filter((item) => item.status === 'COMPLETED').length, tone: 'completed' },
    { key: 'CANCELLED', label: 'Đã hủy', count: sessions.filter((item) => item.status === 'CANCELLED').length, tone: 'cancelled' },
  ];
  const statusTotal = Math.max(1, sessions.length);
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  const weekSchedule = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    const nextDate = new Date(date);
    nextDate.setDate(date.getDate() + 1);
    return {
      date,
      count: sessions.filter((item) => item.status === 'SCHEDULED' && new Date(item.startsAt) >= date && new Date(item.startsAt) < nextDate).length,
    };
  });
  const weekPeak = Math.max(1, ...weekSchedule.map((day) => day.count));
  const activeTabMeta = tabMeta[activeTab];
  const activeGroup = activeTab === 'overview' || activeTab === 'sessions' ? 'Điều hành' : ['students', 'proctors', 'system-admin', 'system-logs'].includes(activeTab) ? 'Quản trị hệ thống' : 'Quản trị';

  return (
    <main className="app-shell">
      <WorkspaceSidebar
        activeTab={activeTab}
        sections={navSections}
        user={user}
        onNavigate={(tab) => { setActiveTab(tab); if (tab === 'sessions') setSessionDetailOpen(false); }}
        onLogout={() => void logout()}
      />
      <section className="workspace">
        <header className="topbar">
          <div><span className="crumb">{activeGroup}</span><span className="crumb-sep">/</span><strong>{activeTabMeta.label}</strong></div>
          <div className="top-actions">
            <span className="role-chip">{roleLabel(user.role).toUpperCase()}</span>
          </div>
        </header>
        {error || notice ? <div className="toast-stack">
          {error ? <div className="toast error" role="alert">
            <span className="toast-icon"><LuCircleX aria-hidden="true" /></span>
            <span className="toast-content"><strong>Có lỗi xảy ra</strong><span>{error}</span></span>
            <button className="toast-close" type="button" aria-label="Đóng thông báo lỗi" onClick={() => setError('')}><LuX aria-hidden="true" /></button>
          </div> : null}
          {notice ? <div className="toast success" role="status">
            <span className="toast-icon"><LuCheck aria-hidden="true" /></span>
            <span className="toast-content"><strong>Thao tác thành công</strong><span>{notice}</span></span>
            <button className="toast-close" type="button" aria-label="Đóng thông báo" onClick={() => setNotice('')}><LuX aria-hidden="true" /></button>
          </div> : null}
        </div> : null}
        <div className="content">
          <div key={activeTab} className="workspace-tab-content">
          {activeTab === 'overview' ? (
            <>
              <section className="page-heading">
                <div><p className="eyebrow">TRUNG TÂM ĐIỀU HÀNH</p><h1>Tổng quan</h1><p className="muted">{tabMeta.overview.description}</p></div>
              </section>
              <section className="stat-grid" aria-label="Tổng hợp ca thi">
                <article className="stat-card"><span className="stat-icon"><LuCalendarDays aria-hidden="true" /></span><div className="stat-copy"><span>Tổng số ca</span><strong>{sessions.length}</strong><small>Trong hệ thống</small></div></article>
                <article className="stat-card"><span className="stat-icon"><LuCalendarClock aria-hidden="true" /></span><div className="stat-copy"><span>Đã lên lịch</span><strong>{sessionStatusSummary[0].count}</strong><small>Đang chờ tổ chức</small></div></article>
                <article className="stat-card stat-card-live"><span className="stat-icon"><LuPlay aria-hidden="true" /></span><div className="stat-copy"><span>Đang diễn ra</span><strong>{inProgressCount}</strong><small>{ongoingSessions.reduce((sum, item) => sum + item.candidates.length, 0)} thí sinh trong ca</small></div></article>
                <article className="stat-card"><span className="stat-icon"><LuUsers aria-hidden="true" /></span><div className="stat-copy"><span>Lượt thí sinh</span><strong>{candidateCount}</strong><small>Tổng trong các ca</small></div></article>
              </section>
              <section className="overview-main-grid" aria-label="Tình hình ca thi">
                <article className="panel overview-panel overview-live-panel">
                  <div className="overview-panel-heading">
                    <div className="overview-title-wrap"><span className="overview-heading-icon live"><LuActivity aria-hidden="true" /></span><div><h2>Ca đang diễn ra</h2><p className="muted">Mở theo dõi tiến độ thí sinh của từng ca.</p></div></div>
                    <span className="overview-count-pill live">{inProgressCount} đang thi</span>
                  </div>
                  {ongoingSessions.length ? <div className="overview-session-list">{ongoingSessions.map((item) => (
                    <button className="overview-session-row overview-live-row" key={item.id} type="button" onClick={() => openSession(item.id, user.role === 'PROCTOR' ? 'students' : 'progress')}>
                      <span className="overview-session-icon live"><LuPlay aria-hidden="true" /></span>
                      <span className="overview-session-copy"><strong>{item.name}</strong><small>{item.code} · {item.subject} · Kết thúc {new Date(item.endsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</small></span>
                      <span className="overview-live-candidates"><LuUsers aria-hidden="true" />{item.candidates.length} thí sinh</span>
                      <span className="overview-live-cta">Theo dõi <LuArrowRight aria-hidden="true" /></span>
                    </button>
                  ))}</div> : <div className="overview-compact-empty"><LuCircleCheck aria-hidden="true" /><div><strong>Hiện không có ca thi đang diễn ra</strong><span>Ca được bắt đầu sẽ xuất hiện tại đây.</span></div></div>}
                </article>

                <article className="panel overview-panel overview-status-panel">
                  <div className="overview-panel-heading">
                    <div className="overview-title-wrap"><span className="overview-heading-icon"><LuActivity aria-hidden="true" /></span><div><h2>Phân bố ca thi</h2><p className="muted">Tình trạng hiện tại của các ca.</p></div></div>
                    <button className="overview-text-action" type="button" onClick={() => setActiveTab('sessions')}>Danh sách <LuArrowRight aria-hidden="true" /></button>
                  </div>
                  {sessions.length ? <>
                    <div className="overview-status-bar" role="img" aria-label={sessionStatusSummary.map((item) => `${item.label}: ${item.count}`).join(', ')}>
                      {sessionStatusSummary.filter((item) => item.count > 0).map((item) => <span key={item.key} className={`status-segment ${item.tone}`} style={{ width: `${item.count / statusTotal * 100}%` }} />)}
                    </div>
                    <div className="overview-status-legend">{sessionStatusSummary.map((item) => <div className="overview-status-item" key={item.key}><span className={`status-dot ${item.tone}`} /><span>{item.label}</span><strong>{item.count}</strong></div>)}</div>
                  </> : <div className="overview-compact-empty"><LuCalendarDays aria-hidden="true" /><div><strong>Chưa có dữ liệu ca thi</strong><span>Tổng hợp trạng thái sẽ hiển thị sau khi tạo ca.</span></div></div>}
                </article>
              </section>

              <section className="overview-bottom-grid" aria-label="Lịch thi">
                <article className="panel overview-panel overview-week-panel">
                  <div className="overview-panel-heading">
                    <div className="overview-title-wrap"><span className="overview-heading-icon"><LuCalendarDays aria-hidden="true" /></span><div><h2>Lịch trong 7 ngày</h2><p className="muted">Số ca đã lên lịch theo ngày bắt đầu.</p></div></div>
                    <span className="overview-small-total">{sessionStatusSummary[0].count} ca đã lên lịch</span>
                  </div>
                  <div className="overview-week-chart" role="img" aria-label={weekSchedule.map((day) => `${day.date.toLocaleDateString('vi-VN', { weekday: 'long' })}: ${day.count} ca`).join(', ')}>
                    {weekSchedule.map((day) => <div className="overview-week-day" key={day.date.toISOString()}>
                      <strong>{day.count || ''}</strong><div className="overview-week-track"><span style={{ height: `${Math.max(day.count ? 18 : 4, day.count / weekPeak * 100)}%` }} /></div><small>{day.date.toLocaleDateString('vi-VN', { weekday: 'short' })}</small><time>{day.date.getDate()}/{day.date.getMonth() + 1}</time>
                    </div>)}
                  </div>
                </article>
                <article className="panel overview-panel overview-upcoming-panel">
                  <div className="overview-panel-heading">
                    <div className="overview-title-wrap"><span className="overview-heading-icon"><LuClock3 aria-hidden="true" /></span><div><h2>Ca thi sắp tới</h2><p className="muted">Các lịch gần nhất đang chờ tổ chức.</p></div></div>
                    <button className="overview-text-action" type="button" onClick={() => setActiveTab('sessions')}>Tất cả ca <LuArrowRight aria-hidden="true" /></button>
                  </div>
                  {scheduledSessions.length ? <div className="overview-upcoming-list">{scheduledSessions.map((item) => (
                    <button className="overview-upcoming-row" key={item.id} type="button" onClick={() => openSession(item.id)}>
                      <span className="overview-upcoming-date"><strong>{new Date(item.startsAt).getDate()}</strong><small>{new Date(item.startsAt).toLocaleDateString('vi-VN', { month: 'short' })}</small></span>
                      <span className="overview-session-copy"><strong>{item.name}</strong><small>{item.code} · {item.subject}</small></span>
                      <span className="overview-upcoming-time">{new Date(item.startsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                    </button>
                  ))}</div> : <div className="overview-compact-empty"><LuCalendarClock aria-hidden="true" /><div><strong>Chưa có ca thi sắp tới</strong><span>{canOperateExams(user.role) ? 'Tạo ca thi để bắt đầu xếp lịch.' : 'Ca được phân công sẽ hiển thị tại đây.'}</span></div>{canOperateExams(user.role) ? <button className="button secondary" type="button" onClick={() => setActiveTab('create-session')}><LuPlus aria-hidden="true" />Tạo ca thi</button> : null}</div>}
                </article>
              </section>
            </>
          ) : null}

          {activeTab === 'sessions' ? (
            <>
              <section className="page-heading session-page-heading">
                <div><p className="eyebrow">ĐIỀU HÀNH KỲ THI</p><h1>{sessionDetailOpen ? 'Chi tiết ca thi' : 'Ca thi'}</h1><p className="muted">{sessionDetailOpen && selected ? `${selected.name} · ${selected.code} · ${selected.subject}` : tabMeta.sessions.description}</p></div>
                <div className="heading-actions">{sessionDetailOpen ? <button className="button secondary" type="button" onClick={() => setSessionDetailOpen(false)}><LuArrowLeft aria-hidden="true" />Quay lại danh sách</button> : <><div className="heading-count session-total"><strong>{sessions.length}</strong><span>ca thi</span></div>{canOperateExams(user.role) ? <button className="button primary" type="button" onClick={() => setActiveTab('create-session')}><LuPlus aria-hidden="true" />Tạo ca thi</button> : null}</>}</div>
              </section>
              {!sessionDetailOpen ? <>
              <div className="section-heading session-section-heading"><div><h2>Danh sách ca</h2><p className="muted">Chọn mã ca để mở chi tiết và thao tác.</p></div><div className="session-heading-tools"><div className="status-legend"><span><i className="dot green" /> Đã lên lịch</span><span><i className="dot amber" /> Đang thi</span></div></div></div>
              <div className="session-layout list-only table-view">
                <section className="panel session-list" aria-label="Danh sách ca thi">
                  {sessions.length ? <><div className="session-table-scroll"><table className="session-table"><thead><tr><th>Mã ca</th><th>Tên kỳ thi</th><th>Môn thi</th><th>Mã đề</th><th>Bắt đầu</th><th>Thí sinh</th><th>Trạng thái</th></tr></thead><tbody>{visibleSessions.map((item) => <tr key={item.id} className={selected?.id === item.id ? 'selected' : ''}>
                    <td><button className="session-table-select" type="button" aria-pressed={selected?.id === item.id} onClick={() => openSession(item.id)}>{item.code}</button></td>
                    <td className="session-table-name">{item.name}</td><td>{item.subject}</td><td>{item.examCode || <span className="table-muted">Chưa có mã đề</span>}</td><td>{dateLabel(item.startsAt)}</td><td>{item.candidates.length}</td><td><span className={`badge ${item.status.toLowerCase()}`}>{statusLabel[item.status] ?? item.status}</span></td>
                  </tr>)}</tbody></table></div><div className="session-table-pagination">
                    <span className="session-pagination-summary">Hiển thị <strong>{firstVisibleSession}–{lastVisibleSession}</strong> trong <strong>{sessions.length}</strong> ca</span>
                    <div className="session-pagination-controls"><button type="button" disabled={currentSessionPage <= 1} aria-label="Trang trước" onClick={() => setSessionPage(currentSessionPage - 1)}>Trước</button><span>Trang <strong>{currentSessionPage}</strong> / {sessionPageCount}</span><button type="button" disabled={currentSessionPage >= sessionPageCount} aria-label="Trang sau" onClick={() => setSessionPage(currentSessionPage + 1)}>Sau</button></div>
                    <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số ca mỗi trang" value={String(sessionPageSize)} onChange={(value) => { setSessionPageSize(Number(value)); setSessionPage(1); }} options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))} placeholder="10" /></label>
                  </div></> : <div className="empty-state"><LuCalendarDays aria-hidden="true" /><strong>Chưa có ca thi</strong><p>{canOperateExams(user.role) ? 'Tạo ca thi đầu tiên để bắt đầu quản lý.' : 'Hội đồng chưa phân công ca cho bạn.'}</p>{canOperateExams(user.role) ? <button className="button primary" type="button" onClick={() => setActiveTab('create-session')}><LuPlus aria-hidden="true" />Tạo ca thi</button> : null}</div>}
                </section>
              </div>
              </> : null}
                {sessionDetailOpen && selected ? <section key={`session-detail-${selected.id}`} className="panel detail-panel" aria-label={`Chi tiết ca ${selected.code}`}>
                  <div className="detail-head"><div><span className="eyebrow">CHI TIẾT CA THI</span><h2>{selected.name}</h2><p className="muted">{selected.code} · {selected.subject}</p></div><div className="detail-head-side">
                    <div className={`detail-status-card ${selected.status.toLowerCase()}`} aria-label={`Trạng thái: ${statusLabel[selected.status] ?? selected.status}`}><span className="detail-status-indicator" /><span><small>TRẠNG THÁI</small><strong>{statusLabel[selected.status] ?? selected.status}</strong></span></div>
                  </div></div>
                  <div className="detail-tabs" role="tablist" aria-label="Thông tin ca thi">
                    <button id="detail-tab-config" className={detailTab === 'config' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'config'} aria-controls="detail-panel-config" onClick={() => setDetailTab('config')}>Cấu hình ca thi</button>
                    <button id="detail-tab-students" className={detailTab === 'students' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'students'} aria-controls="detail-panel-students" onClick={() => setDetailTab('students')}>Sinh viên<span className="detail-tab-count">{selected.candidates.length}</span></button>
                    <button id="detail-tab-proctors" className={detailTab === 'proctors' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'proctors'} aria-controls="detail-panel-proctors" onClick={() => setDetailTab('proctors')}>Giám thị<span className="detail-tab-count">{selected.proctors.length}</span></button>
                    <button id="detail-tab-progress" className={detailTab === 'progress' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'progress'} aria-controls="detail-panel-progress" onClick={() => setDetailTab('progress')}><LuActivity aria-hidden="true" />Theo dõi bài làm</button>
                    <button id="detail-tab-logs" className={detailTab === 'logs' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'logs'} aria-controls="detail-panel-logs" onClick={() => setDetailTab('logs')}><LuHistory aria-hidden="true" />Nhật ký trực tiếp</button>
                  </div>
                  <div key={detailTab} className="detail-tab-content">
                  {detailTab === 'config' ? <div id="detail-panel-config" className="detail-tab-panel" role="tabpanel" aria-labelledby="detail-tab-config">
                  <div className="detail-facts"><div><small>THỜI GIAN</small><strong>{dateLabel(selected.startsAt)}</strong><span>đến {new Date(selected.endsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span></div><div><small>MÃ ĐỀ</small><strong><LuHash aria-hidden="true" />{selected.examCode || 'Chưa có mã đề'}</strong></div><div className="detail-facts-actions">
                    {canOperateExams(user.role) && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') ? <>
                      {selected.status === 'DRAFT' ? <button className="button primary" disabled={busy} onClick={() => void updateStatus('SCHEDULED')}>Đưa lên lịch</button> : <button className="button primary session-action-button" disabled={busy} onClick={() => void updateStatus('IN_PROGRESS')}><LuPlay aria-hidden="true" /><span>Bắt đầu ca thi</span></button>}
                      <button className="button danger-quiet" disabled={busy} onClick={() => void updateStatus('CANCELLED')}><LuCircleX aria-hidden="true" />Hủy ca</button>
                    </> : null}
                    {selected.status === 'IN_PROGRESS' ? <button className="button primary session-action-button" disabled={busy} onClick={() => void updateStatus('COMPLETED')}><LuCheck aria-hidden="true" /><span>Kết thúc ca</span></button> : null}
                  </div></div>
                  {canOperateExams(user.role) ? <div className="exam-import-panel">
                    <div className="exam-import-copy"><strong>Đề thi đã nạp</strong>{selected.examRevisionNo ? <span>Revision {selected.examRevisionNo} · {selected.examChecksum?.slice(0, 12)}… · {selected.examImportedAt ? dateLabel(selected.examImportedAt) : ''}</span> : <span>{selected.formSourceId ? 'Chưa tải đề từ kho.' : 'Nhập ID nguồn đề rồi lưu để bắt đầu nạp.'}</span>}</div>
                    <div className="exam-import-actions">
                      {selected.examRevisionNo ? <Link className="button secondary" href={`/sessions/${selected.id}/exam`}><LuEye aria-hidden="true" />Xem đề đã nạp</Link> : null}
                      {selected.status === 'DRAFT' || selected.status === 'SCHEDULED' ? <button className="button secondary" type="button" disabled={busy || !selected.formSourceId} onClick={() => void importExamPackage()}><LuDownload aria-hidden="true" />{selected.examRevisionNo ? 'Tải bản duyệt mới' : 'Tải đề từ kho'}</button> : <span className="exam-import-locked">Ca đã bắt đầu</span>}
                    </div>
                  </div> : null}
                  {canOperateExams(user.role) && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') ? <form key={selected.id} className="form-grid edit-form" onSubmit={(event) => void updateSession(event)}>
                    <div className="edit-form-heading"><span><LuCalendarCheck2 aria-hidden="true" /></span><div><strong>Thông tin cấu hình</strong><small>Cập nhật thông tin và thời gian của ca thi.</small></div></div>
                    <div className="edit-form-fields">
                      <label>Mã ca<input name="code" required defaultValue={selected.code} /></label><label>Tên kỳ thi<input name="name" required defaultValue={selected.name} /></label>
                      <label>Môn thi<input name="subject" required defaultValue={selected.subject} /></label><label>Mã đề<input name="examCode" required defaultValue={selected.examCode ?? ''} placeholder="VD: SPEAKING-A" /></label><label>Mã nguồn đề<input name="formSourceId" defaultValue={selected.formSourceId ?? ''} placeholder="VD: PEN401-F04 hoặc UUID cũ" maxLength={36} /></label>
                      <label>Bắt đầu<input name="startsAt" type="datetime-local" required defaultValue={localDateTime(new Date(selected.startsAt))} /></label><label>Kết thúc<input name="endsAt" type="datetime-local" required defaultValue={localDateTime(new Date(selected.endsAt))} /></label>

                      <label>Gia h&#7841;n t&#7843;i audio (gi&#226;y)<input name="lateUploadGraceSeconds" type="number" min={0} max={3600} step={30} defaultValue={selected.lateUploadGraceSeconds ?? 0} /><small>M&#225;y ch&#7911; gi&#7899;i h&#7841;n t&#7889;i &#273;a b&#7857;ng 10% th&#7901;i l&#432;&#7907;ng ca thi.</small></label>
                    </div>
                    <div className="form-end"><button className="button secondary" disabled={busy}>Lưu thay đổi</button></div>
                  </form> : null}

                  </div> : null}
                  {detailTab === 'students' || detailTab === 'proctors' ? <div className="detail-participants detail-participants-single">
                  {detailTab === 'students' ? <section className="participant-section candidate-section">
                   <div className="roster-head participant-head"><div className="participant-heading"><span className="participant-icon"><LuUsers aria-hidden="true" /></span><div><h3>Điểm danh thí sinh</h3><span>{user.role === 'PROCTOR' ? 'Chạm một lần để ghi nhận trạng thái' : 'Danh sách dự thi của ca'}</span></div></div><span className="participant-count">{selected.candidates.length} sinh viên</span></div>
                   <div className="attendance-quick-summary" aria-label="Tổng quan điểm danh">
                     <div className="attendance-summary-item pending"><strong>{attendanceSummary.pending}</strong><span>Chờ điểm danh</span></div>
                     <div className="attendance-summary-item present"><strong>{attendanceSummary.present}</strong><span>Có mặt</span></div>
                     <div className="attendance-summary-item absent"><strong>{attendanceSummary.absent}</strong><span>Vắng</span></div>
                   </div>
                  <div className="candidate-management-card">
                  {canEditRoster ? (
                    <form key={`roster-add-${selected.id}`} className="form-grid roster-form" onSubmit={(event) => void addCandidate(event)}>
                      <div className="roster-student-field"><StudentCombobox students={availableStudents} value={candidateStudentId} onChange={setCandidateStudentId} /></div>
                      <div className="form-end"><button className="button secondary" disabled={busy}><LuPlus aria-hidden="true" />Thêm thí sinh</button></div>
                    </form>
                  ) : null}
                   {selected.candidates.length ? <><label className="attendance-search"><LuSearch aria-hidden="true" /><span className="sr-only">Tìm thí sinh</span><input type="search" value={candidateSearch} onChange={(event) => { setCandidateSearch(event.target.value); setCandidatePage(1); }} placeholder="Tìm theo tên hoặc MSSV" /></label>{visibleCandidates.length ? <div className="candidate-table-wrap"><table className="candidate-table"><thead><tr><th>STT</th><th>Sinh viên</th><th>Điểm danh</th>{canEditRoster ? <th className="candidate-table-actions-heading">Thao tác</th> : null}</tr></thead><tbody>{visibleCandidates.map((candidate, index) => {
                    const linkedStudent = candidate.studentId ? studentById.get(candidate.studentId) : undefined;
                    return <tr key={candidate.id}>
                      <td className="candidate-table-index">{String((currentCandidatePage - 1) * candidatePageSize + index + 1).padStart(2, '0')}</td>
                      <td><div className="candidate-table-student"><span className="candidate-table-avatar">{candidate.fullName.trim().slice(0, 1).toUpperCase()}</span><span className="candidate-table-identity"><strong>{candidate.fullName}</strong><small>{candidate.studentId ? linkedStudent?.username ?? candidate.candidateRef : candidate.candidateRef}</small></span></div></td>
                      <td className="candidate-attendance">
                        <span className={`attendance-status ${(candidate.attendanceStatus ?? 'PENDING').toLowerCase()}`}>
                          {candidate.attendanceStatus === 'PRESENT' ? 'Có mặt' : candidate.attendanceStatus === 'ABSENT' ? 'Vắng mặt' : 'Chưa điểm danh'}
                        </span>
                        <small>{candidate.attendanceUpdatedAt ? `Cập nhật ${dateLabel(candidate.attendanceUpdatedAt)}` : 'Chưa có thời điểm cập nhật'}</small>
                        {canEditAttendance ? <div className="attendance-actions">
                          <button type="button" disabled={busy || candidate.attendanceStatus === 'PRESENT'} onClick={() => void updateAttendance(candidate.id, 'PRESENT')}>Có mặt</button>
                          <button type="button" disabled={busy || candidate.attendanceStatus === 'ABSENT'} onClick={() => void updateAttendance(candidate.id, 'ABSENT')}>Vắng</button>
                        </div> : null}
                      </td>
                      {canEditRoster ? <td className="candidate-table-actions"><button className="candidate-remove" type="button" disabled={busy} aria-label={`Xóa ${candidate.fullName} khỏi ca thi`} title="Xóa khỏi ca thi" onClick={() => void removeCandidate(candidate.id)}><LuTrash2 aria-hidden="true" /></button></td> : null}
                    </tr>;
                   })}</tbody></table></div> : <div className="participant-empty candidate-filter-empty"><span>Không tìm thấy thí sinh phù hợp</span><small>Thử tìm bằng tên hoặc mã sinh viên khác.</small></div>}<div className="session-table-pagination candidate-table-pagination">
                    <span className="session-pagination-summary">Hiển thị <strong>{firstVisibleCandidate}–{lastVisibleCandidate}</strong> trong <strong>{detailCandidateCount}</strong> sinh viên</span>
                    <div className="session-pagination-controls"><button type="button" disabled={currentCandidatePage <= 1} aria-label="Trang trước" onClick={() => setCandidatePage(currentCandidatePage - 1)}>Trước</button><span>Trang <strong>{currentCandidatePage}</strong> / {candidatePageCount}</span><button type="button" disabled={currentCandidatePage >= candidatePageCount} aria-label="Trang sau" onClick={() => setCandidatePage(currentCandidatePage + 1)}>Sau</button></div>
                    <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số sinh viên mỗi trang" value={String(candidatePageSize)} onChange={(value) => { setCandidatePageSize(Number(value)); setCandidatePage(1); }} options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))} placeholder="10" /></label>
                  </div></> : <div className="participant-empty"><LuUsers aria-hidden="true" /><span>Chưa có thí sinh trong ca này</span><small>Chọn sinh viên ở phía trên để bắt đầu thêm vào danh sách.</small></div>}
                  </div>
                  </section> : null}
                  {detailTab === 'proctors' ? <section className="participant-section proctor-section">
                    <div className="roster-head participant-head"><div className="participant-heading"><span className="participant-icon proctor"><LuUserCheck aria-hidden="true" /></span><div><h3>Giám thị</h3><span>Nhân sự được phân công vào ca</span></div></div><span className="participant-count">{selected.proctors.length} giám thị</span></div>
                    {canOperateExams(user.role) && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') && availableProctors.length ? <form className="inline-form assign-form" onSubmit={(event) => void assignProctor(event)}><DropdownSelect className="assign-form-dropdown" name="userId" required value={assignedProctorId} onChange={setAssignedProctorId} options={availableProctors.map((proctor) => ({ value: proctor.id, label: proctor.fullName, secondaryLabel: proctor.email, searchText: `${proctor.fullName} ${proctor.email}` }))} placeholder="Chọn giám thị" ariaLabel="Chọn giám thị" searchable searchPlaceholder="Tìm giám thị..." /><button className="button secondary" disabled={busy}><LuPlus aria-hidden="true" />Phân công</button></form> : null}
                    {selected.proctors.length ? <div className="proctor-list">{selected.proctors.map((proctor) => <div className="proctor-chip" key={proctor.id}><span className="avatar small">{proctor.fullName.slice(0, 1)}</span><span><strong>{proctor.fullName}</strong><small>{proctor.email}</small></span>{canOperateExams(user.role) && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') ? <button className="remove-assignment" type="button" aria-label={`Bỏ phân công ${proctor.fullName}`} onClick={() => void removeProctor(proctor.id)}><LuX aria-hidden="true" /></button> : null}</div>)}</div> : <div className="participant-empty"><LuUserCheck aria-hidden="true" /><span>Chưa phân công giám thị</span><small>Giám thị được phân công sẽ hiển thị tại đây.</small></div>}
                  </section> : null}
                  </div> : null}
                  {detailTab === 'progress' ? <section id="detail-panel-progress" className="progress-monitor" role="tabpanel" aria-labelledby="detail-tab-progress">
                    <div className="progress-monitor-head">
                      <div><h3>Tiến độ sinh viên</h3><p>{selected.status === 'IN_PROGRESS' ? 'Trạng thái bài thi được cập nhật trực tiếp khi có thay đổi.' : 'Trạng thái sinh viên được lưu từ lần cập nhật gần nhất của ca thi.'}</p></div>
                      <div className="progress-monitor-tools"><span className={`progress-connection ${progressConnection}`}><i aria-hidden="true" />{selected.status === 'IN_PROGRESS' ? progressConnection === 'live' ? `Trực tiếp · ${candidateProgress?.sessionId === selected.id ? dateLabel(candidateProgress.refreshedAt) : 'đang tải...'}` : progressConnection === 'reconnecting' ? 'Đang kết nối lại...' : progressConnection === 'disconnected' ? 'Mất kết nối' : 'Đang kết nối...' : candidateProgress?.sessionId === selected.id ? `Dữ liệu · ${dateLabel(candidateProgress.refreshedAt)}` : 'Đang tải dữ liệu...'}</span><button className="button secondary" type="button" onClick={() => setProgressRefreshKey((value) => value + 1)}><LuRefreshCw aria-hidden="true" />{selected.status === 'IN_PROGRESS' ? 'Kết nối lại' : 'Làm mới'}</button></div>
                    </div>
                    {hasProgressSnapshot && !progressError ? <div className="progress-summary" aria-label="Tổng quan tiến độ">
                      <div className="progress-summary-item"><span className="progress-summary-dot not-started" /><span>Chưa vào thi</span><strong>{progressCounts.NOT_STARTED}</strong></div>
                      <div className="progress-summary-item"><span className="progress-summary-dot in-progress" /><span>Đang làm bài</span><strong>{progressCounts.IN_PROGRESS}</strong></div>
                      <div className="progress-summary-item"><span className="progress-summary-dot disconnected" /><span>Mất kết nối</span><strong>{progressCounts.DISCONNECTED}</strong></div>
                      <div className="progress-summary-item"><span className="progress-summary-dot submitted" /><span>Đã nộp</span><strong>{progressCounts.SUBMITTED}</strong></div>
                      <div className="progress-summary-item"><span className="progress-summary-dot locked" /><span>Đã khóa</span><strong>{progressCounts.LOCKED}</strong></div>
                    </div> : null}
                    {progressErrorLabel ? <div className="progress-error" role="alert">{progressErrorLabel}</div> : null}
                     {currentProgressCandidates.length ? <><div className="progress-table-card"><div className="progress-table-wrap"><table className="progress-table"><colgroup><col className="progress-col-index" /><col className="progress-col-name" /><col className="progress-col-student-id" /><col className="progress-col-status" /><col className="progress-col-started" /><col className="progress-col-action" /></colgroup><thead><tr><th>STT</th><th>Họ và tên</th><th>MSSV</th><th>Trạng thái bài thi</th><th>Bắt đầu</th><th>Thao tác</th></tr></thead><tbody>{visibleProgressCandidates.map((candidate, index) => {
                      const violationCount = candidate.violationCount ?? 0;
                      const canModerate = ['ADMIN', 'COUNCIL', 'PROCTOR'].includes(user.role);
                      const canReenter = canModerate && selected.status === 'IN_PROGRESS' && Boolean(candidate.studentId) && candidate.examStatus === 'DISCONNECTED' && candidate.connectionStatus === 'OFFLINE';
                      const canUnlock = canModerate && Boolean(candidate.lock);
                      const canLock = canModerate && !candidate.lock && selected.status === 'IN_PROGRESS' && Boolean(candidate.studentId) && (candidate.examStatus === 'IN_PROGRESS' || candidate.examStatus === 'DISCONNECTED');
                      const lockTooltip = candidate.lock ? `Lý do: ${candidate.lock.reason}${candidate.lock.lockedByName || candidate.lock.lockedBy ? ` · Khóa bởi: ${candidate.lock.lockedByName ?? candidate.lock.lockedBy}` : ''}${candidate.lock.lockedAt ? ` · ${dateLabel(candidate.lock.lockedAt)}` : ''}` : undefined;
                      return <tr key={candidate.id}>
                      <td className="progress-index">{String((currentProgressPage - 1) * progressPageSize + index + 1).padStart(2, '0')}</td>
                      <td><div className="progress-student"><strong>{candidate.fullName}</strong></div></td>
                      <td className="progress-student-id">{candidate.studentId ? studentById.get(candidate.studentId)?.username ?? candidate.candidateRef : candidate.candidateRef}</td>
                      <td><div className="progress-status-stack"><span className={`progress-status ${candidate.examStatus.toLowerCase()}`}>{candidate.examStatus === 'SUBMITTED' ? 'Đã nộp' : candidate.examStatus === 'LOCKED' ? 'Đã khóa' : candidate.examStatus === 'DISCONNECTED' ? 'Mất kết nối' : candidate.examStatus === 'IN_PROGRESS' ? 'Đang làm bài' : 'Chưa vào thi'}</span>{candidate.examStatus === 'IN_PROGRESS' && candidate.connectionStatus !== 'NOT_APPLICABLE' ? <small className={`progress-connection-status ${candidate.connectionStatus.toLowerCase()}`}>{candidate.connectionStatus === 'ONLINE' ? 'Trực tuyến' : candidate.connectionStatus === 'OFFLINE' ? 'Mất kết nối' : 'Đang xác định'}</small> : null}{candidate.lock ? <span className="progress-lock-badge" title={lockTooltip}><LuLock aria-hidden="true" />Đã khóa</span> : null}<small className={`progress-violation-count ${violationCount > 0 ? 'has-violations' : ''}`}>Vi phạm: {violationCount}</small></div></td>
                       <td>{candidate.startedAt ? dateLabel(candidate.startedAt) : <span className="table-muted">—</span>}</td>
                       <td className="progress-reentry-cell">
                         {candidate.reentryApprovedAt ? <small className="progress-reentry-approved" title={candidate.reentryReason ?? undefined}>Đã duyệt {dateLabel(candidate.reentryApprovedAt)}</small> : null}
                         {canReenter ? <button className="button secondary progress-reentry-button" type="button" disabled={busy} onClick={() => openReentryDialog(candidate)}><LuRotateCcw aria-hidden="true" />Cho vào lại</button> : null}
                         {canUnlock ? <button className="button secondary progress-reentry-button progress-unlock-button" type="button" disabled={busy || lockSubmitting} onClick={() => openLockDialog(candidate, 'unlock')}><LuLockOpen aria-hidden="true" />Mở khóa</button> : canLock ? <button className="button secondary progress-reentry-button progress-lock-button" type="button" disabled={busy || lockSubmitting} onClick={() => openLockDialog(candidate, 'lock')}><LuLock aria-hidden="true" />Khóa máy</button> : null}
                         {!candidate.reentryApprovedAt && !canReenter && !canUnlock && !canLock ? <span className="table-muted">—</span> : null}
                       </td>
                    </tr>;
                    })}</tbody></table></div><div className="session-table-pagination progress-pagination">
                      <span className="session-pagination-summary">Hiển thị <strong>{firstVisibleProgress}–{lastVisibleProgress}</strong> trong <strong>{currentProgressCandidates.length}</strong> sinh viên</span>
                      <div className="session-pagination-controls"><button type="button" disabled={currentProgressPage <= 1} aria-label="Trang trước" onClick={() => setProgressPage(currentProgressPage - 1)}>Trước</button><span>Trang <strong>{currentProgressPage}</strong> / {progressPageCount}</span><button type="button" disabled={currentProgressPage >= progressPageCount} aria-label="Trang sau" onClick={() => setProgressPage(currentProgressPage + 1)}>Sau</button></div>
                      <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số sinh viên mỗi trang" value={String(progressPageSize)} onChange={(value) => { setProgressPageSize(Number(value)); setProgressPage(1); }} options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))} placeholder="10" /></label>
                    </div></div></> : progressErrorLabel ? null : <div className="progress-empty"><LuUsers aria-hidden="true" /><strong>{hasProgressSnapshot ? 'Ca thi chưa có sinh viên' : 'Đang tải trạng thái sinh viên'}</strong><span>{hasProgressSnapshot ? 'Thêm sinh viên vào ca để theo dõi tiến độ tại đây.' : 'Dữ liệu sẽ xuất hiện ngay khi tải xong.'}</span></div>}
                  </section> : null}
                  {detailTab === 'logs' ? <div id="detail-panel-logs" className="detail-tab-panel" role="tabpanel" aria-labelledby="detail-tab-logs"><SessionLiveLog key={selected.id} sessionId={selected.id} sessionStatus={selected.status} /></div> : null}
                  </div>
                </section> : null}
            </>
          ) : null}

          {activeTab === 'create-session' && canOperateExams(user.role) ? (
            <>
              <section className="page-heading"><div><p className="eyebrow">QUẢN TRỊ KỲ THI</p><h1>Tạo ca thi</h1><p className="muted">{tabMeta['create-session'].description}</p></div></section>
              <div className="create-session-layout">
                <section className="panel create-panel session-create-panel">
                  <ol className="session-stepper" aria-label="Tiến độ tạo ca thi">
                    {[
                      { title: 'Thông tin', detail: 'Kỳ thi và môn thi' },
                      { title: 'Đề thi', detail: 'Mã đề và nguồn đề' },
                      { title: 'Thời gian', detail: 'Lịch tổ chức' },
                    ].map((step, index) => <li key={step.title} className={index === createStep ? 'current' : index < createStep ? 'completed' : ''} aria-current={index === createStep ? 'step' : undefined}>
                      <button type="button" disabled={index > createStep} onClick={() => goToCreateStep(index)} aria-label={`Bước ${index + 1}: ${step.title}`}>
                        <span className="session-step-marker">{index < createStep ? <LuCheck aria-hidden="true" /> : `0${index + 1}`}</span>
                        <span className="session-step-copy"><strong>{step.title}</strong><small>{step.detail}</small></span>
                      </button>
                      {index < 2 && <span className="session-step-connector" aria-hidden="true"><span style={{ transform: `scaleX(${index < createStep ? 1 : 0})` }} /></span>}
                    </li>)}
                  </ol>
                  <form className="session-create-form" noValidate onSubmit={(event) => void createSession(event)}>
                    <section className="session-create-group" data-create-step="0" data-direction={createStepDirection} hidden={createStep !== 0}>
                      <h3>Nhận diện kỳ thi</h3>
                      <div className="session-create-fields session-create-fields-three">
                        <label>Mã ca<input name="code" required minLength={2} placeholder="VD: speaking-01" /></label>
                        <label>Tên kỳ thi<input name="name" required minLength={2} placeholder="Kỳ thi học kỳ 1" /></label>
                        <label>Môn thi<input name="subject" required placeholder="Tiếng Anh" /></label>
                      </div>
                      <p className="session-step-hint"><LuCircleCheck aria-hidden="true" /><span><strong>Thông tin nhận diện</strong> sẽ xuất hiện trong danh sách ca thi để hội đồng và giám thị dễ tìm.</span></p>
                    </section>
                    <section className="session-create-group" data-create-step="1" data-direction={createStepDirection} hidden={createStep !== 1}>
                      <h3>Đề thi</h3>
                      <div className="session-create-fields session-create-fields-two">
                        <label>Mã đề<input name="examCode" required placeholder="VD: SPEAKING-A" /></label>
                        <label className="session-source-label">Mã nguồn đề (tùy chọn)<span className="session-source-control"><input name="formSourceId" placeholder="VD: PEN401-F04 hoặc UUID cũ" maxLength={36} onChange={() => setExamSourcePreview(null)} /><button className="button secondary" type="button" disabled={previewingExam} onClick={(event) => void previewExamSource(event.currentTarget.form)}><LuDownload aria-hidden="true" />{previewingExam ? 'Đang tải thử' : 'Tải thử đề'}</button></span></label>
                      </div>
                      {examSourcePreview ? <div className="exam-source-preview" role="status" aria-live="polite"><span className="exam-source-preview-icon"><LuCheck aria-hidden="true" /></span><div className="exam-source-preview-copy"><strong>{examSourcePreview.title}</strong><span>{examSourcePreview.courseCode} · Form {examSourcePreview.formNo} · Revision {examSourcePreview.revisionNo}</span><small>{examSourcePreview.partCount} phần · {examSourcePreview.sectionCount} mục · {examSourcePreview.itemCount} câu · {examSourcePreview.totalMinutes} phút · {examSourcePreview.totalPoints} điểm</small></div><span className="exam-source-preview-valid">Đề hợp lệ</span></div> : null}
                      <p className="session-step-hint"><LuCircleCheck aria-hidden="true" /><span><strong>Nạp đề từ kho là tùy chọn.</strong> Bạn có thể nhập mã đề trước rồi bổ sung nguồn đề sau.</span></p>
                    </section>
                    <section className="session-create-group" data-create-step="2" data-direction={createStepDirection} hidden={createStep !== 2}>
                      <h3>Thời gian tổ chức <span className="session-field-hint">Kết thúc sau thời điểm bắt đầu</span></h3>
                      <div className="session-create-fields session-create-fields-two session-create-dates">
                        <label>Bắt đầu<input name="startsAt" type="datetime-local" required defaultValue={localDateTime(new Date(Date.now() + 86400000))} /></label>
                        <label>Kết thúc<input name="endsAt" type="datetime-local" required defaultValue={localDateTime(new Date(Date.now() + 90000000))} /></label>

                        <label>Gia h&#7841;n t&#7843;i audio (gi&#226;y)<input name="lateUploadGraceSeconds" type="number" min={0} max={3600} step={30} defaultValue={0} /><small>M&#225;y ch&#7911; gi&#7899;i h&#7841;n t&#7889;i &#273;a b&#7857;ng 10% th&#7901;i l&#432;&#7907;ng ca thi.</small></label>
                      </div>
                      <p className="session-step-hint"><LuCircleCheck aria-hidden="true" /><span><strong>Sau khi tạo, ca ở trạng thái Nháp.</strong> Bạn vẫn có thể thêm thí sinh và phân công giám thị trước khi lên lịch.</span></p>
                    </section>
                    <footer className="session-create-footer">
                      <div className="session-create-footer-start">{createStep > 0 ? <button className="button secondary" type="button" onClick={() => goToCreateStep(createStep - 1)}><LuArrowLeft aria-hidden="true" />Quay lại</button> : <span className="session-step-count">Bước {createStep + 1} / 3</span>}</div>
                      {createStep < 2
                        ? <button className="button primary" type="button" onClick={(event) => { const form = event.currentTarget.form; if (form && validateCreateStep(form, createStep)) goToCreateStep(createStep + 1); }}>Tiếp tục<LuArrowRight aria-hidden="true" /></button>
                        : <button className="button primary" type="submit" disabled={busy || previewingExam}>{busy ? 'Đang tạo ca…' : <><LuPlus aria-hidden="true" />Tạo ca thi</>}</button>}
                    </footer>
                  </form>
                </section>
                <aside className="session-create-aside">
                  <div className="session-aside-top"><span className="session-aside-mark"><LuCalendarCheck2 aria-hidden="true" /></span><span>QUY TRÌNH TẠO CA</span></div>
                  <h2>Sẵn sàng cho kỳ thi mới?</h2>
                  <p className="session-aside-intro">Ca thi được tạo ở trạng thái nháp để bạn hoàn thiện các bước chuẩn bị trước khi lên lịch.</p>
                  <div className="session-aside-progress" aria-live="polite">
                    <div className="session-aside-progress-label"><span>BƯỚC {createStep + 1} / 3</span><span>{Math.round(((createStep + 1) / 3) * 100)}%</span></div>
                    <strong>{['Thông tin kỳ thi', 'Chọn đề thi', 'Thiết lập lịch'][createStep]}</strong>
                    <p>{[
                      'Kiểm tra mã ca, tên kỳ thi và môn để đội ngũ nhận đúng ca.',
                      'Tải thử để kiểm tra đề đã duyệt. Bạn có thể ghim đề sau khi tạo ca.',
                      'Kiểm tra giờ bắt đầu và kết thúc. Ca vẫn ở trạng thái Nháp sau khi tạo.',
                    ][createStep]}</p>
                    <div className="session-aside-progress-track"><span style={{ width: `${((createStep + 1) / 3) * 100}%` }} /></div>
                  </div>
                  <ol className="session-next-steps">
                    <li><span>01</span><div><strong>Nạp đề đã duyệt</strong><small>Dùng ID nguồn đề để lấy đúng phiên bản từ kho.</small></div></li>
                    <li><span>02</span><div><strong>Thêm sinh viên</strong><small>Chọn tài khoản dự thi trong trang chi tiết ca.</small></div></li>
                    <li><span>03</span><div><strong>Phân công giám thị</strong><small>Hoàn tất nhân sự rồi đưa ca lên lịch.</small></div></li>
                  </ol>
                  <div className="session-aside-note"><strong>Lưu ý</strong><span>Kiểm tra mã ca và thời gian trước khi tạo. Bạn có thể cập nhật lại khi ca còn ở trạng thái nháp.</span></div>
                </aside>
              </div>
            </>
          ) : null}

          {activeTab === 'students' && user.role === 'ADMIN' ? (
            <StudentDirectory students={students} busy={busy} onSave={saveStudent} onSetActive={setStudentActive} />
          ) : null}

          {activeTab === 'submissions' && canOperateExams(user.role) ? (
            <SubmissionLibrary sessions={sessions.map(({ id, code, name }) => ({ id, code, name }))} />
          ) : null}

          {activeTab === 'activity' && canOperateExams(user.role) ? (
            <>
              <section className="page-heading activity-page-heading">
                <div><p className="eyebrow">GIÁM SÁT CA THI</p><h1>Nhật ký sinh viên</h1><p className="muted">Thao tác của sinh viên trong ca thi, sắp xếp mới nhất trước.</p></div>
                <div className="activity-heading-tools">
                  <span className={`activity-live-badge ${activityStream}`} role="status"><i aria-hidden="true" />{activityStream === 'live' ? 'Trực tiếp' : activityStream === 'connecting' ? 'Đang kết nối…' : 'Đang kết nối lại…'}</span>
                  <div className="activity-total"><strong>{activityTotal ?? activityLogs.length}</strong><span>{activityTotal != null ? 'sự kiện' : 'sự kiện đã tải'}</span></div>
                </div>
              </section>
              {activityStream === 'reconnecting' ? <div className="activity-stream-note" role="status">Mất kết nối trực tiếp — đang thử lại…</div> : null}
              {activityError ? <div className="activity-error" role="alert">{activityError}</div> : null}
              <section className="panel activity-log-panel" aria-label="Nhật ký hoạt động thi">
                <section className="activity-toolbar activity-log-toolbar" aria-label="Lọc nhật ký thi">
                  <label className="activity-search"><LuSearch aria-hidden="true" /><input value={activitySearch} onChange={(event) => setActivitySearch(event.target.value)} placeholder="Tìm sinh viên, MSSV hoặc mã ca" aria-label="Tìm nhật ký" /></label>
                  <DropdownSelect ariaLabel="Lọc theo hoạt động" value={activityAction} onChange={(value) => setActivityAction(value)} options={[{ value: '', label: 'Tất cả hoạt động' }, ...Object.entries(activityActionLabels).map(([value, label]) => ({ value, label }))]} placeholder="Tất cả hoạt động" />
                  <DropdownSelect ariaLabel="Lọc theo ca thi" value={activitySessionId} onChange={(value) => setActivitySessionId(value)} options={[{ value: '', label: 'Tất cả ca thi' }, ...sessions.map((item) => ({ value: item.id, label: `${item.code} · ${item.name}`, searchText: `${item.code} ${item.name}` }))]} placeholder="Tất cả ca thi" searchable searchPlaceholder="Tìm mã ca..." />
                  <button className="button secondary activity-refresh" type="button" disabled={activityLoading} onClick={() => void loadActivity()}><LuRefreshCw aria-hidden="true" />Làm mới</button>
                  {activitySecurityCount > 0 ? <span className="activity-security-chip"><LuShieldAlert aria-hidden="true" />{activitySecurityCount} cảnh báo vi phạm</span> : null}
                </section>
                {activityLoading && !activityLogs.length ? <div className="activity-empty">Đang tải nhật ký thi…</div> : activityLogs.length ? <>
                  <div className="session-table-scroll"><table className="session-table activity-table"><thead><tr><th>Thời điểm</th><th>Sinh viên</th><th>MSSV</th><th>Ca thi</th><th>Hoạt động</th><th>Vị trí</th><th>Nguồn</th></tr></thead><tbody>
                    {activityLogs.map((log) => <tr key={log.id} className={activityNewIds.has(log.id) ? 'activity-row-new' : undefined}>
                      <td className="activity-time">{dateLabel(log.occurredAt ?? log.createdAt)}</td>
                      <td className="session-table-name">{log.studentName || 'Tài khoản đã xóa'}</td>
                      <td>{log.studentId || '—'}</td>
                      <td>{log.sessionCode || '—'}</td>
                      <td><span className={`activity-action ${securityWarningActions.has(log.action) ? 'security-warning' : log.action.startsWith('RECORDING') ? 'recording' : log.action.includes('EXAM') ? 'exam' : ''}`}>{activityActionLabels[log.action] ?? log.action}</span>{log.detail ? <small className="activity-detail" title={log.detail}>{activityDetailLabel(log.detail)}</small> : null}{log.action === 'CLOCK_CHANGE_DETECTED' ? <small className="activity-guidance">Giữ nguyên máy, không tự chỉnh giờ; đối chiếu thời điểm ghi âm với nhật ký máy chủ.</small> : null}</td>
                      <td className="activity-position">{log.partIndex ? `Phần ${log.partIndex}` : ''}{log.sectionIndex ? ` · Mục ${log.sectionIndex}` : ''}{log.questionIndex ? ` · Câu ${log.questionIndex}` : ''}{!log.partIndex && !log.sectionIndex && !log.questionIndex ? '—' : ''}</td>
                      <td><span className={`activity-source ${log.source.toLowerCase()}`}>{log.source === 'CLIENT' ? 'Máy thi' : 'Máy chủ'}</span></td>
                    </tr>)}
                  </tbody></table></div>
                  <div className="session-table-pagination">
                    <span className="session-pagination-summary">Đã tải <strong>{activityLogs.length}</strong>{activityTotal != null ? <> trong tổng <strong>{activityTotal}</strong></> : null} sự kiện</span>
                    <div className="session-pagination-controls">
                      {!activityNextCursor && !activityLoading ? <span>Đã hiển thị toàn bộ sự kiện phù hợp.</span> : null}
                      <button type="button" className="activity-load-more" disabled={!activityNextCursor || activityLoading || activityLoadingMore} onClick={() => void loadMoreActivity()}>{activityLoadingMore ? 'Đang tải…' : 'Tải thêm sự kiện cũ hơn'}</button>
                    </div>
                  </div>
                </> : <div className="activity-empty"><LuListChecks aria-hidden="true" /><strong>{activityLoading ? 'Đang tải nhật ký thi…' : 'Chưa có hoạt động thi'}</strong><span>{activityError || 'Sự kiện từ bài thi của sinh viên sẽ xuất hiện tại đây.'}</span></div>}
              </section>
            </>
          ) : null}

          {activeTab === 'system-logs' && user.role === 'ADMIN' ? (
            <>
              <section className="page-heading activity-page-heading">
                <div><p className="eyebrow">QUẢN TRỊ HỆ THỐNG</p><h1>Nhật ký hệ thống</h1><p className="muted">Thao tác quản trị và sự kiện hệ thống, tách biệt với nhật ký sinh viên.</p></div>
                <div className="activity-total"><strong>{systemLogTotal}</strong><span>sự kiện</span></div>
              </section>
              {systemLogError ? <div className="activity-error" role="alert">{systemLogError}</div> : null}
              <section className="panel activity-log-panel" aria-label="Nhật ký hệ thống">
                <section className="activity-toolbar activity-log-toolbar" aria-label="Lọc nhật ký hệ thống">
                  <label className="activity-search"><LuSearch aria-hidden="true" /><input value={systemLogSearch} onChange={(event) => { setSystemLogSearch(event.target.value); setSystemLogPage(1); }} placeholder="Tìm quản trị viên, hành động, đối tượng hoặc lý do" aria-label="Tìm nhật ký hệ thống" /></label>
                  <button className="button secondary activity-refresh" type="button" disabled={systemLogLoading} onClick={() => void loadSystemLogs()}><LuRefreshCw aria-hidden="true" />Làm mới</button>
                </section>
                {systemLogLoading && !systemLogs.length ? <div className="activity-empty">Đang tải nhật ký hệ thống…</div> : systemLogs.length ? <>
                  <div className="session-table-scroll"><table className="session-table activity-table"><thead><tr><th>Thời điểm</th><th>Quản trị viên</th><th>Hành động</th><th>Đối tượng</th><th>Lý do</th><th>Kết quả</th></tr></thead><tbody>
                    {systemLogs.map((log) => <tr key={log.id}>
                      <td className="activity-time">{dateLabel(log.createdAt)}</td>
                      <td className="session-table-name">{log.actorEmail}</td>
                      <td><span className="activity-action exam">{systemLogActionLabels[log.action] ?? log.action}</span></td>
                      <td><span>{log.bucket}</span><small className="activity-detail" title={log.objectKey}>{log.objectKey}</small></td>
                      <td>{log.reason}</td>
                      <td><span className={`activity-action ${log.result === 'DELETED' ? 'exam' : log.result === 'PENDING' ? '' : 'security-warning'}`}>{systemLogResultLabels[log.result] ?? log.result}</span></td>
                    </tr>)}
                  </tbody></table></div>
                  <div className="session-table-pagination">
                    <span className="session-pagination-summary">Hiển thị <strong>{(systemLogPage - 1) * systemLogPageSize + 1}–{Math.min(systemLogPage * systemLogPageSize, systemLogTotal)}</strong> trong <strong>{systemLogTotal}</strong> sự kiện</span>
                    <div className="session-pagination-controls"><button type="button" disabled={systemLogPage <= 1 || systemLogLoading} onClick={() => setSystemLogPage((page) => page - 1)}>Trước</button><span>Trang <strong>{systemLogPage}</strong> / {Math.max(1, Math.ceil(systemLogTotal / systemLogPageSize))}</span><button type="button" disabled={systemLogPage >= Math.ceil(systemLogTotal / systemLogPageSize) || systemLogLoading} onClick={() => setSystemLogPage((page) => page + 1)}>Sau</button></div>
                    <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" portal ariaLabel="Số nhật ký mỗi trang" value={String(systemLogPageSize)} onChange={(value) => { setSystemLogPageSize(Number(value)); setSystemLogPage(1); }} options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))} placeholder="20" /></label>
                  </div>
                </> : <div className="activity-empty"><LuListChecks aria-hidden="true" /><strong>{systemLogLoading ? 'Đang tải nhật ký hệ thống…' : 'Chưa có sự kiện hệ thống'}</strong><span>{systemLogError || 'Thao tác quản trị sẽ được ghi lại tại đây.'}</span></div>}
              </section>
            </>
          ) : null}

          {activeTab === 'recording-ops' && canOperateExams(user.role) ? <RecordingOperations /> : null}

          {activeTab === 'system-admin' && user.role === 'ADMIN' ? <SystemAdminConsole /> : null}

          {activeTab === 'proctors' && user.role === 'ADMIN' ? (
            <>
              <section className="page-heading submission-page-heading"><div><p className="eyebrow">QUẢN TRỊ HỆ THỐNG</p><h1>Tài khoản nhân sự</h1><p className="muted">Quản lý tài khoản và phân quyền.</p></div><div className="heading-count"><strong>{staffAccounts.length}</strong><span>tài khoản</span></div></section>
              <section className="panel create-panel staff-create-panel">
                <div className="panel-title"><div className="section-icon blue"><LuUserRoundPlus aria-hidden="true" /></div><div><h2>Cấp tài khoản nhân sự</h2></div></div>
                <form className="form-grid staff-create-form" onSubmit={(event) => void createStaffAccount(event)}>
                  <label>Vai trò<DropdownSelect
                    className="staff-role-select"
                    name="role"
                    value={staffRole}
                    onChange={(value) => setStaffRole(value as User['role'])}
                    options={[{ value: 'ADMIN', label: 'Quản trị viên' }, { value: 'COUNCIL', label: 'Hội đồng' }, { value: 'PROCTOR', label: 'Giám thị' }]}
                    placeholder="Chọn vai trò"
                    ariaLabel="Vai trò tài khoản"
                    required
                  /></label>
                  <label>Họ và tên<input name="fullName" required minLength={2} placeholder="Nguyễn Văn A" /></label>
                  <label>Email<input name="email" type="email" required placeholder="ten@donvi.edu.vn" /></label>
                  <label>Mật khẩu tạm<input name="password" type="password" required minLength={12} autoComplete="new-password" placeholder="Ít nhất 12 ký tự" /></label>
                  <div className="form-end staff-form-end"><button className="button primary" disabled={busy}><LuPlus aria-hidden="true" />{busy ? 'Đang tạo…' : 'Tạo tài khoản'}</button></div>
                </form>
              </section>
              <section className="panel directory-panel staff-directory-panel">
                <div className="student-directory-toolbar">
                  <h2>Danh sách tài khoản</h2>
                  <div className="student-directory-tools">
                    <label className="student-search"><LuSearch aria-hidden="true" /><input type="search" aria-label="Tìm tài khoản nhân sự" placeholder="Tìm tên hoặc email" value={staffSearch} onChange={(event) => setStaffSearch(event.target.value)} /></label>
                  </div>
                </div>
                {filteredStaffAccounts.length ? <DataTable wrapperClassName="staff-table-scroll" className="staff-directory-table" ariaLabel="Danh sách tài khoản nhân sự">

                    <thead><tr><th scope="col">Nhân sự</th><th scope="col">Email</th><th scope="col">Vai trò</th><th scope="col">Trạng thái</th><th scope="col">Ngày tạo</th></tr></thead>
                    <tbody>{filteredStaffAccounts.map((account) => (
                      <tr key={account.id}>
                        <td><div className="staff-person"><span className="avatar" aria-hidden="true">{account.fullName.slice(0, 1)}</span><strong>{account.fullName}</strong></div></td>
                        <td className="staff-email">{account.email}</td>
                        <td>{savingStaffRoleId === account.id ? <span className="staff-role-saving">Đang lưu…</span> : <DropdownSelect
                          className="staff-role-cell-select"
                          portal
                          value={account.role}
                          onChange={(value) => void updateStaffRole(account, value as User['role'])}
                          options={[{ value: 'ADMIN', label: 'Quản trị viên' }, { value: 'COUNCIL', label: 'Hội đồng' }, { value: 'PROCTOR', label: 'Giám thị' }]}
                          placeholder="Chọn vai trò"
                          ariaLabel={`Vai trò của ${account.fullName}`}
                        />}</td>
                        <td><span className={`staff-status ${account.isActive ? 'is-active' : 'is-inactive'}`}><i aria-hidden="true" />{account.isActive ? 'Đang hoạt động' : 'Đã khóa'}</span></td>
                        <td className="staff-created">{account.createdAt ? new Date(account.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'}</td>
                      </tr>
                    ))}</tbody></DataTable> : <div className="empty-state directory-empty"><LuUsers aria-hidden="true" /><strong>{staffAccounts.length ? 'Không tìm thấy tài khoản' : 'Chưa có tài khoản nhân sự'}</strong><p>{staffAccounts.length ? 'Thử tìm theo tên hoặc email.' : 'Tạo tài khoản từ biểu mẫu phía trên để bắt đầu.'}</p></div>}
              </section>
            </>
          ) : null}
          </div>
        </div>
        {reentryCandidate ? <div className="reentry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !reentrySubmitting) setReentryCandidate(null); }}>
          <section className="reentry-modal" role="dialog" aria-modal="true" aria-labelledby="reentry-modal-title">
            <header className="reentry-modal-head">
              <div><p className="eyebrow">DUYỆT XỬ LÝ SỰ CỐ</p><h2 id="reentry-modal-title">Cho phép vào lại bài thi</h2></div>
              <button className="icon-button" type="button" aria-label="Đóng hộp thoại" disabled={reentrySubmitting} onClick={() => setReentryCandidate(null)}><LuX aria-hidden="true" /></button>
            </header>
            <div className="reentry-modal-body">
              <div className="reentry-candidate"><span className="avatar" aria-hidden="true">{reentryCandidate.fullName.slice(0, 1).toUpperCase()}</span><div><strong>{reentryCandidate.fullName}</strong><span>{reentryCandidate.candidateRef} · {reentryCandidate.studentId}</span></div></div>
              <p className="reentry-modal-description">Sinh viên sẽ được tiếp tục bài thi hiện tại. Chỉ duyệt khi đã xác minh sự cố như mất mạng, mất điện hoặc lỗi thiết bị.</p>
              <label className="reentry-reason-field">Lý do duyệt<textarea autoFocus rows={3} maxLength={500} value={reentryReason} onChange={(event) => setReentryReason(event.target.value)} placeholder="Nhập lý do để lưu vào nhật ký…" /></label>
            </div>
            <footer className="reentry-modal-actions"><button className="button secondary" type="button" disabled={reentrySubmitting} onClick={() => setReentryCandidate(null)}>Hủy</button><button className="button primary" type="button" disabled={reentrySubmitting || reentryReason.trim().length < 3} onClick={() => void approveReentry()}><LuRotateCcw aria-hidden="true" />{reentrySubmitting ? 'Đang duyệt…' : 'Duyệt cho vào lại'}</button></footer>
          </section>
        </div> : null}
        {lockDialog ? <div className="reentry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !lockSubmitting) setLockDialog(null); }}>
          <section className="reentry-modal" role="dialog" aria-modal="true" aria-labelledby="lock-modal-title">
            <header className="reentry-modal-head">
              <div><p className="eyebrow">GIÁM SÁT BÀI THI</p><h2 id="lock-modal-title">{lockDialog.mode === 'lock' ? 'Khóa máy thi' : 'Mở khóa máy thi'}</h2></div>
              <button className="icon-button" type="button" aria-label="Đóng hộp thoại" disabled={lockSubmitting} onClick={() => setLockDialog(null)}><LuX aria-hidden="true" /></button>
            </header>
            <div className="reentry-modal-body">
              <div className="reentry-candidate"><span className="avatar" aria-hidden="true">{lockDialog.candidate.fullName.slice(0, 1).toUpperCase()}</span><div><strong>{lockDialog.candidate.fullName}</strong><span>{lockDialog.candidate.candidateRef}{lockDialog.candidate.studentId ? ` · ${lockDialog.candidate.studentId}` : ''}</span></div></div>
              <p className="reentry-modal-description">{lockDialog.mode === 'lock' ? 'Máy thi của sinh viên sẽ bị khóa ngay lập tức và không thể tiếp tục làm bài cho đến khi được mở khóa. Chỉ khóa khi phát hiện vi phạm quy chế thi.' : 'Sinh viên sẽ tiếp tục làm bài trên máy thi của mình. Lý do mở khóa là tùy chọn nhưng nên ghi rõ để phục vụ đối chiếu.'}</p>
              {lockDialog.mode === 'unlock' && lockDialog.candidate.lock ? <p className="reentry-modal-description lock-modal-current-reason"><strong>Lý do khóa hiện tại:</strong> {lockDialog.candidate.lock.reason}</p> : null}
              <label className="reentry-reason-field">{lockDialog.mode === 'lock' ? 'Lý do khóa (bắt buộc)' : 'Lý do mở khóa (tùy chọn)'}<textarea autoFocus rows={3} maxLength={500} value={lockReason} onChange={(event) => setLockReason(event.target.value)} placeholder={lockDialog.mode === 'lock' ? 'VD: Sử dụng tài liệu ngoài, trao đổi với người khác…' : 'Nhập lý do để lưu vào nhật ký…'} /></label>
              <small className="lock-modal-counter">{lockReason.trim().length}/500 ký tự</small>
              {lockDialogError ? <div className="lock-modal-error" role="alert">{lockDialogError}</div> : null}
            </div>
            <footer className="reentry-modal-actions"><button className="button secondary" type="button" disabled={lockSubmitting} onClick={() => setLockDialog(null)}>Hủy</button><button className="button primary" type="button" disabled={lockSubmitting || (lockDialog.mode === 'lock' && !lockReason.trim())} onClick={() => void submitCandidateLock()}>{lockDialog.mode === 'lock' ? <LuLock aria-hidden="true" /> : <LuLockOpen aria-hidden="true" />}{lockSubmitting ? 'Đang xử lý…' : lockDialog.mode === 'lock' ? 'Khóa máy' : 'Mở khóa'}</button></footer>
          </section>
        </div> : null}
      </section>
    </main>
  );
}
