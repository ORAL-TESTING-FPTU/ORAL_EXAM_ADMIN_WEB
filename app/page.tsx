'use client';

import { type ReactNode, useMemo, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  LuArrowRight,
  LuArrowLeft,
  LuActivity, LuKeyRound,
  LuBookOpen,
  LuCalendarCheck2,
  LuCalendarClock,
  LuCalendarDays,
  LuCalendarRange,
  LuCheck,
  LuCircleCheck,
  LuCircleX,
  LuClock,
  LuDoorOpen,
  LuEye,
  LuEyeOff,
  LuFileText,
  LuHash,
  LuHistory,
  LuLayers,
  LuList,
  LuListChecks,
  LuLock,
  LuLockOpen,
  LuClipboardList,
  LuLayoutDashboard,
  LuMenu,
  LuPlus,
  LuRefreshCw,
  LuRotateCcw,
  LuScrollText,
  LuSearch,
  LuShieldAlert,
  LuShieldCheck,
  LuSparkles,
  LuTimer,
  LuTriangleAlert,
  LuType,
  LuUserCheck,
  LuUserRoundPlus,
  LuUsers,
  LuX,
  LuTrash2,
} from 'react-icons/lu';
import Image from 'next/image';
import { Table } from '@/components/ui/table';
import { termViews, useTermNavigation } from '@/components/term-navigation';
import WorkspaceSidebar, { type NavigationTab, type WorkspaceSidebarSection, type WorkspaceTab } from '@/components/WorkspaceSidebar';
import MobileNav from '@/components/MobileNav';
import StudentDirectory, { type Student, type StudentChanges } from '@/components/StudentDirectory';
import AccountExcelImport from '@/components/AccountExcelImport';
import StudentCombobox from '@/components/StudentCombobox';
import FormSourceAutocomplete from '@/components/FormSourceAutocomplete';
import DropdownSelect from '@/components/DropdownSelect';
import DataTable from '@/components/DataTable';
import SubmissionLibrary from '@/components/SubmissionLibrary';
import SubmissionDrawer from '@/components/SubmissionDrawer';
import RecordingOperations from '@/components/RecordingOperations';
import SystemAuditLog from '@/components/SystemAuditLog';
import TokenManager from '@/components/TokenManager';
import SystemAdminConsole from '@/components/SystemAdminConsole';
import LockCandidateModal from '@/components/LockCandidateModal';
import OverviewBoard from '@/components/OverviewBoard';
import SessionsEmptyState from '@/components/SessionsEmptyState';
import SessionScheduleBoard from '@/components/SessionScheduleBoard';
import BatchSessionCreate from '@/components/BatchSessionCreate';
import ExamSessionAllocation from '@/components/ExamSessionAllocation';
import { SemesterSessions } from '@/components/SemesterOverview';
import { Button } from '@/components/ui/button';
import ExamResourceCatalog from '@/components/ExamResourceCatalog';
import ExamTermsManager from '@/components/ExamTermsManager';
import SessionPlacementFields from '@/components/SessionPlacementFields';
import { type ExamSlot, type ExamWave, type ExamTerm, currentTerm, termState, waveState, WAVE_STATE_LABELS, windowLabel } from '@/components/exam-calendar';
import { nextExamCode } from '@/components/exam-code';
import { canOperateExams, hasPermission } from '@/utils/permissions';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
type User = { id: string; email: string; fullName: string; role: 'ADMIN' | 'COUNCIL' | 'PROCTOR'; isActive?: boolean; createdAt?: string };
const roleLabel = (role: User['role']) => role === 'ADMIN' ? 'Quản trị viên' : role === 'COUNCIL' ? 'Hội đồng' : 'Giám thị';

type Candidate = {
  id: string; candidateRef: string; fullName: string; studentId: string | null;
  attendanceStatus?: 'PENDING' | 'PRESENT' | 'ABSENT'; attendanceUpdatedAt?: string | null;
};
type CandidateLock = { reason: string; lockedAt: string; lockedBy: string; lockedByName?: string | null };
type CandidateProgress = Candidate & {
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
type CandidateRecordings = {
  submissionId: string | null;
  submissionStatus: string | null;
  answeredCount: number;
  questionCount: number;
  recordings: Array<{ id: string; status: string; late: boolean }>;
};
type MonitorFilter = 'all' | CandidateProgress['examStatus'] | 'late' | 'missing';
type Session = {
  id: string; code: string; name: string; subject: string; startsAt: string; endsAt: string;
  subjectCode?: string | null; subjectId?: string | null; slotId?: string | null; slotNo?: number | null; examComponent?: 'FE' | 'PE' | null; room?: string | null;

  lateUploadGraceSeconds?: number;
  examCode: string | null; previousExamCode: string | null; formSourceId: string | null; examRevisionNo: number | null;
  examChecksum: string | null; examImportedAt: string | null; status: string; proctors: User[]; candidates: Candidate[];
  termId: string | null; waveId: string | null;
  term: { id: string; code: string; name: string } | null;
  wave: { id: string; code: string; name: string; startsAt: string; endsAt: string } | null;
};
const MOCK_SESSIONS: Session[] = Array.from({ length: 10 }, (_, index) => {
  const day = 27 + index;
  const startsAt = new Date(Date.UTC(2026, 11, day, 2 + (index % 6), (index % 2) * 30)).toISOString();
  const status = ['SCHEDULED', 'IN_PROGRESS', 'DRAFT', 'COMPLETED', 'SCHEDULED'][index % 5];
  return {
    id: `mock-session-${String(index + 1).padStart(2, '0')}`,
    code: `DEMO-${String(index + 1).padStart(3, '0')}`,
    name: ['English Speaking Final', 'PEN401 Oral Assessment', 'Kiểm tra nói học phần 4', 'English B1 Retake'][index % 4],
    subject: ['English', 'PEN401', 'English Speaking'][index % 3],
    startsAt,
    endsAt: new Date(new Date(startsAt).getTime() + 90 * 60_000).toISOString(),
    examCode: index % 3 === 0 ? null : `ORAL-${String.fromCharCode(65 + (index % 4))}`,
    previousExamCode: null,
    formSourceId: null,
    examRevisionNo: null,
    examChecksum: null,
    examImportedAt: null,
    status,
    proctors: [],
    candidates: Array.from({ length: [8, 16, 24, 32, 12][index % 5] }, (_, candidateIndex) => ({
      id: `mock-candidate-${index + 1}-${candidateIndex + 1}`,
      candidateRef: `SE${String(2026000 + index * 40 + candidateIndex + 1)}`,
      fullName: `Thí sinh ${String(candidateIndex + 1).padStart(2, '0')}`,
      studentId: null,
      attendanceStatus: 'PENDING',
    })),
    termId: `mock-term-${index % 2 + 1}`,
    waveId: `mock-wave-${index % 3 + 1}`,
    term: { id: `mock-term-${index % 2 + 1}`, code: index % 2 ? 'SP26' : 'FA26', name: index % 2 ? 'Spring 2026' : 'Fall 2026' },
    wave: {
      id: `mock-wave-${index % 3 + 1}`,
      code: ['PE', 'FE', 'RE'][index % 3],
      name: ['Thi thực hành', 'Thi kết thúc học phần', 'Thi lại'][index % 3],
      startsAt,
      endsAt: new Date(new Date(startsAt).getTime() + 7 * 24 * 60 * 60_000).toISOString(),
    },
  };
});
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
  CONCURRENT_LOGIN_BLOCKED: 'Cố đăng nhập trên thiết bị thứ 2 khi đang thi',
  EXAM_LOCKED_BY_PROCTOR: 'Giám thị khóa bài thi',
  EXAM_UNLOCKED_BY_PROCTOR: 'Giám thị mở khóa bài thi',
};
const blockedKeyLabels: Record<string, string> = {
  ALT_TAB: 'Alt+Tab', WIN_KEY: 'Phím Windows', ALT_F4: 'Alt+F4', ALT_ESC: 'Alt+Esc',
  CTRL_ESC: 'Ctrl+Esc', CTRL_SHIFT_ESC: 'Ctrl+Shift+Esc', F11: 'F11', F12: 'F12',
  PRINT_SCREEN: 'Print Screen', ALT_SPACE: 'Alt+Space',
};
const securityWarningActions = new Set([
  'WINDOW_FOCUS_LOST', 'BLOCKED_KEY_COMBINATION', 'EXAM_CLOSE_ATTEMPTED', 'CONCURRENT_LOGIN_BLOCKED',
]);
const ACTIVITY_FEED_PAGE_SIZE = 20;
const violationLogActions = new Set([...securityWarningActions, 'CLOCK_CHANGE_DETECTED', 'EXAMINER_FLAG']);
const activityDetailLabel = (detail: string) => blockedKeyLabels[detail] ?? detail;


const statusLabel: Record<string, string> = { DRAFT: 'Nháp', SCHEDULED: 'Đã lên lịch', IN_PROGRESS: 'Đang thi', COMPLETED: 'Hoàn tất', CANCELLED: 'Đã hủy' };
const dateLabel = (value: string) => new Date(value).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
const timeLabel = (value: string) => new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
const dayLabel = (value: string) => new Date(value).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
const localDateTime = (value: Date) => new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const freshSessionDraft = () => ({ code: '', name: '', subject: '', examCode: '', formSourceId: '', startsAt: localDateTime(new Date(Date.now() + 86400000)), endsAt: localDateTime(new Date(Date.now() + 90000000)) });

function SessionLiveLog({ sessionId, sessionStatus }: { sessionId: string; sessionStatus: string }) {
  const pageSize = 20;
  const [logs, setLogs] = useState<StudentActivityEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [violationsOnly, setViolationsOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [connection, setConnection] = useState<'connecting' | 'live' | 'reconnecting' | 'disconnected' | 'static'>(sessionStatus === 'IN_PROGRESS' ? 'connecting' : 'static');
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (violationsOnly) query.set('violationsOnly', 'true');
      else if (action) query.set('action', action);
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
  }, [sessionId, page, action, violationsOnly]);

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

  return <section className="progress-monitor live-log-monitor" aria-label="Nhật ký trực tiếp ca thi">
    <div className="progress-monitor-head">
      <div><h3>Nhật ký trực tiếp</h3><p>{sessionStatus === 'IN_PROGRESS' ? 'Sự kiện từ máy sinh viên cập nhật ngay khi phát sinh, mới nhất trước.' : 'Toàn bộ sự kiện đã ghi của ca thi, mới nhất trước.'}</p></div>
      <div className="progress-monitor-tools">
        <span className={`progress-connection ${connection}`}><i aria-hidden="true" />{connectionLabel}</span>
        {violationsOnly ? <span className="live-log-violation-total"><LuTriangleAlert aria-hidden="true" />{total} vi phạm</span> : null}
        <button className={`button secondary live-log-violation-toggle ${violationsOnly ? 'is-on' : ''}`} type="button" aria-pressed={violationsOnly} onClick={() => { setViolationsOnly((value) => !value); setAction(''); setPage(1); }}><LuTriangleAlert aria-hidden="true" />Chỉ vi phạm</button>
        <DropdownSelect className="live-log-action-filter" ariaLabel="Lọc theo hoạt động" value={action} onChange={(value) => { setAction(value); setViolationsOnly(false); setPage(1); }} options={[{ value: '', label: 'Tất cả hoạt động' }, ...Object.entries(activityActionLabels).map(([value, label]) => ({ value, label }))]} placeholder="Tất cả hoạt động" />
        <button className="button secondary" type="button" disabled={loading} onClick={() => setRefreshKey((value) => value + 1)}><LuRefreshCw aria-hidden="true" />Làm mới</button>
      </div>
    </div>
    {error ? <div className="progress-error" role="alert">{error}</div> : null}
    {loading && !logs.length ? <div className="activity-empty">Đang tải nhật ký ca thi…</div> : logs.length ? <>
      <div className="progress-table-card"><div className="progress-table-wrap"><table className="session-table activity-table"><thead><tr><th>Thời điểm</th><th>Sinh viên</th><th>Hoạt động</th><th>Vị trí</th><th>Nguồn</th></tr></thead><tbody>
        {logs.map((log) => {
          const isViolation = violationLogActions.has(log.action);
          return <tr key={log.id} className={isViolation ? 'live-log-violation-row' : log.action === 'EXAM_LOCKED_BY_PROCTOR' ? 'live-log-lock-row' : undefined}>
          <td className="activity-time"><strong>{timeLabel(log.createdAt)}</strong><small>{dayLabel(log.createdAt)}</small></td>
          <td><div className="activity-student"><strong>{log.studentName || 'Tài khoản đã xóa'}</strong><small>{log.studentId || '—'}</small></div></td>
          <td><span className={`activity-action ${isViolation ? 'is-violation' : log.action === 'EXAM_LOCKED_BY_PROCTOR' ? 'is-lock' : log.action === 'EXAM_UNLOCKED_BY_PROCTOR' ? 'is-unlock' : log.action.startsWith('RECORDING') ? 'recording' : log.action.includes('EXAM') ? 'exam' : ''}`}>{isViolation ? <LuTriangleAlert aria-hidden="true" /> : log.action === 'EXAM_LOCKED_BY_PROCTOR' ? <LuLock aria-hidden="true" /> : log.action === 'EXAM_UNLOCKED_BY_PROCTOR' ? <LuLockOpen aria-hidden="true" /> : null}{activityActionLabels[log.action] ?? log.action}</span>{log.detail ? <small className="activity-detail" title={log.detail}>{activityDetailLabel(log.detail)}</small> : null}</td>
          <td className="activity-position">{log.partIndex ? `Phần ${log.partIndex}` : ''}{log.sectionIndex ? ` · Mục ${log.sectionIndex}` : ''}{log.questionIndex ? ` · Câu ${log.questionIndex}` : ''}{!log.partIndex && !log.sectionIndex && !log.questionIndex ? '—' : ''}</td>
          <td><span className={`activity-source ${log.source.toLowerCase()}`}>{log.source === 'CLIENT' ? 'Máy thi' : 'Máy chủ'}</span></td>
        </tr>;
        })}
      </tbody></table></div>
      {pageCount > 1 ? <div className="session-table-pagination">
        <span className="session-pagination-summary">Hiển thị <strong>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}</strong> trong <strong>{total}</strong> sự kiện</span>
        <div className="session-pagination-controls"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Trước</button><span>Trang <strong>{page}</strong> / {pageCount}</span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)}>Sau</button></div>
      </div> : null}</div>
    </> : <div className="progress-empty"><LuListChecks aria-hidden="true" /><strong>{loading ? 'Đang tải nhật ký ca thi…' : 'Chưa có sự kiện nào'}</strong><span>{error || 'Sự kiện từ máy sinh viên sẽ xuất hiện tại đây ngay khi phát sinh.'}</span></div>}
  </section>;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isExamSourceRequest = path.endsWith('/exam-package/import');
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
      STUDENT_NOT_IN_WAVE: 'Sinh viên chưa được thêm vào danh sách của đợt thi.',
      SESSION_REQUIRES_PROCTOR: 'Phân công ít nhất một giám thị trước khi mở phiên.',
      SESSION_REQUIRES_CANDIDATE: 'Thêm ít nhất một thí sinh vào ca trước khi bắt đầu.',
      EXAM_PACKAGE_NOT_IMPORTED: 'Nạp đề thi hợp lệ trước khi mở phiên.',
      TERM_CLOSED: 'Kỳ thi đã đóng.',
      EXAM_BANK_NO_UNUSED_FORM: 'Kho đề môn này đã hết đề chưa dùng cho phần thi này. Hãy nhập thêm đề đã duyệt.',
      EXAM_BANK_SLOT_NOT_PLANNED: 'Ca này chưa có nhóm đề. Mở kho đề của môn và chọn Chia đề theo ca.',
      EXAM_BANK_EMPTY_ROSTER: 'Phiên chưa có danh sách sinh viên để phát đề.',
      EXAM_BANK_MANAGED_SESSION: 'Phiên này tự lấy đề từ kho của môn khi mở.',
      EXAM_PACKAGE_INVALID: 'Gói đề không hợp lệ hoặc chưa có câu hỏi để thi.',
      PROCTOR_NOT_REGISTERED_FOR_SLOT: 'Giám thị chưa đăng ký ca này.',
      PROCTOR_HAS_OVERLAPPING_SESSION: 'Giám thị đã được xếp vào phiên khác bị trùng giờ.',
      SLOT_WAVE_MISMATCH: 'Khung ca không thuộc đợt đã chọn.',
      EXAM_PART_CONFLICT: 'Sinh viên đã được xếp phần thi này hoặc lịch PE và FE không đúng quy định của môn.',
      EXAM_COMPONENT_MISMATCH: 'Hãy chọn đúng phần thi và ca có thời lượng khớp với phần thi.',
      SUBJECT_NOT_IN_WAVE: 'Môn thi chưa được đăng ký trong đợt.',
      ROOM_NOT_IN_WAVE: 'Phòng thi chưa được đăng ký trong đợt.',
      SESSION_SLOT_TIME_MISMATCH: 'Thời gian phiên phải trùng khung ca đã chọn.',
      SESSION_RESOURCES_REQUIRED: 'Chọn ca, môn và phòng đã đăng ký trong đợt.',
      CANDIDATE_ALREADY_LINKED: 'Thí sinh đã có tài khoản được gắn.',
      INVALID_FULL_NAME: 'Họ và tên phải có ít nhất 2 ký tự.',
      INVALID_TIME_RANGE: 'Thời gian kết thúc phải sau thời gian bắt đầu.',
      SESSION_DURATION_OUT_OF_RANGE: 'Thời lượng ca phải từ 15 phút đến 8 giờ.',
      SESSION_OUTSIDE_TERM_WINDOW: 'Toàn bộ ca thi phải nằm trong khung thời gian của kỳ.',
      SESSION_OUTSIDE_WAVE_WINDOW: 'Toàn bộ ca thi phải nằm trong khung thời gian của đợt.',
      SESSION_START_TOO_EARLY: 'Chưa đến giờ bắt đầu ca thi đã lên lịch.',
      SESSION_WINDOW_ENDED: 'Đã qua giờ kết thúc; không thể bắt đầu ca thi.',
      EXAM_SESSION_NOT_STARTED: 'Chưa đến giờ sinh viên được vào ca thi.',
      EXAM_SESSION_ENDED: 'Đã qua giờ kết thúc ca thi.',
      EXAM_SESSION_NOT_OPEN: 'Ca thi chưa được hội đồng mở.',
      EXAM_SESSION_INVALID_SCHEDULE: 'Lịch ca thi không hợp lệ; liên hệ hội đồng điều chỉnh.',
      STUDENT_HAS_OVERLAPPING_SESSION: 'Sinh viên đã được gán vào ca khác bị trùng giờ.',
      ATTENDANCE_CHANGED: 'Điểm danh đã thay đổi. Hãy làm mới danh sách và kiểm tra lại.',
      ATTENDANCE_CANNOT_CHANGE_AFTER_START: 'Không thể sửa điểm danh khi lượt thi đã bắt đầu hoặc đã kết thúc.',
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
    LATEST_EXAM_UNAVAILABLE: 'Chưa xác nhận được bản đề mới nhất từ kho. Ca vẫn chưa bắt đầu; hãy kiểm tra kết nối rồi thử lại.',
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
    if (isExamSourceRequest && response.status >= 500) {
      throw new Error(`Máy chủ chưa xử lý được yêu cầu tải đề (HTTP ${response.status}). Hãy thử lại hoặc báo quản trị viên.`);
    }
    throw new Error(code || `Yêu cầu thất bại (HTTP ${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function useSessionBrowser() {
  const [sessionPage, setSessionPage] = useState(1);
  const [sessionPageSize, setSessionPageSize] = useState(10);
  const [sessionTermFilter, setSessionTermFilter] = useState('');
  const [sessionWaveFilter, setSessionWaveFilter] = useState('');
  const [sessionStatusFilter, setSessionStatusFilter] = useState('');
  const [sessionView, setSessionView] = useState<'schedule' | 'list'>('schedule');
  return {
    sessionPage, setSessionPage,
    sessionPageSize, setSessionPageSize,
    sessionTermFilter, setSessionTermFilter,
    sessionWaveFilter, setSessionWaveFilter,
    sessionStatusFilter, setSessionStatusFilter,
    sessionView, setSessionView,
  };
}

type SessionBrowserProps = {
  sessions: Session[];
  terms: ExamTerm[];
  scope?: ExamTerm;
  clientNow: number;
  selectedId?: string;
  mockMode?: boolean;
  openSession: (id: string) => void;
  emptyState: ReactNode;
  onCalendarCreate?: (slot: ExamSlot, wave: ExamWave) => void;
  controls: ReturnType<typeof useSessionBrowser>;
};

function TermSessionBrowser(props: Omit<SessionBrowserProps, 'controls'>) {
  const controls = useSessionBrowser();
  return <SessionBrowser {...props} controls={controls} />;
}

function SessionBrowser({ sessions, terms, scope, clientNow, selectedId, mockMode = false, openSession, emptyState, controls, onCalendarCreate }: SessionBrowserProps) {
  const {
    sessionPage, setSessionPage,
    sessionPageSize, setSessionPageSize,
    sessionTermFilter, setSessionTermFilter,
    sessionWaveFilter, setSessionWaveFilter,
    sessionStatusFilter, setSessionStatusFilter,
    sessionView, setSessionView,
  } = controls;
  const sessionStatusRank: Record<string, number> = { IN_PROGRESS: 0, DRAFT: 1, SCHEDULED: 2, COMPLETED: 3, CANCELLED: 4 };
  const calendarWaves = useMemo(() => {
    const visibleTerms = scope ? [scope] : terms.filter(term => !sessionTermFilter || term.id === sessionTermFilter);
    return visibleTerms.flatMap(term => term.waves).filter(wave => !sessionWaveFilter || wave.id === sessionWaveFilter);
  }, [terms, scope, sessionTermFilter, sessionWaveFilter]);
  const sessionSource = useMemo(() => scope ? sessions.filter(item => item.termId === scope.id)
    : mockMode ? MOCK_SESSIONS : sessions, [scope, sessions, mockMode]);
  const filteredSessions = useMemo(() => sessionSource.filter((item) =>
    (!sessionTermFilter || item.termId === sessionTermFilter) && (!sessionWaveFilter || item.waveId === sessionWaveFilter)
    && (!sessionStatusFilter || item.status === sessionStatusFilter)), [sessionSource, sessionTermFilter, sessionWaveFilter, sessionStatusFilter]);
  const orderedSessions = sessionView === 'schedule' ? filteredSessions : [...filteredSessions].sort((a, b) => {
    const rank = (sessionStatusRank[a.status] ?? 5) - (sessionStatusRank[b.status] ?? 5);
    if (rank !== 0) return rank;
    const delta = new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
    return a.status === 'COMPLETED' || a.status === 'CANCELLED' ? -delta : delta;
  });
  const sessionPageCount = Math.max(1, Math.ceil(orderedSessions.length / sessionPageSize));
  const currentSessionPage = Math.min(sessionPage, sessionPageCount);
  const visibleSessions = orderedSessions.slice((currentSessionPage - 1) * sessionPageSize, currentSessionPage * sessionPageSize);
  const firstVisibleSession = filteredSessions.length ? (currentSessionPage - 1) * sessionPageSize + 1 : 0;
  const lastVisibleSession = Math.min(currentSessionPage * sessionPageSize, filteredSessions.length);

  function sessionTable(items: Session[]) {
    return <Table label="Phiên thi" items={items} selectedId={selectedId} columns={[
      { label: 'Mã phiên', render: item => (
        <button className="session-table-select" type="button" disabled={!scope && mockMode}
          aria-pressed={selectedId === item.id} onClick={() => openSession(item.id)}>{item.code}</button>
      ) },
      { label: 'Tên phiên', render: item => <span className="session-table-name">{item.name}</span> },
      { label: scope ? 'Đợt thi' : 'Kỳ · Đợt', render: item => {
        if (!item.term || (scope && !item.wave)) return '—';
        return <span className="session-term-chip">
          {!scope && <strong>{item.term.code}</strong>}
          {!scope && item.wave && <i aria-hidden="true">·</i>}
          {item.wave?.code}
        </span>;
      } },
      { label: 'Môn thi', render: item => item.subject },
      { label: 'Mã đề', render: item => item.examCode || <span className="table-muted">Chưa có mã đề</span> },
      { label: 'Bắt đầu', render: item => dateLabel(item.startsAt) },
      { label: 'Thí sinh', render: item => item.candidates.length.toLocaleString('vi-VN') },
      { label: 'Trạng thái', render: item => <span className={`badge ${item.status.toLowerCase()}`}>{statusLabel[item.status] ?? item.status}</span> },
    ]} />;
  }

  return (
    <div className="session-layout list-only table-view">
      <section className="panel session-list" aria-label="Danh sách phiên thi">
        {mockMode ? <div className="session-preview-banner" role="status"><strong>Đang xem 10 ca thi mẫu</strong><span>Dữ liệu chỉ để xem giao diện; thao tác mở ca đã tắt.</span><a href="/?tab=sessions">Quay lại dữ liệu thật</a></div> : null}
        {(terms.length || sessionSource.length) ? <div className="session-filter-bar" aria-label={scope ? "Lọc theo đợt và trạng thái" : "Lọc ca thi theo kỳ và đợt"}>
          {!scope && <DropdownSelect ariaLabel="Lọc theo kỳ" value={sessionTermFilter} onChange={(value) => { setSessionTermFilter(value); setSessionWaveFilter(''); setSessionPage(1); }} options={[{ value: '', label: 'Tất cả kỳ' }, ...terms.map((item) => ({ value: item.id, label: item.name, secondaryLabel: windowLabel(item.startsAt, item.endsAt), leading: <span className="term-code-chip">{item.code}</span> }))]} placeholder="Tất cả kỳ" />}
          <DropdownSelect ariaLabel="Lọc theo đợt" value={sessionWaveFilter} onChange={(value) => { setSessionWaveFilter(value); setSessionPage(1); }} options={[{ value: '', label: 'Tất cả đợt' }, ...((scope || sessionTermFilter) ? (scope?.waves ?? terms.find((item) => item.id === sessionTermFilter)?.waves ?? []).map((wave) => ({ value: wave.id, label: wave.name, leading: <span className={`wave-code-chip code-${wave.code.toLowerCase()}`}>{wave.code}</span> })) : terms.flatMap((item) => item.waves.map((wave) => ({ value: wave.id, label: `${item.code} · ${wave.name}`, leading: <span className={`wave-code-chip code-${wave.code.toLowerCase()}`}>{wave.code}</span> }))))]} placeholder="Tất cả đợt" />
          {sessionTermFilter || sessionWaveFilter || sessionStatusFilter ? <button className="button secondary compact" type="button" onClick={() => { setSessionTermFilter(''); setSessionWaveFilter(''); setSessionStatusFilter(''); setSessionPage(1); }}><LuX aria-hidden="true" />Xóa lọc</button> : null}
          <DropdownSelect ariaLabel="Lọc theo trạng thái" value={sessionStatusFilter} onChange={(value) => { setSessionStatusFilter(value); setSessionPage(1); }} options={[{ value: '', label: 'Tất cả trạng thái' }, ...(['IN_PROGRESS', 'SCHEDULED', 'DRAFT', 'COMPLETED', 'CANCELLED'] as const).map((status) => ({ value: status, label: statusLabel[status], leading: <span className={`badge ${status.toLowerCase()}`} aria-hidden="true" /> }))]} placeholder="Tất cả trạng thái" />
          <div className="session-view-toggle" role="group" aria-label="Kiểu xem ca thi">
            <button type="button" aria-pressed={sessionView === 'schedule'} onClick={() => setSessionView('schedule')}><LuCalendarDays aria-hidden="true" />Lịch tuần</button>
            <button type="button" aria-pressed={sessionView === 'list'} onClick={() => setSessionView('list')}><LuList aria-hidden="true" />Danh sách</button>
          </div>
          <span className="session-filter-count">{filteredSessions.length.toLocaleString('vi-VN')} ca phù hợp</span>
        </div> : null}
        {filteredSessions.length ? (sessionView === 'schedule' ? <SessionScheduleBoard waves={calendarWaves} onCreate={onCalendarCreate} key={JSON.stringify([sessionTermFilter, sessionWaveFilter, sessionStatusFilter])} sessions={filteredSessions} now={clientNow} disabled={mockMode} onOpen={(id) => openSession(id)} /> : <><div className="session-table-scroll">{sessionTable(visibleSessions)}</div><div className="session-cards">{visibleSessions.map((item) => <button key={item.id} type="button" disabled={mockMode} className="session-card" onClick={() => openSession(item.id)}>
          <span className="session-card-top"><strong>{item.code}</strong><span className={`badge ${item.status.toLowerCase()}`}>{statusLabel[item.status] ?? item.status}</span></span>
          <span className="session-card-name">{item.name}</span>
          <span className="session-card-chips">{item.term ? <span className="session-term-chip"><strong>{item.term.code}</strong>{item.wave ? <><i aria-hidden="true">·</i>{item.wave.code}</> : null}</span> : null}<span className="session-card-subject">{item.subject}</span></span>
          <span className="session-card-meta"><span><small>Bắt đầu</small><strong>{dateLabel(item.startsAt)}</strong></span><span><small>Thí sinh</small><strong>{item.candidates.length.toLocaleString('vi-VN')}</strong></span><span><small>Mã đề</small><strong>{item.examCode || '—'}</strong></span></span>
        </button>)}</div><div className="session-table-pagination">
          <span className="session-pagination-summary">Hiển thị <strong>{firstVisibleSession}–{lastVisibleSession}</strong> trong <strong>{filteredSessions.length}</strong> ca</span>
          <div className="session-pagination-controls"><button type="button" disabled={currentSessionPage <= 1} aria-label="Trang trước" onClick={() => setSessionPage(currentSessionPage - 1)}>Trước</button><span>Trang <strong>{currentSessionPage}</strong> / {sessionPageCount}</span><button type="button" disabled={currentSessionPage >= sessionPageCount} aria-label="Trang sau" onClick={() => setSessionPage(currentSessionPage + 1)}>Sau</button></div>
          <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số ca mỗi trang" value={String(sessionPageSize)} onChange={(value) => { setSessionPageSize(Number(value)); setSessionPage(1); }} options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))} placeholder="10" /></label>
        </div></>) : sessionSource.length ? <div className="empty-state"><LuSearch aria-hidden="true" /><strong>Không có ca phù hợp bộ lọc</strong><p>Thử đổi đợt thi, trạng thái hoặc xóa bộ lọc.</p><button className="button secondary" type="button" onClick={() => { setSessionTermFilter(''); setSessionWaveFilter(''); setSessionStatusFilter(''); setSessionPage(1); }}><LuX aria-hidden="true" />Xóa bộ lọc</button></div> : emptyState}
      </section>
    </div>
  );
}

export default function AdminDashboard() {
  const sessionControls = useSessionBrowser();
  const { setSessionPage } = sessionControls;
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const { route, openTerm, leaveTerm } = useTermNavigation(setActiveTab);
  const [mockMode, setMockMode] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [proctors, setProctors] = useState<Proctor[]>([]);
  const [staffAccounts, setStaffAccounts] = useState<User[]>([]);
  const [staffRole, setStaffRole] = useState<User['role']>('PROCTOR');
  const [staffSearch, setStaffSearch] = useState('');
  const [savingStaffRoleId, setSavingStaffRoleId] = useState('');
  const [staffCreateOpen, setStaffCreateOpen] = useState(false);
  const [staffPasswordVisible, setStaffPasswordVisible] = useState(false);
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
  const [selectedId, setSelectedId] = useState('');
  const [termsFailed, setTermsFailed] = useState(false);
  const [sessionsFailed, setSessionsFailed] = useState(false);
  const [clientNow, setClientNow] = useState(() => Date.now());
  const [sessionDetailOpen, setSessionDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<'config' | 'students' | 'proctors' | 'progress' | 'recordings' | 'logs'>('config');
  const [answerCandidate, setAnswerCandidate] = useState<{ sessionId: string; candidateId: string; name: string } | null>(null);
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
  const [progressPage, setProgressPage] = useState(1);
  const [progressPageSize, setProgressPageSize] = useState(10);
  const [candidateStudentId, setCandidateStudentId] = useState('');
  const [assignedProctorId, setAssignedProctorId] = useState('');
  const [candidatePage, setCandidatePage] = useState(1);
  const [candidatePageSize, setCandidatePageSize] = useState(10);
  const [candidateSearch, setCandidateSearch] = useState('');
  const [candidateStatusFilter, setCandidateStatusFilter] = useState<'all' | 'PENDING' | 'PRESENT' | 'ABSENT'>('all');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), []);
  const [createStep, setCreateStep] = useState(0);
  const [createStepDirection, setCreateStepDirection] = useState<'forward' | 'backward'>('forward');
  const stepEnteredAt = useRef(0);
  const [importingExam, setImportingExam] = useState(false);
  const [sessionDraft, setSessionDraft] = useState(freshSessionDraft);
  const [terms, setTerms] = useState<ExamTerm[]>([]);
  const [createMode, setCreateMode] = useState<'single' | 'batch' | 'allocate'>('single');
  const [createOpen, setCreateOpen] = useState(false);
  const [draftTermId, setDraftTermId] = useState('');
  const [draftWaveId, setDraftWaveId] = useState('');
  const [sessionPlacementSelection, setSessionPlacementSelection] = useState({ slotId: '', subjectId: '', roomId: '', subject: '' });
  const [datesResetKey, setDatesResetKey] = useState(0);
  const codeTouched = useRef(false);
  const examCodeTouched = useRef(false);
  const nameTouched = useRef(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mock') === '1') {
      setMockMode(true);
      setActiveTab('sessions');
    }
    const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const tab = params.get('tab');
    if (tab === 'subjects' || tab === 'rooms') {
      setActiveTab(tab);
      return;
    }
    if (navigation?.type === 'reload') return;

    const sessionIdFromUrl = params.get('sessionId');
    if (sessionIdFromUrl) {
      setActiveTab('sessions');
      setSelectedId(sessionIdFromUrl);
      setSessionDetailOpen(true);
    } else if (tab === 'create-session') {
      setActiveTab('sessions');
      setCreateOpen(true);
    } else if (tab && ['overview', 'sessions', 'exam-terms', 'proctors', 'students', 'activity', 'api-tokens', 'system-logs', 'submissions', 'recording-ops'].includes(tab)) {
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
      if (!canOperate) setActiveTab((tab) => ['exam-terms', 'subjects', 'rooms'].includes(tab) ? 'overview' : tab);
      const [sessionResult, proctorResult, studentResult, accountResult, termResult] = await Promise.allSettled([
        request<{ sessions: Session[] }>('/api/v1/exam-sessions'),
        canOperate ? request<{ users: Proctor[] }>('/api/v1/users') : Promise.resolve({ users: [] }),
        canOperate ? request<{ students: Student[] }>('/api/v1/students') : Promise.resolve({ students: [] }),
        hasPermission(current.role, 'manageAccounts') ? request<{ accounts: User[] }>('/api/v1/admin/accounts') : Promise.resolve({ accounts: [] }),
        canOperate ? request<{ terms: ExamTerm[] }>('/api/v1/exam-terms') : Promise.resolve({ terms: [] }),
      ]);
      setTermsFailed(termResult.status === 'rejected');
      setSessionsFailed(sessionResult.status === 'rejected');
      if (sessionResult.status === 'fulfilled') setSessions(sessionResult.value.sessions);
      if (proctorResult.status === 'fulfilled') setProctors(proctorResult.value.users);
      if (studentResult.status === 'fulfilled') setStudents(studentResult.value.students);
      if (accountResult.status === 'fulfilled') setStaffAccounts(accountResult.value.accounts);
      if (termResult.status === 'fulfilled') setTerms(termResult.value.terms);
      for (const result of [sessionResult, proctorResult, studentResult, accountResult, termResult]) {
        if (result.status === 'rejected') throw result.reason;
      }
    } catch (cause) {
      if (!(cause instanceof Error && cause.message === 'Phiên đăng nhập đã hết hạn.')) setError(cause instanceof Error ? cause.message : 'Không tải được dữ liệu.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!createOpen && !staffCreateOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKeyDown(event: KeyboardEvent) { if (event.key === 'Escape' && !busy) { setCreateOpen(false); setStaffCreateOpen(false); } }
    window.addEventListener('keydown', onKeyDown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', onKeyDown); };
  }, [createOpen, staffCreateOpen, busy]);

  useEffect(() => {
    if (!user || hasPermission(user.role, 'manageAccounts') || activeTab !== 'students') return;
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
    if (!hasPermission(user?.role, 'viewStudentActivity')) return;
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
    if (!hasPermission(user?.role, 'viewStudentActivity') || !activityNextCursor) return;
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
    if (!hasPermission(user?.role, 'viewStudentActivity')) return;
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
    if (activeTab !== 'activity' || !hasPermission(user?.role, 'viewStudentActivity')) return;
    const timeout = window.setTimeout(() => void loadActivity(), activitySearch ? 250 : 0);
    return () => window.clearTimeout(timeout);
  }, [activeTab, user?.role, loadActivity, activitySearch]);

  useEffect(() => {
    if (activeTab !== 'activity' || !hasPermission(user?.role, 'viewStudentActivity')) return;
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

  const selected = sessions.find((item) => item.id === selectedId) ?? sessions[0] ?? null;
  const selectedUsesExamBank = Boolean(selected?.slotId && selected.subjectId);
  useEffect(() => {
    const timer = window.setInterval(() => setClientNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const selectedTerm = selected ? terms.find((item) => item.id === selected.termId) : null;
  const selectedWave = selectedTerm?.waves.find((item) => item.id === selected?.waveId) ?? null;
  const selectedScheduleValid = Boolean(selected && selectedTerm && !selectedTerm.closedAt && selectedWave
    && new Date(selected.endsAt).getTime() - new Date(selected.startsAt).getTime() >= 15 * 60_000
    && new Date(selected.endsAt).getTime() - new Date(selected.startsAt).getTime() <= 8 * 60 * 60_000
    && new Date(selected.startsAt).getTime() >= new Date(selectedTerm.startsAt).getTime()
    && new Date(selected.endsAt).getTime() <= new Date(selectedTerm.endsAt).getTime()
    && new Date(selected.startsAt).getTime() >= new Date(selectedWave.startsAt).getTime()
    && new Date(selected.endsAt).getTime() <= new Date(selectedWave.endsAt).getTime());
  const selectedStartAllowed = Boolean(selectedScheduleValid && selected
    && clientNow >= new Date(selected.startsAt).getTime() && clientNow < new Date(selected.endsAt).getTime());
  useEffect(() => { setCandidateStudentId(''); setAssignedProctorId(''); setCandidatePage(1); setCandidateSearch(''); setMonitorSearch(''); setMonitorFilter('all'); setProgressPage(1); setMonitorSubmissionId(''); setCandidateRecordings(null); }, [selected?.id]);
  useEffect(() => { setProgressPage(1); }, [monitorSearch, monitorFilter]);
  useEffect(() => {
    if (!hasPermission(user?.role, 'monitorProgress') || activeTab !== 'sessions' || !sessionDetailOpen || !selected || selected.status !== 'IN_PROGRESS' || !(detailTab === 'progress' || (user?.role === 'PROCTOR' && detailTab === 'students'))) return;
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
    if (!hasPermission(user?.role, 'monitorProgress') || activeTab !== 'sessions' || !sessionDetailOpen || !selected || selected.status === 'IN_PROGRESS' || !(detailTab === 'progress' || (user?.role === 'PROCTOR' && detailTab === 'students'))) return;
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
  }, [activeTab, sessionDetailOpen, selected?.id, selected?.status, detailTab, progressRefreshKey, user?.role]);
  useEffect(() => {
    if (activeTab !== 'sessions' || !sessionDetailOpen || !selected || detailTab !== 'progress' || !hasPermission(user?.role, 'operateRecordings')) return;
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
  const filteredCandidates = selected?.candidates.filter((candidate) => {
    if (candidateStatusFilter !== 'all' && (candidate.attendanceStatus ?? 'PENDING') !== candidateStatusFilter) return false;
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
  const canViewSubmissions = hasPermission(user?.role, 'viewSubmissions');
  const isProctor = user?.role === 'PROCTOR';
  const studentsTabActive = detailTab === 'students' || (isProctor && detailTab === 'progress');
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
  }, { NOT_STARTED: 0, IN_PROGRESS: 0, SUBMITTED: 0, LOCKED: 0 });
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
  const canEditAttendance = hasPermission(user?.role, 'markAttendance')
    && Boolean(selected && !['COMPLETED', 'CANCELLED'].includes(selected.status));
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
    // Nuốt submit do click đúp / giữ Enter từ nút "Tiếp tục" vừa đổi thành nút tạo ở cùng vị trí.
    if (Date.now() - stepEnteredAt.current < 600) return;
    if (!validateCreateStep(form, createStep)) return;
    const data = new FormData(form);
    const startsAt = new Date(String(data.get('startsAt'))).toISOString();
    const endsAt = new Date(String(data.get('endsAt'))).toISOString();
    const formSourceId = String(data.get('formSourceId') ?? '').trim();
    if (formSourceId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(formSourceId) && !/^[A-Z0-9][A-Z0-9-]{0,19}-F(?:0[1-9]|[1-9][0-9])$/i.test(formSourceId)) {
      setError('Mã nguồn đề không hợp lệ. Dùng mã như PEN401-F04 hoặc UUID cũ.');
      return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await request<{ session?: Session; id?: string; warnings?: string[] }>('/api/v1/exam-sessions', { method: 'POST', body: JSON.stringify({
        code: data.get('code'), name: data.get('name'), subject: data.get('subject'), startsAt, endsAt,
        ...(data.get('examComponent') && { examComponent: data.get('examComponent') }),
        slotId: data.get('slotId'), subjectId: data.get('subjectId'), roomId: data.get('roomId'),
        ...(examCodeTouched.current ? { examCode: String(data.get('examCode') ?? '').trim() } : {}),
        lateUploadGraceSeconds: Number(data.get('lateUploadGraceSeconds') ?? 0),
        ...(formSourceId ? { formSourceId } : {}),
        ...(draftTermId ? { termId: draftTermId } : {}),
        ...(draftWaveId ? { waveId: draftWaveId } : {}),
      }) });
      const outsideNote = result.warnings?.includes('OUTSIDE_WAVE_WINDOW') ? ' Lưu ý: ca nằm ngoài khung thời gian của đợt đã chọn.' : '';
      const generatedCodeNote = result.session?.examCode ? ` Code: ${result.session.examCode}.` : '';
      const createdId = result.session?.id ?? result.id ?? null;
      let importedRevision: number | null = null;
      if (formSourceId && createdId) {
        try {
          const { importedExam } = await request<{ importedExam: { revisionNo: number } }>(`/api/v1/exam-sessions/${createdId}/exam-package/import`, { method: 'POST' });
          importedRevision = importedExam.revisionNo;
        } catch (cause) {
          setError(`Đã tạo ca thi nhưng chưa nạp được đề từ kho: ${cause instanceof Error ? cause.message : 'lỗi không xác định.'} Mở chi tiết ca để tải lại.`);
        }
      }
      if (importedRevision != null) setNotice(`Đã tạo ca thi và nạp đề revision ${importedRevision} từ kho.${generatedCodeNote}${outsideNote}`);
      else if (!formSourceId || !createdId) setNotice(`Đã tạo ca thi ở trạng thái Nháp.${generatedCodeNote}${outsideNote}`);
      await load();
      form.reset(); setCreateStep(0); setSessionDraft(freshSessionDraft()); setSessionPage(1); setActiveTab('sessions'); setSessionDetailOpen(false); setCreateOpen(false);
      codeTouched.current = false; examCodeTouched.current = false; nameTouched.current = false;
      if (draftTermId && draftWaveId) applyDraftPlacement(draftTermId, draftWaveId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tạo được ca thi.');
    } finally { setBusy(false); }
  }

  function validateCreateStep(form: HTMLFormElement, step: number) {
    const group = form.querySelector<HTMLElement>(`[data-create-step="${step}"]`);
    const inputs = Array.from(group?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea') ?? []);
    if (inputs.some((input) => !input.checkValidity())) return false;
    if (step === 0 && draftWaveId && (!sessionPlacementSelection.slotId || !sessionPlacementSelection.subjectId || !sessionPlacementSelection.roomId)) {
      setError('Vui lòng chọn khung giờ ca, môn thi và phòng đã đăng ký trong đợt.');
      return false;
    }
    if (step === 2) {
      const data = new FormData(form);
      const start = new Date(String(data.get('startsAt'))).getTime();
      const end = new Date(String(data.get('endsAt'))).getTime();
      const term = terms.find((item) => item.id === draftTermId);
      const wave = term?.waves.find((item) => item.id === draftWaveId);
      let message = '';
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) message = 'Thời gian kết thúc phải sau thời gian bắt đầu.';
      else if (end - start < 15 * 60_000 || end - start > 8 * 60 * 60_000) message = 'Thời lượng ca phải từ 15 phút đến 8 giờ.';
      else if (!term || !wave || start < new Date(term.startsAt).getTime() || end > new Date(term.endsAt).getTime()) message = 'Toàn bộ ca thi phải nằm trong khung thời gian của kỳ.';
      else if (start < new Date(wave.startsAt).getTime() || end > new Date(wave.endsAt).getTime()) message = 'Toàn bộ ca thi phải nằm trong khung thời gian của đợt.';
      if (message) { setError(message); return false; }
    }
    return true;
  }

  function goToCreateStep(step: number) {
    setCreateStepDirection(step > createStep ? 'forward' : 'backward');
    setError('');
    stepEnteredAt.current = Date.now();
    setCreateStep(step);
  }

  function syncSessionDraft(form: HTMLFormElement) {
    const data = new FormData(form);
    setSessionDraft({
      code: String(data.get('code') ?? ''), name: String(data.get('name') ?? ''), subject: String(data.get('subject') ?? ''),
      examCode: examCodeTouched.current ? String(data.get('examCode') ?? '') : '',
      formSourceId: String(data.get('formSourceId') ?? ''),
      startsAt: String(data.get('startsAt') ?? ''), endsAt: String(data.get('endsAt') ?? ''),
    });
  }

  const draftStartMs = sessionDraft.startsAt ? new Date(sessionDraft.startsAt).getTime() : NaN;
  const draftEndMs = sessionDraft.endsAt ? new Date(sessionDraft.endsAt).getTime() : NaN;
  const draftMinutes = Number.isFinite(draftStartMs) && Number.isFinite(draftEndMs) ? Math.round((draftEndMs - draftStartMs) / 60000) : null;
  const draftDurationLabel = draftMinutes != null && draftMinutes > 0
    ? (draftMinutes >= 60 ? `${Math.floor(draftMinutes / 60)} giờ${draftMinutes % 60 ? ` ${draftMinutes % 60} phút` : ''}` : `${draftMinutes} phút`)
    : null;
  const draftTerm = terms.find((item) => item.id === draftTermId) ?? null;
  const draftWave = draftTerm?.waves.find((item) => item.id === draftWaveId) ?? null;
  const draftExamCodeSuggestion = draftTerm && draftWave && Number.isFinite(draftStartMs)
    ? nextExamCode(draftTerm.code, draftWave.code, new Date(draftStartMs).toISOString(), sessions.map((item) => item.examCode))
    : '';
  const draftOutsideWindow = Boolean(draftWave && Number.isFinite(draftStartMs) && Number.isFinite(draftEndMs)
    && (draftStartMs < new Date(draftWave.startsAt).getTime() || draftEndMs > new Date(draftWave.endsAt).getTime()));

  function openCreateSession(mode: 'single' | 'batch' | 'allocate' = 'single') {
    setCreateMode(mode);
    setError('');
    setCreateOpen(true);
  }

  function createFromCalendar(slot: ExamSlot, wave: ExamWave) {
    applyDraftPlacement(wave.termId, wave.id);
    setSessionPlacementSelection({ slotId: slot.id, subjectId: '', roomId: '', subject: '' });
    setSessionDraft(draft => ({ ...draft, startsAt: localDateTime(new Date(slot.startsAt)), endsAt: localDateTime(new Date(slot.endsAt)) }));
    setCreateStep(0);
    setCreateStepDirection('forward');
    openCreateSession();
  }

  function applyDraftPlacement(termId: string, waveId: string) {
    setDraftTermId(termId);
    setDraftWaveId(waveId);
    setSessionPlacementSelection({ slotId: '', subjectId: '', roomId: '', subject: '' });
    const wave = terms.find((item) => item.id === termId)?.waves.find((item) => item.id === waveId);
    if (!wave) return;
    const start = new Date(wave.startsAt).getTime();
    const end = Math.min(new Date(wave.endsAt).getTime(), start + 7200000);
    examCodeTouched.current = false;
    setSessionDraft((draft) => ({ ...draft, examCode: '', startsAt: localDateTime(new Date(start)), endsAt: localDateTime(new Date(end)) }));
    setDatesResetKey((key) => key + 1);
  }

  useEffect(() => {
    if (!terms.length || draftTermId) return;
    const term = currentTerm(terms) ?? terms.findLast((item) => !item.closedAt);
    const wave = term?.waves.find((item) => waveState(item) === 'open') ?? term?.waves[0];
    if (term && wave) applyDraftPlacement(term.id, wave.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terms, draftTermId]);

  useEffect(() => {
    const term = terms.find((item) => item.id === draftTermId);
    const wave = term?.waves.find((item) => item.id === draftWaveId);
    if (!term || !wave) return;
    const count = sessions.filter((item) => item.waveId === wave.id).length;
    const pad = (value: number) => String(value).padStart(3, '0');
    setSessionDraft((draft) => ({
      ...draft,
      ...(codeTouched.current ? {} : { code: `${term.code}-${wave.code}-${pad(count + 1)}` }),
      ...(nameTouched.current ? {} : { name: `${term.name} · Đợt ${wave.code}` }),
    }));
  }, [terms, sessions, draftTermId, draftWaveId]);

  async function createStaffAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const created = await perform(() => request('/api/v1/admin/accounts', { method: 'POST', body: JSON.stringify({
      role: data.get('role'), fullName: data.get('fullName'), email: data.get('email'), password: data.get('password'),
    }) }), 'Đã tạo tài khoản nhân sự.');
    if (created) { form.reset(); setStaffRole('PROCTOR'); setStaffCreateOpen(false); setStaffPasswordVisible(false); }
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
    if (!hasPermission(user?.role, 'manageAccounts')) return Promise.resolve(false);
    return perform(
      () => request(id ? `/api/v1/students/${id}` : '/api/v1/students', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(changes),
      }),
      id ? 'Đã lưu tài khoản sinh viên.' : 'Đã tạo tài khoản sinh viên.',
    );
  }

  function setStudentActive(student: Student, isActive: boolean) {
    if (!hasPermission(user?.role, 'manageAccounts')) return Promise.resolve(false);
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
      ...(!selectedUsesExamBank && { formSourceId: String(data.get('formSourceId') ?? '').trim() || null }),
    };
    body.startsAt = new Date(String(body.startsAt)).toISOString();
    body.endsAt = new Date(String(body.endsAt)).toISOString();
    const term = terms.find((item) => item.id === selected.termId);
    const wave = term?.waves.find((item) => item.id === selected.waveId);
    const start = new Date(String(body.startsAt)).getTime();
    const end = new Date(String(body.endsAt)).getTime();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) { setError('Thời gian kết thúc phải sau thời gian bắt đầu.'); return; }
    if (end - start < 15 * 60_000 || end - start > 8 * 60 * 60_000) { setError('Thời lượng ca phải từ 15 phút đến 8 giờ.'); return; }
    if (!term || !wave || start < new Date(term.startsAt).getTime() || end > new Date(term.endsAt).getTime()) { setError('Toàn bộ ca thi phải nằm trong khung thời gian của kỳ.'); return; }
    if (start < new Date(wave.startsAt).getTime() || end > new Date(wave.endsAt).getTime()) { setError('Toàn bộ ca thi phải nằm trong khung thời gian của đợt.'); return; }
    body.lateUploadGraceSeconds = Number(body.lateUploadGraceSeconds ?? 0);
    await perform(() => request(`/api/v1/exam-sessions/${selected.id}`, { method: 'PATCH', body: JSON.stringify(body) }), 'Đã lưu thông tin ca thi.');
  }

  async function importExamPackage() {
    if (!selected?.formSourceId) {
      setError('Vui lòng nhập và lưu mã nguồn đề trước khi tải.');
      return;
    }
    setBusy(true); setImportingExam(true); setError(''); setNotice('');
    try {
      const { importedExam } = await request<{ importedExam: { revisionNo: number; checksum: string } }>(
        `/api/v1/exam-sessions/${selected.id}/exam-package/import`, { method: 'POST' },
      );
      setNotice(`Đã tải và ghim đề revision ${importedExam.revisionNo} (${importedExam.checksum.slice(0, 12)}…).`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể tải đề từ kho đề.');
    } finally { setBusy(false); setImportingExam(false); }
  }

  async function removeProctor(userId: string) {
    if (!selected) return;
    await perform(() => request(`/api/v1/exam-sessions/${selected.id}/proctors/${userId}`, { method: 'DELETE' }), 'Đã bỏ phân công giám thị.');
  }

  async function updateStatus(status: string) {
    if (!selected || !hasPermission(user?.role, 'manageSessions')) return;
    const path = status === 'SCHEDULED' || status === 'CANCELLED'
      ? `/api/v1/exam-sessions/${selected.id}`
      : `/api/v1/exam-sessions/${selected.id}/status`;
    await perform(() => request(path, { method: 'PATCH', body: JSON.stringify({ status }) }), `Đã cập nhật: ${statusLabel[status]}.`);
  }

  async function updateAttendance(candidateId: string, attendanceStatus: 'PRESENT' | 'ABSENT') {
    if (!selected || !canEditAttendance) return;
    const label = attendanceStatus === 'PRESENT' ? 'Có mặt' : 'Vắng mặt';
    await perform(() => request(`/api/v1/exam-sessions/${selected.id}/candidates/${candidateId}/attendance`, {
      method: 'PATCH', body: JSON.stringify({
        attendanceStatus,
        expectedAttendanceStatus: selected.candidates.find(candidate => candidate.id === candidateId)?.attendanceStatus ?? 'PENDING',
      }),
    }), `Đã ghi nhận: ${label}.`);
  }

  function openReentryDialog(candidate: CandidateProgress) {
    if (!hasPermission(user?.role, 'moderateExam') || selected?.status !== 'IN_PROGRESS') return;
    setReentryCandidate(candidate);
    setReentryReason('Mất kết nối hoặc sự cố bất ngờ');
  }

  async function approveReentry() {
    if (!hasPermission(user?.role, 'moderateExam') || !selected || !reentryCandidate || selected.status !== 'IN_PROGRESS' || !reentryCandidate.studentId) return;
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

  const closeLockDialog = useCallback(() => setLockDialog(null), []);

  function openLockDialog(candidate: CandidateProgress, mode: 'lock' | 'unlock') {
    if (!hasPermission(user?.role, 'moderateExam') || selected?.status !== 'IN_PROGRESS') return;
    setLockDialog({ candidate, mode });
  }

  const submitCandidateLock = useCallback(async (trimmedReason: string) => {
    if (!hasPermission(user?.role, 'moderateExam') || !selected || selected.status !== 'IN_PROGRESS' || !lockDialog) return;
    const { candidate, mode } = lockDialog;
    setNotice('');
    await request(
      `/api/v1/exam-sessions/${selected.id}/candidates/${candidate.id}/${mode}`,
      { method: 'POST', body: JSON.stringify(mode === 'lock' ? { reason: trimmedReason } : trimmedReason ? { reason: trimmedReason } : {}) },
    );
    setNotice(mode === 'lock' ? `Đã khóa máy thi của ${candidate.fullName}.` : `Đã mở khóa máy thi của ${candidate.fullName}.`);
    setLockDialog(null);
    setProgressRefreshKey((value) => value + 1);
  }, [selected, lockDialog, user?.role]);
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
    sessions: { label: 'Phiên thi', description: 'Theo dõi lịch, phòng, thí sinh và tiến độ từng phiên thi.' },
    'create-session': { label: 'Tạo phiên thi', description: 'Tạo phiên thi theo kỳ học và đợt thi đã cấu hình.' },
    subjects: { label: 'Môn thi', description: 'Quản lý danh mục môn thi dùng chung cho các kỳ.' },
    rooms: { label: 'Phòng thi', description: 'Quản lý phòng và sức chứa dùng chung cho các đợt thi.' },
    'exam-terms': { label: 'Kỳ thi', description: 'Tổ chức kỳ học SP / SU / FA và các đợt B3W, B5W, B10W theo lịch FPTU.' },
    proctors: { label: 'Tài khoản nhân sự', description: 'Tạo tài khoản Admin, Hội đồng và Giám thị.' },
    students: { label: 'Tài khoản sinh viên', description: 'Quản lý tài khoản dự thi.' },
    activity: { label: 'Nhật ký sinh viên', description: 'Thao tác của sinh viên trong ca thi, theo dõi theo từng bài.' },
    'system-logs': { label: 'Nhật ký hệ thống', description: 'Thao tác quản trị và sự kiện hệ thống, tách biệt với nhật ký sinh viên.' },
    submissions: { label: 'Bài làm', description: 'Tra cứu câu trả lời và kết quả chấm của thí sinh.' },
    'recording-ops': { label: 'Vận hành audio', description: 'Theo dõi và xử lý queue xác minh bản ghi.' },
    'api-tokens': { label: 'Quản lý token API', description: 'Quản lý quyền truy cập của hệ thống tích hợp.' },
    'system-admin': { label: 'Quản trị hệ thống', description: 'Sức khỏe dịch vụ, lưu trữ MinIO và tra cứu CSDL.' },
  };
  const normalizedStaffSearch = staffSearch.trim().toLocaleLowerCase('vi');
  const filteredStaffAccounts = staffAccounts.filter((account) =>
    [account.fullName, account.email, roleLabel(account.role)].some((value) => value.toLocaleLowerCase('vi').includes(normalizedStaffSearch)),
  );
  const dashboardSections: WorkspaceSidebarSection[] = canOperateExams(user.role)
    ? [
      { label: 'ĐIỀU HÀNH', items: [
        { id: 'overview', label: 'Tổng quan', icon: LuLayoutDashboard },
        { id: 'sessions', label: 'Phiên thi', icon: LuCalendarDays },
        { id: 'exam-terms', label: 'Kỳ thi', icon: LuCalendarRange },
        { id: 'subjects', label: 'Môn thi', icon: LuBookOpen },
        { id: 'rooms', label: 'Phòng thi', icon: LuDoorOpen },
        { id: 'submissions', label: 'Bài làm', icon: LuClipboardList },
      ] },      { label: 'HỆ THỐNG', items: [
        { id: 'activity', label: 'Nhật ký sinh viên', icon: LuHistory },
        { id: 'recording-ops', label: 'Vận hành audio', icon: LuActivity },
      ] },
      ...(hasPermission(user.role, 'manageAccounts') ? [{ label: 'QUẢN TRỊ HỆ THỐNG', items: [
        { id: 'students' as const, label: 'Tài khoản sinh viên', icon: LuUsers },
        { id: 'proctors' as const, label: 'Tài khoản nhân sự', icon: LuUserRoundPlus },
        { id: 'api-tokens' as const, label: 'Quản lý token API', icon: LuKeyRound },
        { id: 'system-admin' as const, label: 'Sức khỏe hệ thống', icon: LuActivity },
        { id: 'system-logs' as const, label: 'Nhật ký hệ thống', icon: LuScrollText },
      ] }] : []),
    ]
    : [{ label: 'GIÁM THỊ', items: [
      { id: 'overview', label: 'Tổng quan', icon: LuLayoutDashboard },
      { id: 'sessions', label: 'Phiên thi', icon: LuCalendarDays },
    ] }];
  const workspace = activeTab === 'exam-terms' && canOperateExams(user.role) && route
    ? terms.find(term => term.id === route.termId) : undefined;
  const view = workspace && route ? route.view : null;
  const navSections: WorkspaceSidebarSection[] = workspace ? [
    { label: workspace.code + ' · ' + workspace.name, items: [
      { id: 'overview', label: termViews.overview, icon: LuLayoutDashboard },
      { id: 'waves', label: termViews.waves, icon: LuLayers },
      { id: 'subjects', label: termViews.subjects, icon: LuBookOpen },
      { id: 'sessions', label: termViews.sessions, icon: LuCalendarDays },
    ] },
    { label: 'Điều hướng', items: [{ id: 'exam-terms', label: 'Tất cả kỳ thi', icon: LuArrowLeft }] },
  ] : dashboardSections;

  function navigate(tab: NavigationTab) {
    setMobileNavOpen(false);
    if (tab === 'exam-terms') return openTerm();
    if (workspace && (tab === 'overview' || tab === 'waves' || tab === 'subjects' || tab === 'sessions')) {
      return openTerm(workspace.id, tab);
    }
    if (tab === 'waves') return;
    leaveTerm(tab);
    if (tab === 'sessions') setSessionDetailOpen(false);
  }

  const activeTabMeta = createOpen ? tabMeta['create-session'] : tabMeta[activeTab];
  const workspaceLabel = view === 'waves' && workspace?.waves.some(wave => wave.id === route?.waveId)
    ? 'Cấu hình đợt thi'
    : view ? termViews[view] : activeTabMeta.label;
  const activeGroup = createOpen ? 'Hội đồng' : activeTab === 'overview' || activeTab === 'sessions' ? 'Điều hành' : ['students', 'proctors', 'system-admin', 'api-tokens', 'system-logs'].includes(activeTab) ? 'Quản trị hệ thống' : 'Quản trị';

  return (
    <main className={view === 'overview' ? 'app-shell semester-overview' : 'app-shell'}>
      <WorkspaceSidebar
        activeTab={view ?? activeTab}
        sections={navSections}
        user={user}
        onNavigate={navigate}
        onLogout={() => void logout()}
      />
      <section className="workspace">
        <header className={`topbar${mobileNavOpen ? ' menu-open' : ''}`}>
          <div className="topbar-row">
            <Image src="/logo-dai-hoc-fpt.webp" width={1200} height={468} alt="FPT Education and FPT University" className="topbar-logo" />
            <div className="topbar-crumbs"><span className="crumb">{workspace?.code ?? activeGroup}</span><span className="crumb-sep">/</span><strong>{workspaceLabel}</strong></div>
            <button className="mobile-nav-toggle" type="button" aria-label={mobileNavOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'} aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen((value) => !value)}>{mobileNavOpen ? <LuX aria-hidden="true" /> : <LuMenu aria-hidden="true" />}</button>
          </div>
          <MobileNav
            open={mobileNavOpen}
            sections={navSections}
            activeTab={view ?? activeTab}
            user={user}
            onNavigate={navigate}
            onClose={closeMobileNav}
            onLogout={() => void logout()}
          />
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
            <OverviewBoard
              sessions={sessions}
              terms={terms}
              canOperate={canOperateExams(user.role)}
              isProctor={user.role === 'PROCTOR'}
              onOpenSession={openSession}
              onCreateSession={() => openCreateSession()}
              onManageTerms={termId => openTerm(termId, 'waves')}
              onCreateInWave={(termId, waveId) => { applyDraftPlacement(termId, waveId); setCreateMode('allocate'); setCreateStep(0); setCreateStepDirection('forward'); setError(''); setCreateOpen(true); }}
              onViewSessions={() => setActiveTab('sessions')}
            />
          ) : null}

          {activeTab === 'sessions' ? (
            <>
              <section className="page-heading session-page-heading">
                <div><p className="eyebrow">ĐIỀU HÀNH KỲ THI</p><h1>{sessionDetailOpen ? 'Chi tiết phiên thi' : 'Phiên thi'}</h1><p className="muted">{sessionDetailOpen && selected ? `${selected.name} · ${selected.code} · ${selected.subject}` : tabMeta.sessions.description}</p></div>
                <div className="heading-actions">{sessionDetailOpen ? <button className="button secondary" type="button" onClick={() => setSessionDetailOpen(false)}><LuArrowLeft aria-hidden="true" />Quay lại danh sách</button> : <><div className="heading-count session-total"><strong>{sessions.length}</strong><span>phiên thi</span></div>{canOperateExams(user.role) ? <button className="button primary" type="button" onClick={() => openCreateSession()}><LuPlus aria-hidden="true" />Tạo phiên thi</button> : <button className="button secondary" type="button" disabled={busy} onClick={() => void load()}><LuRefreshCw aria-hidden="true" />Làm mới</button>}</>}</div>
              </section>
              {!sessionDetailOpen && <SessionBrowser onCalendarCreate={canOperateExams(user.role) && !busy ? createFromCalendar : undefined} controls={sessionControls} sessions={sessions} terms={terms}
                selectedId={selected?.id} clientNow={clientNow} mockMode={mockMode} openSession={openSession}
                emptyState={<SessionsEmptyState canOperate={canOperateExams(user.role)} busy={busy} onCreate={() => openCreateSession()} onManageTerms={() => openTerm()} onRefresh={() => void load()} />} />}
                {sessionDetailOpen && selected ? <section key={`session-detail-${selected.id}`} className="panel detail-panel" aria-label={`Chi tiết ca ${selected.code}`}>
                  <div className="detail-head"><div><h2>{selected.name}</h2><p className="muted">{selected.code} · {selected.subject}</p></div><div className="detail-head-side">
                    <div className={`detail-status-card ${selected.status.toLowerCase()}`} aria-label={`Trạng thái: ${statusLabel[selected.status] ?? selected.status}`}><span className="detail-status-indicator" /><strong>{statusLabel[selected.status] ?? selected.status}</strong></div>
                  </div></div>
                  <div className="detail-tabs" role="tablist" aria-label="Thông tin ca thi">
                    <button id="detail-tab-config" className={detailTab === 'config' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'config'} aria-controls="detail-panel-config" onClick={() => setDetailTab('config')}>Cấu hình ca thi</button>
                    <button id="detail-tab-students" className={studentsTabActive ? 'active' : ''} type="button" role="tab" aria-selected={studentsTabActive} aria-controls="detail-panel-students" onClick={() => setDetailTab('students')}>Sinh viên<span className="detail-tab-count">{selected.candidates.length}</span></button>
                    <button id="detail-tab-proctors" className={detailTab === 'proctors' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'proctors'} aria-controls="detail-panel-proctors" onClick={() => setDetailTab('proctors')}>Giám thị<span className="detail-tab-count">{selected.proctors.length}</span></button>
                    {!isProctor ? <button id="detail-tab-progress" className={detailTab === 'progress' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'progress'} aria-controls="detail-panel-progress" onClick={() => setDetailTab('progress')}>Theo dõi bài làm</button> : null}
                    <button id="detail-tab-logs" className={detailTab === 'logs' ? 'active' : ''} type="button" role="tab" aria-selected={detailTab === 'logs'} aria-controls="detail-panel-logs" onClick={() => setDetailTab('logs')}>Nhật ký trực tiếp</button>
                  </div>
                  <div key={detailTab} className="detail-tab-content">
                  {detailTab === 'config' ? <div id="detail-panel-config" className="detail-tab-panel" role="tabpanel" aria-labelledby="detail-tab-config">
                  <div className="detail-facts"><div><small>THỜI GIAN</small><strong>{dateLabel(selected.startsAt)} – {new Date(selected.endsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</strong></div><div><small>MÃ ĐỀ</small><strong>{selected.examCode || 'Chưa có mã đề'}</strong></div><div className="detail-facts-actions">
                    {canOperateExams(user.role) && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') ? <>
                      {selected.status === 'DRAFT' ? <button className="button primary" disabled={busy || !selectedScheduleValid} title={!selectedScheduleValid ? 'Lịch ca không hợp lệ; hãy chỉnh sửa trước khi lên lịch' : 'Đưa lên lịch'} onClick={() => void updateStatus('SCHEDULED')}>Đưa lên lịch</button> : <button className="button primary session-action-button" disabled={busy || !selectedStartAllowed || selected.candidates.length === 0} title={selected.candidates.length === 0 ? 'Thêm ít nhất một thí sinh vào ca trước khi bắt đầu' : !selectedScheduleValid ? 'Lịch ca không hợp lệ; hãy chỉnh sửa trước khi bắt đầu' : !selectedStartAllowed ? 'Chỉ bắt đầu trong khoảng giờ đã lên lịch' : 'Bắt đầu ca thi'} onClick={() => void updateStatus('IN_PROGRESS')}>Bắt đầu ca</button>}
                      <button className="button danger-quiet" disabled={busy} title="Hủy ca thi" onClick={() => void updateStatus('CANCELLED')}>Hủy ca</button>
                    </> : null}
                    {canOperateExams(user.role) && selected.status === 'IN_PROGRESS' ? <button className="button primary session-action-button" disabled={busy} title="Kết thúc ca thi" onClick={() => void updateStatus('COMPLETED')}>Kết thúc ca</button> : null}
                  </div></div>
                  {canOperateExams(user.role) ? <div className={`exam-import-panel ${selected.examRevisionNo ? 'is-loaded' : 'is-empty'}`}>
                    <div className="exam-import-copy"><strong><i aria-hidden="true" />{selectedUsesExamBank ? 'Kho đề của môn' : selected.examRevisionNo ? 'Đề đã nạp thành công' : 'Chưa nạp đề'}</strong>{selectedUsesExamBank && ['DRAFT', 'SCHEDULED'].includes(selected.status)
                      ? <span>Phiên tự lấy đề từ kho của môn trong đợt khi mở ca.</span>
                      : selected.examRevisionNo ? <span>{selected.formSourceId} · Phiên bản {selected.examRevisionNo}</span>
                      : selectedUsesExamBank ? <span>Đối chiếu đề theo ca tại Kho đề của môn {selected.subjectCode ?? selected.subject} trong đợt {selected.wave?.code}.</span>
                      : ['DRAFT', 'SCHEDULED'].includes(selected.status) ? <span>Nhập mã nguồn đề rồi lưu để bắt đầu nạp.</span>
                      : <span>Không có thông tin phiên bản đề của ca này.</span>}</div>
                    <div className="exam-import-actions">
                      {selectedUsesExamBank && selected.termId && selected.waveId && !selected.examRevisionNo &&
                        <Button type="button" variant="secondary" onClick={() => openTerm(selected.termId!, 'waves', selected.waveId!)}>Mở cấu hình đợt</Button>}
                      {selected.examRevisionNo ? <Link className="button secondary" href={`/sessions/${selected.id}/exam`}>Xem đề đã nạp</Link> : null}
                      {!selectedUsesExamBank && ['DRAFT', 'SCHEDULED'].includes(selected.status) ? <button className="button secondary" type="button" disabled={busy || !selected.formSourceId} title={!selected.formSourceId ? 'Nhập và lưu mã nguồn đề trước khi tải' : 'Tải và ghim đề từ kho'} onClick={() => void importExamPackage()}>{importingExam ? 'Đang tải đề…' : selected.examRevisionNo ? 'Tải bản duyệt mới' : 'Tải đề từ kho'}</button> : null}
                    </div>
                  </div> : null}
                  {canOperateExams(user.role) && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') ? <form key={selected.id} className="form-grid edit-form" onSubmit={(event) => void updateSession(event)}>
                    <div className="edit-form-heading"><strong>Thông tin cấu hình</strong><small>Cập nhật thông tin và thời gian của ca thi.</small></div>
                    <div className="edit-form-fields">
                      <label>Mã phiên<input name="code" required defaultValue={selected.code} /></label><label>Tên kỳ thi<input name="name" required defaultValue={selected.name} /></label>
                      <label>Môn thi<input name="subject" required defaultValue={selected.subject} /></label><label>M&#227; &#273;&#7873;<input name="examCode" required defaultValue={selected.examCode ?? ''} autoComplete="off" /><small>G&#7907;i &#253; theo ng&#224;y thi; c&#243; th&#7875; s&#7917;a. K&#7923;, &#273;&#7907;t v&#224; ng&#224;y ph&#7843;i kh&#7899;p.</small></label>
                      {!selectedUsesExamBank && <label>Mã nguồn đề<FormSourceAutocomplete name="formSourceId" defaultValue={selected.formSourceId ?? ''} placeholder="Mã đề, môn hoặc tên đề public…" /></label>}
                      <label>Bắt đầu<input name="startsAt" type="datetime-local" required defaultValue={localDateTime(new Date(selected.startsAt))} /></label><label>Kết thúc<input name="endsAt" type="datetime-local" required defaultValue={localDateTime(new Date(selected.endsAt))} /></label>

                      <label>Gia h&#7841;n t&#7843;i audio (gi&#226;y)<input name="lateUploadGraceSeconds" type="number" min={0} max={3600} step={30} defaultValue={selected.lateUploadGraceSeconds ?? 0} /><small>M&#225;y ch&#7911; gi&#7899;i h&#7841;n t&#7889;i &#273;a b&#7857;ng 10% th&#7901;i l&#432;&#7907;ng ca thi.</small></label>
                    </div>
                    <div className="form-end"><button className="button secondary" disabled={busy}>Lưu thay đổi</button></div>
                  </form> : null}

                  </div> : null}
                  {studentsTabActive || detailTab === 'proctors' ? <div className="detail-participants detail-participants-single">
                  {studentsTabActive ? <section className="participant-section candidate-section">
                   <div className="roster-head participant-head"><div className="participant-heading"><span className="participant-icon"><LuUsers aria-hidden="true" /></span><div><h3>{isProctor ? 'Sinh viên & bài làm' : 'Điểm danh thí sinh'}</h3><span>{isProctor ? 'Điểm danh, tiến độ và bài làm của thí sinh' : 'Danh sách dự thi của ca'}</span></div></div><span className="participant-count">{selected.candidates.length} sinh viên</span></div>
                  {isProctor ? <div className="cand-card proctor-roster-card">
                    <div className="proctor-roster-tools">
                      {hasProgressSnapshot && !progressError ? <div className="progress-summary" aria-label="Tổng quan tiến độ">
                        <div className="progress-summary-item"><span className="progress-summary-dot not-started" /><span>Chưa vào thi</span><strong>{progressCounts.NOT_STARTED}</strong></div>
                        <div className="progress-summary-item"><span className="progress-summary-dot in-progress" /><span>Đang làm bài</span><strong>{progressCounts.IN_PROGRESS}</strong></div>
                        <div className="progress-summary-item"><span className="progress-summary-dot submitted" /><span>Đã nộp</span><strong>{progressCounts.SUBMITTED}</strong></div>
                        <div className="progress-summary-item"><span className="progress-summary-dot locked" /><span>Đã khóa</span><strong>{progressCounts.LOCKED}</strong></div>
                      </div> : <span className="proctor-roster-loading">Đang tải trạng thái sinh viên…</span>}
                      <div className="progress-monitor-tools"><span className={`progress-connection ${progressConnection}`}><i aria-hidden="true" />{selected.status === 'IN_PROGRESS' ? progressConnection === 'live' ? `Trực tiếp · ${candidateProgress?.sessionId === selected.id ? dateLabel(candidateProgress.refreshedAt) : 'đang tải...'}` : progressConnection === 'reconnecting' ? 'Đang kết nối lại...' : progressConnection === 'disconnected' ? 'Mất kết nối' : 'Đang kết nối...' : candidateProgress?.sessionId === selected.id ? `Dữ liệu · ${dateLabel(candidateProgress.refreshedAt)}` : 'Đang tải dữ liệu...'}</span><button className="button secondary" type="button" onClick={() => setProgressRefreshKey((value) => value + 1)}><LuRefreshCw aria-hidden="true" />{selected.status === 'IN_PROGRESS' ? 'Kết nối lại' : 'Làm mới'}</button></div>
                    </div>
                    {progressErrorLabel ? <div className="progress-error" role="alert">{progressErrorLabel}</div> : null}
                    <div className="cand-toolbar">
                      <label className="cand-search"><LuSearch aria-hidden="true" /><span className="sr-only">Tìm thí sinh</span><input type="search" value={monitorSearch} onChange={(event) => { setMonitorSearch(event.target.value); setProgressPage(1); }} placeholder="Tìm theo tên hoặc MSSV" />{monitorSearch ? <button className="cand-search-clear" type="button" aria-label="Xóa tìm kiếm" onClick={() => { setMonitorSearch(''); setProgressPage(1); }}><LuX aria-hidden="true" /></button> : null}</label>
                      <div className="cand-filters" role="group" aria-label="Lọc theo trạng thái bài thi">
                        <button className={`cand-filter all ${monitorFilter === 'all' ? 'active' : ''}`} type="button" aria-pressed={monitorFilter === 'all'} onClick={() => { setMonitorFilter('all'); setProgressPage(1); }}>Tất cả<strong>{currentProgressCandidates.length}</strong></button>
                        <button className={`cand-filter not-started ${monitorFilter === 'NOT_STARTED' ? 'active' : ''}`} type="button" aria-pressed={monitorFilter === 'NOT_STARTED'} onClick={() => { setMonitorFilter('NOT_STARTED'); setProgressPage(1); }}><i aria-hidden="true" />Chưa vào<strong>{progressCounts.NOT_STARTED}</strong></button>
                        <button className={`cand-filter in-progress ${monitorFilter === 'IN_PROGRESS' ? 'active' : ''}`} type="button" aria-pressed={monitorFilter === 'IN_PROGRESS'} onClick={() => { setMonitorFilter('IN_PROGRESS'); setProgressPage(1); }}><i aria-hidden="true" />Đang làm<strong>{progressCounts.IN_PROGRESS}</strong></button>
                        <button className={`cand-filter submitted ${monitorFilter === 'SUBMITTED' ? 'active' : ''}`} type="button" aria-pressed={monitorFilter === 'SUBMITTED'} onClick={() => { setMonitorFilter('SUBMITTED'); setProgressPage(1); }}><i aria-hidden="true" />Đã nộp<strong>{progressCounts.SUBMITTED}</strong></button>
                        <button className={`cand-filter locked ${monitorFilter === 'LOCKED' ? 'active' : ''}`} type="button" aria-pressed={monitorFilter === 'LOCKED'} onClick={() => { setMonitorFilter('LOCKED'); setProgressPage(1); }}><i aria-hidden="true" />Đã khóa<strong>{progressCounts.LOCKED}</strong></button>
                      </div>
                    </div>
                    {visibleProgressCandidates.length ? <div className="progress-table-wrap"><table className={`progress-table proctor-roster-table${selected.status === 'IN_PROGRESS' ? ' live' : ''}`}><colgroup><col className="progress-col-index" /><col className="proctor-col-name" /><col className="proctor-col-attendance" /><col className="proctor-col-status" /><col className="proctor-col-started" />{selected.status === 'IN_PROGRESS' ? <col className="proctor-col-action" /> : null}</colgroup><thead><tr><th>STT</th><th>Sinh viên</th><th>Điểm danh</th><th>Trạng thái bài thi</th><th>Bắt đầu</th>{selected.status === 'IN_PROGRESS' ? <th>Thao tác</th> : null}</tr></thead><tbody>{visibleProgressCandidates.map((candidate, index) => {
                      const attendance = candidate.attendanceStatus ?? 'PENDING';
                      const avatarTone = ['green', 'blue', 'amber', 'plum'][[...candidate.fullName].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4];
                      const violationCount = candidate.violationCount ?? 0;
                      const submissionId = candidate.submissionId;
                      const lockedForReentry = candidate.submissionStatus === 'OPEN' && (candidate.connectionStatus === 'OFFLINE' || candidate.connectionStatus === 'UNKNOWN');
                      const moderationAction = !hasPermission(user.role, 'moderateExam') ? null : candidate.lock ? 'unlock' : selected.status === 'IN_PROGRESS' && candidate.studentId && lockedForReentry ? (candidate.reentryPending ? 'pending' : 'reenter') : selected.status === 'IN_PROGRESS' && candidate.studentId && candidate.examStatus === 'IN_PROGRESS' ? 'lock' : null;
                      const lockTooltip = candidate.lock ? `Lý do: ${candidate.lock.reason}${candidate.lock.lockedByName || candidate.lock.lockedBy ? ` · Khóa bởi: ${candidate.lock.lockedByName ?? candidate.lock.lockedBy}` : ''}${candidate.lock.lockedAt ? ` · ${dateLabel(candidate.lock.lockedAt)}` : ''}` : undefined;
                      return <tr key={candidate.id}>
                        <td className="progress-index">{String((currentProgressPage - 1) * progressPageSize + index + 1).padStart(2, '0')}</td>
                        <td><button className="cand-student cand-student-link" type="button" title="Xem lượt dự thi" onClick={() => {
                          if (submissionId) setMonitorSubmissionId(submissionId);
                          else setAnswerCandidate({ sessionId: selected.id, candidateId: candidate.id, name: candidate.fullName });
                        }}><span className={`cand-avatar ${avatarTone}`}>{candidate.fullName.trim().slice(0, 1).toUpperCase()}</span><span className="cand-identity"><strong>{candidate.fullName}</strong><small>{candidate.studentId ? studentById.get(candidate.studentId)?.username ?? candidate.candidateRef : candidate.candidateRef}</small></span></button></td>
                        <td><div className="cand-attendance-cell"><div className="cand-attendance-line"><span className={`cand-status ${attendance.toLowerCase()}`} title={candidate.attendanceUpdatedAt ? `Cập nhật ${dateLabel(candidate.attendanceUpdatedAt)}` : undefined}><i aria-hidden="true" />{attendance === 'PRESENT' ? 'Có mặt' : attendance === 'ABSENT' ? 'Vắng mặt' : 'Chưa điểm danh'}</span>{canEditAttendance ? <span className="cand-attendance-actions">{attendance !== 'PRESENT' ? <button className="present" type="button" disabled={busy} onClick={() => void updateAttendance(candidate.id, 'PRESENT')}><LuCheck aria-hidden="true" />Có mặt</button> : null}{attendance !== 'ABSENT' ? <button className="absent" type="button" disabled={busy} onClick={() => void updateAttendance(candidate.id, 'ABSENT')}><LuX aria-hidden="true" />Vắng</button> : null}</span> : null}</div>{candidate.attendanceUpdatedAt ? <small className="cand-updated">Cập nhật {dateLabel(candidate.attendanceUpdatedAt)}</small> : null}</div></td>
                        <td><div className="progress-status-stack"><span className={`progress-status ${candidate.examStatus.toLowerCase()}`} title={candidate.examStatus === 'LOCKED' ? lockTooltip : undefined}>{candidate.examStatus === 'SUBMITTED' ? 'Đã nộp' : candidate.examStatus === 'LOCKED' ? 'Đã khóa' : candidate.examStatus === 'IN_PROGRESS' ? 'Đang làm bài' : 'Chưa vào thi'}</span>{candidate.connectionStatus !== 'NOT_APPLICABLE' ? <small className={`progress-connection-status ${candidate.connectionStatus.toLowerCase()}`}>{candidate.connectionStatus === 'ONLINE' ? 'Trực tuyến' : candidate.connectionStatus === 'OFFLINE' ? 'Mất kết nối' : 'Đang xác định'}</small> : null}{candidate.lock && candidate.examStatus !== 'LOCKED' ? <span className="progress-lock-badge" title={lockTooltip}><LuLock aria-hidden="true" />Đã khóa</span> : null}{violationCount > 0 ? <small className="progress-violation-count">Vi phạm: {violationCount}</small> : null}</div></td>
                        <td>{candidate.startedAt ? dateLabel(candidate.startedAt) : <span className="table-muted">—</span>}</td>
                        {selected.status === 'IN_PROGRESS' ? <td className="progress-reentry-cell"><div className="progress-action-stack">
                          {moderationAction === 'unlock' ? <button className="button secondary progress-reentry-button progress-unlock-button" type="button" title="Mở khóa máy" disabled={busy} onClick={() => openLockDialog(candidate, 'unlock')}><LuLockOpen aria-hidden="true" />Mở khóa</button> : moderationAction === 'reenter' ? <button className="button secondary progress-reentry-button" type="button" title="Cho vào lại" disabled={busy} onClick={() => openReentryDialog(candidate)}><LuRotateCcw aria-hidden="true" />Vào lại</button> : moderationAction === 'pending' ? <small className="progress-reentry-approved" title={candidate.reentryReason ?? undefined}>Đã duyệt · Chờ vào lại</small> : moderationAction === 'lock' ? <button className="button secondary progress-reentry-button progress-lock-button" type="button" title="Khóa máy" disabled={busy} onClick={() => openLockDialog(candidate, 'lock')}><LuLock aria-hidden="true" />Khóa</button> : <span className="table-muted">—</span>}
                        </div></td> : null}
                      </tr>;
                    })}</tbody></table>
                    {progressPageCount > 1 ? <div className="session-table-pagination progress-pagination">
                      <span className="session-pagination-summary">Hiển thị <strong>{firstVisibleProgress}–{lastVisibleProgress}</strong> trong <strong>{monitorCandidates.length}</strong> sinh viên</span>
                      <div className="session-pagination-controls"><button type="button" disabled={currentProgressPage <= 1} aria-label="Trang trước" onClick={() => setProgressPage(currentProgressPage - 1)}>Trước</button><span>Trang <strong>{currentProgressPage}</strong> / {progressPageCount}</span><button type="button" disabled={currentProgressPage >= progressPageCount} aria-label="Trang sau" onClick={() => setProgressPage(currentProgressPage + 1)}>Sau</button></div>
                      <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số sinh viên mỗi trang" value={String(progressPageSize)} onChange={(value) => { setProgressPageSize(Number(value)); setProgressPage(1); }} options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))} placeholder="10" /></label>
                    </div> : null}</div>
                    : currentProgressCandidates.length ? <div className="cand-empty"><LuSearch aria-hidden="true" /><strong>Không tìm thấy thí sinh phù hợp</strong><span>Thử tìm bằng tên hoặc mã sinh viên khác, hoặc đổi bộ lọc trạng thái bài thi.</span>{monitorSearch || monitorFilter !== 'all' ? <button className="button secondary compact" type="button" onClick={() => { setMonitorSearch(''); setMonitorFilter('all'); setProgressPage(1); }}><LuX aria-hidden="true" />Xóa bộ lọc</button> : null}</div>
                    : <div className="progress-empty"><LuUsers aria-hidden="true" /><strong>{hasProgressSnapshot ? 'Ca thi chưa có sinh viên' : 'Đang tải trạng thái sinh viên'}</strong><span>{hasProgressSnapshot ? 'Danh sách dự thi sẽ hiển thị tại đây khi được thêm vào ca.' : 'Dữ liệu sẽ xuất hiện ngay khi tải xong.'}</span></div>}
                    {monitorSubmissionId ? <SubmissionDrawer submissionId={monitorSubmissionId} onClose={() => setMonitorSubmissionId('')} /> : null}
                  </div> : <>
                  <div className="cand-card">
                  {canEditRoster ? (
                    <form key={`roster-add-${selected.id}`} className="form-grid roster-form" onSubmit={(event) => void addCandidate(event)}>
                      <div className="roster-student-field"><StudentCombobox students={availableStudents} value={candidateStudentId} onChange={setCandidateStudentId} /></div>
                      <div className="form-end"><button className="button secondary" disabled={busy}><LuPlus aria-hidden="true" />Thêm thí sinh</button></div>
                      <p className="cand-add-hint"><LuUserRoundPlus aria-hidden="true" />Chỉ tài khoản đang hoạt động và chưa có trong ca mới hiển thị ở đây.</p>
                    </form>
                  ) : null}
                  {selected.candidates.length ? <>
                  <div className="cand-toolbar">
                    <label className="cand-search"><LuSearch aria-hidden="true" /><span className="sr-only">Tìm thí sinh</span><input type="search" value={candidateSearch} onChange={(event) => { setCandidateSearch(event.target.value); setCandidatePage(1); }} placeholder="Tìm theo tên hoặc MSSV" />{candidateSearch ? <button className="cand-search-clear" type="button" aria-label="Xóa tìm kiếm" onClick={() => { setCandidateSearch(''); setCandidatePage(1); }}><LuX aria-hidden="true" /></button> : null}</label>
                    <div className="cand-filters" role="group" aria-label="Lọc theo trạng thái điểm danh">
                      <button className={`cand-filter all ${candidateStatusFilter === 'all' ? 'active' : ''}`} type="button" aria-pressed={candidateStatusFilter === 'all'} onClick={() => { setCandidateStatusFilter('all'); setCandidatePage(1); }}>Tất cả<strong>{selected.candidates.length}</strong></button>
                      <button className={`cand-filter pending ${candidateStatusFilter === 'PENDING' ? 'active' : ''}`} type="button" aria-pressed={candidateStatusFilter === 'PENDING'} onClick={() => { setCandidateStatusFilter('PENDING'); setCandidatePage(1); }}><i aria-hidden="true" />Chờ<strong>{attendanceSummary.pending}</strong></button>
                      <button className={`cand-filter present ${candidateStatusFilter === 'PRESENT' ? 'active' : ''}`} type="button" aria-pressed={candidateStatusFilter === 'PRESENT'} onClick={() => { setCandidateStatusFilter('PRESENT'); setCandidatePage(1); }}><i aria-hidden="true" />Có mặt<strong>{attendanceSummary.present}</strong></button>
                      <button className={`cand-filter absent ${candidateStatusFilter === 'ABSENT' ? 'active' : ''}`} type="button" aria-pressed={candidateStatusFilter === 'ABSENT'} onClick={() => { setCandidateStatusFilter('ABSENT'); setCandidatePage(1); }}><i aria-hidden="true" />Vắng<strong>{attendanceSummary.absent}</strong></button>
                    </div>
                  </div>
                  {visibleCandidates.length ? <div className="cand-table-wrap"><table className="cand-table"><thead><tr><th className="cand-col-index">STT</th><th>Sinh viên</th><th>Điểm danh</th>{canViewSubmissions ? <th>Bài làm</th> : null}{canEditRoster ? <th className="cand-col-actions">Thao tác</th> : null}</tr></thead><tbody>{visibleCandidates.map((candidate, index) => {
                    const linkedStudent = candidate.studentId ? studentById.get(candidate.studentId) : undefined;
                    const attendance = candidate.attendanceStatus ?? 'PENDING';
                    const avatarTone = ['green', 'blue', 'amber', 'plum'][[...candidate.fullName].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4];
                    return <tr key={candidate.id}>
                      <td className="cand-index">{String((currentCandidatePage - 1) * candidatePageSize + index + 1).padStart(2, '0')}</td>
                      <td><div className="cand-student"><span className={`cand-avatar ${avatarTone}`}>{candidate.fullName.trim().slice(0, 1).toUpperCase()}</span><span className="cand-identity"><strong>{candidate.fullName}</strong><small>{candidate.studentId ? linkedStudent?.username ?? candidate.candidateRef : candidate.candidateRef}</small></span></div></td>
                      <td><div className="cand-attendance-cell">
                        <div className="cand-attendance-line">
                          <span className={`cand-status ${attendance.toLowerCase()}`} title={candidate.attendanceUpdatedAt ? `Cập nhật ${dateLabel(candidate.attendanceUpdatedAt)}` : undefined}><i aria-hidden="true" />{attendance === 'PRESENT' ? 'Có mặt' : attendance === 'ABSENT' ? 'Vắng mặt' : 'Chưa điểm danh'}</span>
                          {canEditAttendance ? <span className="cand-attendance-actions">
                            {attendance !== 'PRESENT' ? <button className="present" type="button" disabled={busy} onClick={() => void updateAttendance(candidate.id, 'PRESENT')}><LuCheck aria-hidden="true" />Có mặt</button> : null}
                            {attendance !== 'ABSENT' ? <button className="absent" type="button" disabled={busy} onClick={() => void updateAttendance(candidate.id, 'ABSENT')}><LuX aria-hidden="true" />Vắng</button> : null}
                          </span> : null}
                        </div>
                        {candidate.attendanceUpdatedAt ? <small className="cand-updated">Cập nhật {dateLabel(candidate.attendanceUpdatedAt)}</small> : null}
                      </div></td>
                      {canViewSubmissions ? <td><button className="cand-answer" type="button" onClick={() => setAnswerCandidate({ sessionId: selected.id, candidateId: candidate.id, name: candidate.fullName })}><LuClipboardList aria-hidden="true" />Xem lượt dự thi</button></td> : null}
                      {canEditRoster ? <td className="cand-actions"><button className="cand-remove" type="button" disabled={busy} aria-label={`Xóa ${candidate.fullName} khỏi ca thi`} title="Xóa khỏi ca thi" onClick={() => void removeCandidate(candidate.id)}><LuTrash2 aria-hidden="true" /></button></td> : null}
                    </tr>;
                  })}</tbody></table></div> : <div className="cand-empty"><LuSearch aria-hidden="true" /><strong>Không tìm thấy thí sinh phù hợp</strong><span>Thử tìm bằng tên hoặc mã sinh viên khác, hoặc đổi bộ lọc điểm danh.</span>{candidateSearch || candidateStatusFilter !== 'all' ? <button className="button secondary compact" type="button" onClick={() => { setCandidateSearch(''); setCandidateStatusFilter('all'); setCandidatePage(1); }}><LuX aria-hidden="true" />Xóa bộ lọc</button> : null}</div>}
                  {candidatePageCount > 1 ? <div className="session-table-pagination cand-pagination">
                    <span className="session-pagination-summary">Hiển thị <strong>{firstVisibleCandidate}–{lastVisibleCandidate}</strong> trong <strong>{detailCandidateCount}</strong> sinh viên</span>
                    <div className="session-pagination-controls"><button type="button" disabled={currentCandidatePage <= 1} aria-label="Trang trước" onClick={() => setCandidatePage(currentCandidatePage - 1)}>Trước</button><span>Trang <strong>{currentCandidatePage}</strong> / {candidatePageCount}</span><button type="button" disabled={currentCandidatePage >= candidatePageCount} aria-label="Trang sau" onClick={() => setCandidatePage(currentCandidatePage + 1)}>Sau</button></div>
                    <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số sinh viên mỗi trang" value={String(candidatePageSize)} onChange={(value) => { setCandidatePageSize(Number(value)); setCandidatePage(1); }} options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))} placeholder="10" /></label>
                  </div> : null}</> : <div className="cand-empty"><LuUsers aria-hidden="true" /><strong>Chưa có thí sinh trong ca này</strong><span>{canEditRoster ? 'Chọn sinh viên ở phía trên để bắt đầu thêm vào danh sách.' : 'Danh sách dự thi sẽ hiển thị tại đây khi được thêm vào ca.'}</span></div>}
                  </div>
                  </>}
                  </section> : null}
                  {detailTab === 'proctors' ? <section className="participant-section proctor-section">
                    <div className="roster-head participant-head"><div className="participant-heading"><span className="participant-icon proctor"><LuUserCheck aria-hidden="true" /></span><div><h3>Giám thị</h3><span>Nhân sự được phân công vào ca</span></div></div><span className="participant-count">{selected.proctors.length} giám thị</span></div>
                    {canOperateExams(user.role) && ['DRAFT', 'SCHEDULED', 'COMPLETED'].includes(selected.status) && availableProctors.length ? <form className="inline-form assign-form" onSubmit={(event) => void assignProctor(event)}><DropdownSelect className="assign-form-dropdown" name="userId" required value={assignedProctorId} onChange={setAssignedProctorId} options={availableProctors.map((proctor) => ({ value: proctor.id, label: proctor.fullName, secondaryLabel: proctor.email, searchText: `${proctor.fullName} ${proctor.email}` }))} placeholder="Chọn giám thị" ariaLabel="Chọn giám thị" searchable searchPlaceholder="Tìm giám thị..." /><button className="button secondary" disabled={busy}><LuPlus aria-hidden="true" />Phân công</button><span className="assign-hint">Chỉ giám thị đang hoạt động và chưa có trong ca mới hiển thị.</span></form> : null}
                    {selected.proctors.length ? <div className="proctor-list">{selected.proctors.map((proctor) => <div className="proctor-chip" key={proctor.id}><span className="avatar small">{proctor.fullName.slice(0, 1)}</span><span><strong>{proctor.fullName}</strong><small>{proctor.email}</small></span>{canOperateExams(user.role) && ['DRAFT', 'SCHEDULED', 'COMPLETED'].includes(selected.status) ? <button className="remove-assignment" type="button" aria-label={`Bỏ phân công ${proctor.fullName}`} onClick={() => void removeProctor(proctor.id)}><LuX aria-hidden="true" /></button> : null}</div>)}</div> : <div className="participant-empty"><LuUserCheck aria-hidden="true" /><span>Chưa phân công giám thị</span><small>Giám thị được phân công sẽ hiển thị tại đây.</small></div>}
                  </section> : null}
                  </div> : null}
                  {detailTab === 'progress' && !isProctor ? <section id="detail-panel-progress" className="progress-monitor" role="tabpanel" aria-labelledby="detail-tab-progress">
                    <div className="progress-monitor-head">
                      <div><h3>Tiến độ sinh viên</h3><p>{selected.status === 'IN_PROGRESS' ? 'Trạng thái bài thi được cập nhật trực tiếp khi có thay đổi.' : 'Trạng thái sinh viên được lưu từ lần cập nhật gần nhất của ca thi.'}</p></div>
                      <div className="progress-monitor-tools"><span className={`progress-connection ${progressConnection}`}><i aria-hidden="true" />{selected.status === 'IN_PROGRESS' ? progressConnection === 'live' ? `Trực tiếp · ${candidateProgress?.sessionId === selected.id ? dateLabel(candidateProgress.refreshedAt) : 'đang tải...'}` : progressConnection === 'reconnecting' ? 'Đang kết nối lại...' : progressConnection === 'disconnected' ? 'Mất kết nối' : 'Đang kết nối...' : candidateProgress?.sessionId === selected.id ? `Dữ liệu · ${dateLabel(candidateProgress.refreshedAt)}` : 'Đang tải dữ liệu...'}</span><button className="button secondary" type="button" onClick={() => setProgressRefreshKey((value) => value + 1)}><LuRefreshCw aria-hidden="true" />{selected.status === 'IN_PROGRESS' ? 'Kết nối lại' : 'Làm mới'}</button></div>
                    </div>
                    {hasProgressSnapshot && !progressError ? <div className="progress-summary" aria-label="Tổng quan tiến độ">
                      <div className="progress-summary-item"><span className="progress-summary-dot not-started" /><span>Chưa vào thi</span><strong>{progressCounts.NOT_STARTED}</strong></div>
                      <div className="progress-summary-item"><span className="progress-summary-dot in-progress" /><span>Đang làm bài</span><strong>{progressCounts.IN_PROGRESS}</strong></div>
                      <div className="progress-summary-item"><span className="progress-summary-dot submitted" /><span>Đã nộp</span><strong>{progressCounts.SUBMITTED}</strong></div>
                      <div className="progress-summary-item"><span className="progress-summary-dot locked" /><span>Đã khóa</span><strong>{progressCounts.LOCKED}</strong></div>
                    </div> : null}
                    {progressErrorLabel ? <div className="progress-error" role="alert">{progressErrorLabel}</div> : null}
                     {currentProgressCandidates.length ? <><div className="progress-table-card"><div className="progress-table-wrap"><table className="progress-table"><colgroup><col className="progress-col-index" /><col className="progress-col-name" /><col className="progress-col-status" /><col className="progress-col-started" /><col className="progress-col-action" /></colgroup><thead><tr><th>STT</th><th>Họ và tên</th><th>Trạng thái bài thi</th><th>Bắt đầu</th><th>Thao tác</th></tr></thead><tbody>{visibleProgressCandidates.map((candidate, index) => {
                      const violationCount = candidate.violationCount ?? 0;
                      const submissionId = candidate.submissionId;
                      const canModerate = hasPermission(user.role, 'moderateExam');
                      const lockedForReentry = candidate.submissionStatus === 'OPEN' && (candidate.connectionStatus === 'OFFLINE' || candidate.connectionStatus === 'UNKNOWN');
                      const moderationAction = !canModerate ? null : candidate.lock ? 'unlock' : selected.status === 'IN_PROGRESS' && candidate.studentId && lockedForReentry ? (candidate.reentryPending ? 'pending' : 'reenter') : selected.status === 'IN_PROGRESS' && candidate.studentId && candidate.examStatus === 'IN_PROGRESS' ? 'lock' : null;
                      const lockTooltip = candidate.lock ? `Lý do: ${candidate.lock.reason}${candidate.lock.lockedByName || candidate.lock.lockedBy ? ` · Khóa bởi: ${candidate.lock.lockedByName ?? candidate.lock.lockedBy}` : ''}${candidate.lock.lockedAt ? ` · ${dateLabel(candidate.lock.lockedAt)}` : ''}` : undefined;
                      return <tr key={candidate.id}>
                      <td className="progress-index">{String((currentProgressPage - 1) * progressPageSize + index + 1).padStart(2, '0')}</td>
                      <td><div className="progress-student"><strong>{candidate.fullName}</strong><small>{candidate.studentId ? studentById.get(candidate.studentId)?.username ?? candidate.candidateRef : candidate.candidateRef}</small></div></td>
                      <td><div className="progress-status-stack"><span className={`progress-status ${candidate.examStatus.toLowerCase()}`} title={candidate.examStatus === 'LOCKED' ? lockTooltip : undefined}>{candidate.examStatus === 'SUBMITTED' ? 'Đã nộp' : candidate.examStatus === 'LOCKED' ? 'Đã khóa' : candidate.examStatus === 'IN_PROGRESS' ? 'Đang làm bài' : 'Chưa vào thi'}</span>{candidate.connectionStatus !== 'NOT_APPLICABLE' ? <small className={`progress-connection-status ${candidate.connectionStatus.toLowerCase()}`}>{candidate.connectionStatus === 'ONLINE' ? 'Trực tuyến' : candidate.connectionStatus === 'OFFLINE' ? 'Mất kết nối' : 'Đang xác định'}</small> : null}{candidate.lock && candidate.examStatus !== 'LOCKED' ? <span className="progress-lock-badge" title={lockTooltip}><LuLock aria-hidden="true" />Đã khóa</span> : null}{violationCount > 0 ? <small className="progress-violation-count">Vi phạm: {violationCount}</small> : null}</div></td>
                       <td>{candidate.startedAt ? dateLabel(candidate.startedAt) : <span className="table-muted">—</span>}</td>
                       <td className="progress-reentry-cell">
                         <div className="progress-action-stack">
                           {canViewSubmissions ? <button className="button secondary progress-reentry-button" type="button" title="Xem lượt dự thi" onClick={() => {
                             if (submissionId) setMonitorSubmissionId(submissionId);
                             else setAnswerCandidate({ sessionId: selected.id, candidateId: candidate.id, name: candidate.fullName });
                           }}><LuEye aria-hidden="true" />Lượt dự thi</button> : null}
                           {moderationAction === 'unlock' ? <button className="button secondary progress-reentry-button progress-unlock-button" type="button" title="Mở khóa máy" disabled={busy} onClick={() => openLockDialog(candidate, 'unlock')}><LuLockOpen aria-hidden="true" />Mở khóa</button> : moderationAction === 'reenter' ? <button className="button secondary progress-reentry-button" type="button" title="Cho vào lại" disabled={busy} onClick={() => openReentryDialog(candidate)}><LuRotateCcw aria-hidden="true" />Vào lại</button> : moderationAction === 'pending' ? <small className="progress-reentry-approved" title={candidate.reentryReason ?? undefined}>Đã duyệt · Chờ vào lại</small> : moderationAction === 'lock' ? <button className="button secondary progress-reentry-button progress-lock-button" type="button" title="Khóa máy" disabled={busy} onClick={() => openLockDialog(candidate, 'lock')}><LuLock aria-hidden="true" />Khóa</button> : null}
                         </div>
                       </td>
                    </tr>;
                    })}</tbody></table></div>{progressPageCount > 1 ? <div className="session-table-pagination progress-pagination">
                      <span className="session-pagination-summary">Hiển thị <strong>{firstVisibleProgress}–{lastVisibleProgress}</strong> trong <strong>{currentProgressCandidates.length}</strong> sinh viên</span>
                      <div className="session-pagination-controls"><button type="button" disabled={currentProgressPage <= 1} aria-label="Trang trước" onClick={() => setProgressPage(currentProgressPage - 1)}>Trước</button><span>Trang <strong>{currentProgressPage}</strong> / {progressPageCount}</span><button type="button" disabled={currentProgressPage >= progressPageCount} aria-label="Trang sau" onClick={() => setProgressPage(currentProgressPage + 1)}>Sau</button></div>
                      <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số sinh viên mỗi trang" value={String(progressPageSize)} onChange={(value) => { setProgressPageSize(Number(value)); setProgressPage(1); }} options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))} placeholder="10" /></label>
                    </div> : null}</div></> : progressErrorLabel ? null : <div className="progress-empty"><LuUsers aria-hidden="true" /><strong>{hasProgressSnapshot ? 'Ca thi chưa có sinh viên' : 'Đang tải trạng thái sinh viên'}</strong><span>{hasProgressSnapshot ? 'Thêm sinh viên vào ca để theo dõi tiến độ tại đây.' : 'Dữ liệu sẽ xuất hiện ngay khi tải xong.'}</span></div>}
                    {monitorSubmissionId ? <SubmissionDrawer submissionId={monitorSubmissionId} canManageParticipation={canOperateExams(user.role)} onClose={() => setMonitorSubmissionId('')} /> : null}
                  </section> : null}
                  {detailTab === 'logs' ? <div id="detail-panel-logs" className="detail-tab-panel" role="tabpanel" aria-labelledby="detail-tab-logs"><SessionLiveLog key={selected.id} sessionId={selected.id} sessionStatus={selected.status} /></div> : null}
                  </div>
                </section> : null}
            </>
          ) : null}

          {(activeTab === 'subjects' || activeTab === 'rooms') && canOperateExams(user.role) && <>
            <ExamResourceCatalog key={activeTab} kind={activeTab} pageTitle={activeTabMeta.label}
              scope={<h2>Danh mục {activeTab === 'rooms' ? 'phòng thi' : 'môn thi'}</h2>} />
          </>}

          {activeTab === 'exam-terms' && canOperateExams(user.role) ? (
            loading ? <p role="status">Đang tải kỳ thi…</p> : termsFailed ? (
              <div className="flash error" role="alert">Không tải được kỳ thi. <Button variant="outline" onClick={() => void load()}>Thử lại</Button></div>
            ) : <ExamTermsManager
              key={[workspace?.id, view, route?.waveId].join(':')}
              terms={terms} activeTerm={workspace} view={view} waveId={route?.waveId}
              busy={busy} onChanged={load} onNavigate={openTerm} onCatalog={leaveTerm}
              now={clientNow}
              onTermArchived={code => { setNotice(`Đã lưu trữ kỳ ${code}.`); openTerm(); }}
              sessionPanel={workspace && view === 'overview' && (sessionsFailed
                ? <div className="flash error" role="alert">Không tải được phiên thi. <Button variant="outline" onClick={() => void load()}>Thử lại</Button></div>
                : <SemesterSessions sessions={sessions} termId={workspace.id} now={clientNow}
                    onOpen={id => { leaveTerm('sessions'); openSession(id); }}
                    onAll={() => openTerm(workspace.id, 'sessions')} />)}
              sessionBrowser={workspace && view === 'sessions' && (sessionsFailed
                ? <div className="flash error" role="alert">Không tải được phiên thi. <Button variant="outline" onClick={() => void load()}>Thử lại</Button></div>
                : <TermSessionBrowser onCalendarCreate={busy || workspace.closedAt ? undefined : createFromCalendar} scope={workspace} sessions={sessions} terms={terms} selectedId={selected?.id} clientNow={clientNow}
                    openSession={id => { leaveTerm('sessions'); openSession(id); }}
                    emptyState={<div className="empty-state" role="status"><LuCalendarDays aria-hidden="true" /><strong>Kỳ này chưa có phiên thi.</strong></div>} />)}
            />
          ) : null}

          {activeTab === 'students' && hasPermission(user.role, 'manageAccounts') ? (
            <StudentDirectory students={students} existingEmails={staffAccounts.map(({ email }) => email)} busy={busy} onSave={saveStudent} onSetActive={setStudentActive}
              onImportCreate={(payload) => request('/api/v1/students', { method: 'POST', body: JSON.stringify(payload) })} onImportComplete={load} />
          ) : null}

          {activeTab === 'submissions' && canOperateExams(user.role) ? (
            <SubmissionLibrary sessions={sessions.map(({ id, code, name }) => ({ id, code, name }))} canManageParticipation={canOperateExams(user.role)} />
          ) : null}

          {activeTab === 'activity' && canOperateExams(user.role) ? (
            <>
              <section className="page-heading activity-page-heading">
                <div><p className="eyebrow">GIÁM SÁT CA THI</p><h1>Nhật ký sinh viên</h1><p className="muted">Thao tác của sinh viên trong ca thi, sắp xếp mới nhất trước.</p></div>
                <div className="activity-heading-tools">
                  <span className={`activity-live-badge ${activityStream}`} role="status"><i aria-hidden="true" />{activityStream === 'live' ? 'Trực tiếp' : activityStream === 'connecting' ? 'Đang kết nối…' : 'Đang kết nối lại…'}</span>
                  <div className="activity-total"><strong>{(activityTotal ?? activityLogs.length).toLocaleString('vi-VN')}</strong><span>{activityTotal != null ? 'sự kiện' : 'sự kiện đã tải'}</span></div>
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
                  <div className="session-table-scroll"><table className="session-table activity-table"><thead><tr><th>Thời điểm</th><th>Sinh viên</th><th>Ca thi</th><th>Hoạt động</th><th>Vị trí</th><th>Nguồn</th></tr></thead><tbody>
                    {activityLogs.map((log) => <tr key={log.id} className={activityNewIds.has(log.id) ? 'activity-row-new' : undefined}>
                      <td className="activity-time"><strong>{timeLabel(log.occurredAt ?? log.createdAt)}</strong><small>{dayLabel(log.occurredAt ?? log.createdAt)}</small></td>
                      <td><div className="activity-student"><strong>{log.studentName || 'Tài khoản đã xóa'}</strong><small>{log.studentId || '—'}</small></div></td>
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

          {activeTab === 'system-logs' && hasPermission(user.role, 'viewAuditLog') ? <SystemAuditLog /> : null}

          {activeTab === 'recording-ops' && hasPermission(user.role, 'operateRecordings') ? <RecordingOperations /> : null}

          {activeTab === 'api-tokens' && user.role === 'ADMIN' ? <TokenManager api={request} /> : null}
          {activeTab === 'system-admin' && hasPermission(user.role, 'viewSystemHealth') ? <SystemAdminConsole /> : null}

          {activeTab === 'proctors' && hasPermission(user.role, 'manageAccounts') ? (
            <>
              <section className="page-heading submission-page-heading"><div><p className="eyebrow">QUẢN TRỊ HỆ THỐNG</p><h1>Tài khoản nhân sự</h1><p className="muted">Quản lý tài khoản và phân quyền.</p></div><div className="heading-count"><strong>{staffAccounts.length}</strong><span>tài khoản</span></div></section>
              <section className="panel directory-panel staff-directory-panel">
                <div className="student-directory-toolbar">
                  <h2>Danh sách tài khoản</h2>
                  <div className="student-directory-tools">
                    <label className="student-search"><LuSearch aria-hidden="true" /><input type="search" aria-label="Tìm tài khoản nhân sự" placeholder="Tìm tên hoặc email" value={staffSearch} onChange={(event) => setStaffSearch(event.target.value)} /></label>
                    <AccountExcelImport kind="staff" existing={[...staffAccounts.map(({ email }) => ({ email })), ...students.map(({ email }) => ({ email }))]} disabled={busy}
                      onCreate={(payload) => 'role' in payload
                        ? request('/api/v1/admin/accounts', { method: 'POST', body: JSON.stringify(payload) })
                        : Promise.reject(new Error('Sai cấu trúc tài khoản nhân sự.'))}
                      onComplete={load} />
                    <button className="button primary staff-create-button" type="button" aria-haspopup="dialog" aria-expanded={staffCreateOpen} onClick={() => { setStaffPasswordVisible(false); setStaffCreateOpen(true); }}>
                      <LuUserRoundPlus aria-hidden="true" />Tạo tài khoản
                    </button>
                  </div>
                </div>
                {filteredStaffAccounts.length ? <DataTable wrapperClassName="staff-table-scroll" className="staff-directory-table" ariaLabel="Danh sách tài khoản nhân sự">

                    <thead><tr><th scope="col">Nhân sự</th><th scope="col">Email</th><th scope="col">Vai trò</th><th scope="col">Trạng thái</th><th scope="col">Ngày tạo</th></tr></thead>
                    <tbody>{filteredStaffAccounts.map((account) => (
                      <tr key={account.id}>
                        <td><div className="staff-person"><span className="avatar" aria-hidden="true">{account.fullName.slice(0, 1)}</span><strong>{account.fullName}</strong></div></td>
                        <td className="staff-email" data-label="Email">{account.email}</td>
                        <td data-label="Vai trò">{savingStaffRoleId === account.id ? <span className="staff-role-saving">Đang lưu…</span> : <DropdownSelect
                          className="staff-role-cell-select"
                          portal
                          value={account.role}
                          onChange={(value) => void updateStaffRole(account, value as User['role'])}
                          options={[{ value: 'ADMIN', label: 'Quản trị viên' }, { value: 'COUNCIL', label: 'Hội đồng' }, { value: 'PROCTOR', label: 'Giám thị' }]}
                          placeholder="Chọn vai trò"
                          ariaLabel={`Vai trò của ${account.fullName}`}
                        />}</td>
                        <td><span className={`staff-status ${account.isActive ? 'is-active' : 'is-inactive'}`}><i aria-hidden="true" />{account.isActive ? 'Đang hoạt động' : 'Đã khóa'}</span></td>
                        <td className="staff-created" data-label="Ngày tạo">{account.createdAt ? new Date(account.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'}</td>
                      </tr>
                    ))}</tbody></DataTable> : <div className="empty-state directory-empty"><LuUsers aria-hidden="true" /><strong>{staffAccounts.length ? 'Không tìm thấy tài khoản' : 'Chưa có tài khoản nhân sự'}</strong><p>{staffAccounts.length ? 'Thử tìm theo tên hoặc email.' : 'Cấp tài khoản đầu tiên để phân quyền vận hành kỳ thi.'}</p>{staffAccounts.length ? (staffSearch ? <button className="button secondary" type="button" onClick={() => setStaffSearch('')}>Xóa tìm kiếm</button> : null) : <button className="button primary" type="button" onClick={() => { setStaffPasswordVisible(false); setStaffCreateOpen(true); }}><LuUserRoundPlus aria-hidden="true" />Tạo tài khoản</button>}</div>}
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
        {lockDialog && selected ? <LockCandidateModal candidate={lockDialog.candidate} mode={lockDialog.mode} onClose={closeLockDialog} onSubmit={submitCandidateLock} /> : null}
        {createOpen && canOperateExams(user.role) ? (
          <div className="create-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setCreateOpen(false); }}>
            <section className={`create-modal${createMode === 'batch' ? ' is-batch' : createMode === 'allocate' ? ' is-allocation' : ' is-session-create'}`} role="dialog" aria-modal="true" aria-labelledby="create-modal-title">
              <header className="create-modal-head">
                <div className="create-modal-heading">{createMode === 'single' ? <p className="eyebrow">QUẢN TRỊ KỲ THI</p> : null}<h2 id="create-modal-title">Tạo phiên thi</h2></div>
                <div className="create-mode-toggle" role="group" aria-label="Chế độ tạo ca thi">
                  <button type="button" className={createMode === 'single' ? 'active' : ''} aria-pressed={createMode === 'single'} onClick={() => setCreateMode('single')}><LuCalendarCheck2 aria-hidden="true" />Một ca</button>
                  <button type="button" className={createMode === 'batch' ? 'active' : ''} aria-pressed={createMode === 'batch'} onClick={() => setCreateMode('batch')}><LuLayers aria-hidden="true" />Hàng loạt theo đợt</button>
                  <button type="button" className={createMode === 'allocate' ? 'active' : ''} aria-pressed={createMode === 'allocate'} onClick={() => setCreateMode('allocate')}><LuSparkles aria-hidden="true" />Tự xếp phiên</button>
                </div>
                <button className="icon-button" type="button" aria-label="Đóng hộp thoại tạo ca thi" disabled={busy} onClick={() => setCreateOpen(false)}><LuX aria-hidden="true" /></button>
              </header>
              <div className="create-modal-body">
                {createMode === 'allocate' ? <ExamSessionAllocation terms={terms} initialTermId={draftTermId} initialWaveId={draftWaveId} onCreated={(sessionCount, studentCount, waveMode) => { setNotice(`Đã tạo ${sessionCount} phiên thi và xếp ${studentCount} ${waveMode ? 'lượt thi' : 'sinh viên'}.`); setCreateOpen(false); setSessionPage(1); setActiveTab('sessions'); setSessionDetailOpen(false); void load(); }} /> : createMode === 'batch' ? <BatchSessionCreate terms={terms} sessions={sessions} onCreated={(count, outside) => { setNotice(`Đã tạo ${count} phiên thi hàng loạt.${outside ? ' Một số phiên nằm ngoài khung đợt.' : ''}`); setCreateOpen(false); setSessionPage(1); setActiveTab('sessions'); setSessionDetailOpen(false); void load(); }} /> : (
                  <form className="session-create-form" noValidate onInput={(event) => syncSessionDraft(event.currentTarget)} onSubmit={(event) => void createSession(event)}>
                    <section className="session-create-group" data-create-step="0" data-direction={createStepDirection} hidden={createStep !== 0}>
                      <header className="session-step-head">
                        <span className="session-step-icon"><LuClipboardList aria-hidden="true" /></span>
                        <div className="session-step-title"><h3>Nhận diện kỳ thi</h3><p>Thông tin giúp hội đồng và giám thị nhận đúng ca trong danh sách.</p></div>
                        <span className="session-step-chip">BƯỚC 1 / 3</span>
                      </header>
                      <div className="session-list-preview">
                        <div className="session-list-preview-head"><LuEye aria-hidden="true" /><span>Xem trước trong danh sách ca thi</span><span className="session-preview-live"><i aria-hidden="true" />Trực tiếp</span></div>
                        <table className="session-preview-table">
                          <thead><tr><th>Mã phiên</th><th>Tên kỳ thi</th><th>Kỳ · Đợt</th><th>Môn thi</th><th>Trạng thái</th></tr></thead>
                          <tbody><tr>
                            <td><span className={`session-preview-code${sessionDraft.code.trim() ? '' : ' placeholder'}`}>{sessionDraft.code.trim() || 'mã-ca'}</span></td>
                            <td><span className={`session-preview-name${sessionDraft.name.trim() ? '' : ' placeholder'}`}>{sessionDraft.name.trim() || 'Tên kỳ thi'}</span></td>
                            <td>{draftTerm ? <span className="session-term-chip"><strong>{draftTerm.code}</strong>{draftWave ? <><i aria-hidden="true">·</i>{draftWave.code}</> : null}</span> : <span className="placeholder">—</span>}</td>
                            <td><span className={sessionDraft.subject.trim() ? '' : 'placeholder'}>{sessionDraft.subject.trim() || 'Môn thi'}</span></td>
                            <td><span className="badge draft">Nháp</span></td>
                          </tr></tbody>
                        </table>
                        <div className="session-preview-card">
                          <span className="session-card-top"><strong className={sessionDraft.code.trim() ? '' : 'placeholder'}>{sessionDraft.code.trim() || 'mã-ca'}</strong><span className="badge draft">Nháp</span></span>
                          <span className={`session-card-name${sessionDraft.name.trim() ? '' : ' placeholder'}`}>{sessionDraft.name.trim() || 'Tên kỳ thi'}</span>
                          <span className="session-card-chips">{draftTerm ? <span className="session-term-chip"><strong>{draftTerm.code}</strong>{draftWave ? <><i aria-hidden="true">·</i>{draftWave.code}</> : null}</span> : <span className="placeholder">—</span>}<span className={`session-card-subject${sessionDraft.subject.trim() ? '' : ' placeholder'}`}>{sessionDraft.subject.trim() || 'Môn thi'}</span></span>
                        </div>
                      </div>
                      {terms.length ? <div className="session-placement">
                        <label>Kỳ học<DropdownSelect portal ariaLabel="Chọn kỳ học" value={draftTermId} onChange={(value) => { const next = terms.find((item) => item.id === value); const wave = next?.waves.find((item) => waveState(item) === 'open') ?? next?.waves[0]; applyDraftPlacement(value, wave?.id ?? ''); }} options={terms.map((item) => ({ value: item.id, label: item.name, secondaryLabel: windowLabel(item.startsAt, item.endsAt), leading: <span className="term-code-chip">{item.code}</span> }))} placeholder="Chọn kỳ học" /></label>
                        <label>Đợt thi<DropdownSelect portal ariaLabel="Chọn đợt thi" value={draftWaveId} onChange={(value) => applyDraftPlacement(draftTermId, value)} options={(draftTerm?.waves ?? []).map((item) => ({ value: item.id, label: item.name, secondaryLabel: windowLabel(item.startsAt, item.endsAt), leading: <span className={`wave-code-chip code-${item.code.toLowerCase()}`}>{item.code}</span> }))} placeholder="Chọn đợt thi" /></label>
                        {draftWave ? <span className={`wave-state-pill ${waveState(draftWave)}`}>{WAVE_STATE_LABELS[waveState(draftWave)]}</span> : null}
                        {draftTerm ? <span className="session-term-meta">Kỳ {draftTerm.code}<span className={`wave-state-pill ${termState(draftTerm)}`}>{WAVE_STATE_LABELS[termState(draftTerm)]}</span>{draftWave ? <span className="session-term-meta-wave">Đợt {draftWave.code}<span className={`wave-state-pill ${waveState(draftWave)}`}>{WAVE_STATE_LABELS[waveState(draftWave)]}</span></span> : null}<span className="session-term-window">{windowLabel(draftTerm.startsAt, draftTerm.endsAt)}</span></span> : null}
                      </div> : <p className="session-step-hint"><LuTriangleAlert aria-hidden="true" /><span>Chưa có kỳ học. Mở mục <strong>Kỳ thi</strong> để tạo kỳ SP / SU / FA trước khi xếp ca.</span></p>}
                      {draftWave ? <SessionPlacementFields
                        key={draftWave.id}
                        waveId={draftWave.id}
                        value={sessionPlacementSelection}
                        onChange={(value) => { setSessionPlacementSelection(value); setSessionDraft((draft) => ({ ...draft, subject: value.subject })); }}
                        onSlot={(slot) => {
                          if (!slot) return;
                          setSessionDraft((draft) => ({ ...draft, startsAt: localDateTime(new Date(slot.startsAt)), endsAt: localDateTime(new Date(slot.endsAt)) }));
                          setDatesResetKey((key) => key + 1);
                        }}
                      /> : null}
                      <div className="session-create-fields session-create-fields-three">
                        <label>Mã phiên<span className="session-input"><LuHash aria-hidden="true" /><input name="code" required minLength={2} value={sessionDraft.code} onChange={(event) => { codeTouched.current = true; setSessionDraft((draft) => ({ ...draft, code: event.target.value })); }} placeholder="VD: FA26-FE-001" autoComplete="off" autoFocus /></span></label>
                        <label>Tên kỳ thi<span className="session-input"><LuType aria-hidden="true" /><input name="name" required minLength={2} value={sessionDraft.name} onChange={(event) => { nameTouched.current = true; setSessionDraft((draft) => ({ ...draft, name: event.target.value })); }} placeholder="Kỳ Fall 2026 · Đợt FE" autoComplete="off" /></span><span className="session-selected-subject"><span>Môn thi</span><strong>{sessionPlacementSelection.subject || 'Chọn môn trong danh sách đợt'}</strong></span></label>
                      </div>
                    </section>
                    <section className="session-create-group" data-create-step="1" data-direction={createStepDirection} hidden={createStep !== 1}>
                      <header className="session-step-head">
                        <span className="session-step-icon"><LuFileText aria-hidden="true" /></span>
                        <div className="session-step-title"><h3>Đề thi</h3><p>Gán mã đề và nguồn đề đã duyệt; đề sẽ nạp ngay khi tạo ca.</p></div>
                        <span className="session-step-chip">BƯỚC 2 / 3</span>
                      </header>
                      <div className="session-create-fields session-create-fields-two">
                        <label>M&#227; &#273;&#7873;<span className="session-input"><LuFileText aria-hidden="true" /><input name="examCode" required value={sessionDraft.examCode || draftExamCodeSuggestion} onChange={(event) => { examCodeTouched.current = true; setSessionDraft((draft) => ({ ...draft, examCode: event.target.value })); }} autoComplete="off" /></span><small>M&#227; g&#7907;i &#253; theo ng&#224;y thi (YYYYDDMM); b&#7841;n c&#243; th&#7875; s&#7917;a. Ca tr&#249;ng ng&#224;y d&#249;ng h&#7853;u t&#7889; _001, _002.</small></label>
                        {sessionPlacementSelection.slotId && sessionPlacementSelection.subjectId
                          ? <p className="session-step-hint"><LuBookOpen aria-hidden="true" /><span>Đề được lấy từ kho của môn trong đợt khi mở ca.</span></p>
                          : <label className="session-source-label">Mã nguồn đề trong kho (tùy chọn)<FormSourceAutocomplete name="formSourceId" className="session-source-autocomplete" /></label>}
                      </div>
                      <p className="session-step-hint"><LuCircleCheck aria-hidden="true" /><span><strong>Nguồn đề là tùy chọn.</strong> Nếu nhập mã nguồn đề, đề sẽ được nạp và ghim ngay khi tạo ca — không cần tải lại trong chi tiết.</span></p>
                    </section>
                    <section className="session-create-group" data-create-step="2" data-direction={createStepDirection} hidden={createStep !== 2}>
                      <header className="session-step-head">
                        <span className="session-step-icon"><LuCalendarClock aria-hidden="true" /></span>
                        <div className="session-step-title"><h3>Thời gian tổ chức</h3><p>Đặt giờ bắt đầu, kết thúc và gia hạn tải audio cho ca thi.</p></div>
                        <span className="session-step-chip">BƯỚC 3 / 3</span>
                      </header>
                      {draftWave ? <div className={`wave-window-banner${draftOutsideWindow ? ' is-outside' : ''}`} role="status" aria-live="polite">
                        <LuCalendarRange aria-hidden="true" />
                        <div>
                          <strong>Khung đợt {draftWave.code}: {windowLabel(draftWave.startsAt, draftWave.endsAt)}</strong>
                          <span>{draftOutsideWindow ? 'Thời gian ca đang nằm ngoài khung đợt — vẫn tạo được nhưng nên kiểm tra lại.' : 'Thời gian ca nằm trong khung đợt đã chọn.'}</span>
                        </div>
                        <button className="button secondary compact" type="button" onClick={() => applyDraftPlacement(draftTermId, draftWave.id)}>Đặt theo khung đợt</button>
                      </div> : null}
                      <div className="session-create-fields session-create-fields-two session-create-dates">
                        <label>Bắt đầu<span className="session-input"><LuClock aria-hidden="true" /><input key={`start-${draftTermId}-${draftWaveId}-${datesResetKey}`} name="startsAt" type="datetime-local" required defaultValue={sessionDraft.startsAt} readOnly /></span></label>
                        <label>Kết thúc<span className="session-input"><LuClock aria-hidden="true" /><input key={`end-${draftTermId}-${draftWaveId}-${datesResetKey}`} name="endsAt" type="datetime-local" required defaultValue={sessionDraft.endsAt} readOnly /></span></label>
                        <label>Gia hạn tải audio (giây)<span className="session-input"><LuTimer aria-hidden="true" /><input name="lateUploadGraceSeconds" type="number" min={0} max={3600} step={30} defaultValue={0} /></span><small>Máy chủ giới hạn tối đa bằng 10% thời lượng ca thi.</small></label>
                      </div>
                      {draftMinutes != null ? <div className={`session-duration${draftMinutes > 0 ? '' : ' invalid'}`} role="status" aria-live="polite">
                        {draftMinutes > 0
                          ? <><LuTimer aria-hidden="true" /><span>Thời lượng dự kiến</span><strong>{draftDurationLabel}</strong></>
                          : <><LuTriangleAlert aria-hidden="true" /><span>Giờ kết thúc phải sau giờ bắt đầu.</span></>}
                      </div> : null}
                      <p className="session-step-hint"><LuCircleCheck aria-hidden="true" /><span><strong>Sau khi tạo, ca ở trạng thái Nháp.</strong> Bạn vẫn có thể thêm thí sinh và phân công giám thị trước khi lên lịch.</span></p>
                    </section>
                    <footer className="session-create-footer">
                      <div className="session-create-footer-start">{createStep > 0 ? <button className="button secondary" type="button" onClick={() => goToCreateStep(createStep - 1)}><LuArrowLeft aria-hidden="true" />Quay lại</button> : <span className="session-step-count">Bước {createStep + 1} / 3</span>}</div>
                      <div className="session-footer-dots" aria-hidden="true">{[0, 1, 2].map((index) => <span key={index} className={index === createStep ? 'current' : index < createStep ? 'done' : ''} />)}</div>
                      {createStep < 2
                        ? <button key="next" className="button primary" type="button" onClick={(event) => { const form = event.currentTarget.form; if (form && validateCreateStep(form, createStep)) goToCreateStep(createStep + 1); }}>Tiếp tục<LuArrowRight aria-hidden="true" /></button>
                        : <button key="submit" className="button primary" type="submit" disabled={busy}>{busy ? 'Đang tạo ca…' : <><LuPlus aria-hidden="true" />Tạo phiên thi</>}</button>}
                    </footer>
                  </form>
                )}
              </div>
            </section>
          </div>
        ) : null}
        {staffCreateOpen && hasPermission(user.role, 'manageAccounts') ? (
          <div className="create-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setStaffCreateOpen(false); }}>
            <section className="create-modal is-staff" role="dialog" aria-modal="true" aria-labelledby="staff-create-modal-title">
              <header className="create-modal-head">
                <div className="create-modal-heading"><p className="eyebrow">QUẢN TRỊ HỆ THỐNG</p><h2 id="staff-create-modal-title">Cấp tài khoản nhân sự</h2></div>
                <button className="icon-button" type="button" aria-label="Đóng hộp thoại cấp tài khoản" disabled={busy} onClick={() => setStaffCreateOpen(false)}><LuX aria-hidden="true" /></button>
              </header>
              <div className="create-modal-body">
                <form className="form-grid staff-modal-form" onSubmit={(event) => void createStaffAccount(event)}>
                  <label>Vai trò<DropdownSelect
                    portal
                    className="staff-role-select"
                    name="role"
                    value={staffRole}
                    onChange={(value) => setStaffRole(value as User['role'])}
                    options={[{ value: 'ADMIN', label: 'Quản trị viên' }, { value: 'COUNCIL', label: 'Hội đồng' }, { value: 'PROCTOR', label: 'Giám thị' }]}
                    placeholder="Chọn vai trò"
                    ariaLabel="Vai trò tài khoản"
                    required
                  /></label>
                  <label>Họ và tên<input name="fullName" required minLength={2} maxLength={160} placeholder="Nguyễn Văn A" autoFocus /></label>
                  <label>Email<input name="email" type="email" required maxLength={254} placeholder="ten@donvi.edu.vn" /></label>
                  <label>Mật khẩu tạm
                    <span className="student-password-field">
                      <input name="password" type={staffPasswordVisible ? 'text' : 'password'} required minLength={12} maxLength={256} autoComplete="new-password" placeholder="Ít nhất 12 ký tự" />
                      <button className="student-password-toggle" type="button" aria-label={staffPasswordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setStaffPasswordVisible((visible) => !visible)}>
                        {staffPasswordVisible ? <LuEyeOff aria-hidden="true" /> : <LuEye aria-hidden="true" />}
                      </button>
                    </span>
                  </label>
                  <div className="student-form-footer">
                    <p className="student-form-hint"><LuShieldCheck aria-hidden="true" />Mật khẩu tạm ≥ 12 ký tự · nhân sự đăng nhập bằng email.</p>
                    <div className="student-actions">
                      <button className="button secondary" type="button" disabled={busy} onClick={() => setStaffCreateOpen(false)}>Hủy</button>
                      <button className="button primary" disabled={busy}><LuPlus aria-hidden="true" />{busy ? 'Đang tạo…' : 'Tạo tài khoản'}</button>
                    </div>
                  </div>
                </form>
              </div>
            </section>
          </div>
        ) : null}
      </section>
      {answerCandidate && canViewSubmissions ? <SubmissionLibrary sessions={[]} candidateView={answerCandidate} canManageParticipation={canOperateExams(user?.role)} onClose={() => setAnswerCandidate(null)} /> : null}
    </main>
  );
}
