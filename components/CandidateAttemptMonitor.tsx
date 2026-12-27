'use client';

import { type FormEvent, useEffect, useState } from 'react';
import { LuHeadphones, LuRefreshCw } from 'react-icons/lu';
import styles from './CandidateAttemptMonitor.module.css';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
const formatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });

const participationLabels: Record<string, string> = {
  ASSIGNED: 'Chưa bắt đầu', IN_PROGRESS: 'Đang dự thi', SUBMITTED: 'Đã chốt bài',
  NOT_SUBMITTED: 'Đã đóng lượt chưa chốt', ABSENT: 'Vắng mặt', CANCELLED: 'Đã hủy lượt thi',
};
const submissionLabels: Record<string, string> = {
  ACCEPTED: 'Đã tiếp nhận', PENDING: 'Đang xác minh', REJECTED: 'Không hợp lệ',
};
const eventLabels: Record<string, string> = {
  LOGIN: 'Đăng nhập', LOGOUT: 'Đăng xuất', CHEAT_FLAGGED: 'Nghi vấn vi phạm', EXAM_STARTED: 'Bắt đầu làm bài',
  EXAM_PACKAGE_LOADED: 'Tải đề thi', EXAM_OPENED: 'Mở đề thi', MIC_CHECK_PASSED: 'Kiểm tra micrô thành công',
  SECTION_STARTED: 'Bắt đầu mục', QUESTION_STARTED: 'Mở câu hỏi', ANSWER_STARTED: 'Bắt đầu trả lời',
  RECORDING_STARTED: 'Bắt đầu ghi âm', RECORDING_SAVED_LOCAL: 'Lưu bản ghi âm', RECORDING_FAILED: 'Ghi âm thất bại',
  EXAM_FINISHED_CLIENT: 'Kết thúc trên máy thi', EXAM_REENTRY_APPROVED: 'Duyệt vào lại', EXAM_LEFT: 'Thoát bài thi',
  WINDOW_FOCUS_LOST: 'Rời cửa sổ thi', WINDOW_FOCUS_RESTORED: 'Quay lại cửa sổ thi',
  BLOCKED_KEY_COMBINATION: 'Phím tắt bị chặn', CLOCK_CHANGE_DETECTED: 'Phát hiện đổi đồng hồ',
  EXAM_CLOSE_ATTEMPTED: 'Thử đóng cửa sổ thi', CONCURRENT_LOGIN_BLOCKED: 'Chặn đăng nhập đồng thời',
  EXAM_LOCKED_BY_PROCTOR: 'Giám thị khóa bài', EXAM_UNLOCKED_BY_PROCTOR: 'Giám thị mở khóa bài',
};

type Question = { questionRef: string; questionNo: number | null };
type File = Question & { id: string; contentPath: string | null; status: string };
type AttemptMonitor = {
  attemptId: string | null;
  participationStatus: string;
  startedAt: string | null;
  finalSubmissionId: string | null;
  finalizedAt: string | null;
  finalReceivedAt: string | null;
  sessionStatus: string;
  deadlineAt: string | null;
  deadlineExpired: boolean;
  canExtend: boolean;
  canClose: boolean;
  submissions: Array<{
    id: string; sequenceNo: number; receivedAt: string | null; status: string;
    files: File[]; writtenAnswers: Array<Question & { text: string }>;
  }>;
  activity: Array<{
    id: string; type: string; occurredAt: string;
    details: { action?: string; detail?: string; partIndex?: number; sectionIndex?: number; questionIndex?: number };
  }>;
  nextActivityCursor: string | null;
};

export type CandidateAttemptMonitorProps = {
  sessionId: string;
  sessionCandidateId: string;
  canManageParticipation?: boolean;
  onParticipationChange?: () => void;
};

const participationErrors: Record<string, string> = {
  DEADLINE_EXTENSION_MUST_BE_FUTURE: 'Hạn mới phải sau thời điểm hiện tại.',
  DEADLINE_EXTENSION_MUST_EXTEND: 'Hạn mới phải sau hạn nộp hiện tại.',
  SUBMISSION_DEADLINE_NOT_REACHED: 'Lượt dự thi chưa hết hạn nộp.',
  EXAM_SESSION_NOT_OPEN: 'Ca đã đóng. Chỉ có thể gia hạn khi ca đang mở.',
  CANDIDATE_NOT_IN_PROGRESS: 'Lượt dự thi đã đổi trạng thái. Hãy làm mới để kiểm tra.',
  SUBMISSION_NOT_OPEN: 'Bài thi đã đổi trạng thái. Hãy làm mới để kiểm tra.',
};

function dateLabel(value: string | null) {
  return value ? formatter.format(new Date(value)) : 'Chưa rõ thời điểm';
}

function questionLabel({ questionNo, questionRef }: Question) {
  return questionNo === null ? `Mã câu ${questionRef}` : `Câu ${questionNo}`;
}

function Recording({ file }: { file: File }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const label = questionLabel(file);
  return <li className={styles.file}>
    <div><strong>{label}</strong>
      {file.contentPath ? <button type="button" className={styles.action} aria-expanded={playing} onClick={() => {
        setPlaying((value) => !value);
        setFailed(false);
      }}><LuHeadphones aria-hidden="true" />{playing ? 'Ẩn trình phát' : 'Mở bản ghi'}</button>
        : <span>{file.status === 'MISSING' || file.status === 'EXPIRED' ? 'Không tìm thấy bản ghi' : 'Bản ghi chưa thể phát'}</span>}
    </div>
    {playing && file.contentPath ? <audio controls preload="metadata" aria-label={`Bản ghi ${label}`}
      src={`${API}${file.contentPath}`} onError={() => setFailed(true)} /> : null}
    {failed ? <p role="alert">Không phát được bản ghi. Mở lại trình phát để thử lại.</p> : null}
  </li>;
}

export default function CandidateAttemptMonitor(props: CandidateAttemptMonitorProps) {
  return <Monitor key={`${props.sessionId}/${props.sessionCandidateId}`} {...props} />;
}

function Monitor({ sessionId, sessionCandidateId, canManageParticipation, onParticipationChange }: CandidateAttemptMonitorProps) {
  const [monitor, setMonitor] = useState<AttemptMonitor | null>(null);
  const [request, setRequest] = useState<{ before: string | null }>({ before: null });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [action, setAction] = useState<'extend' | 'close' | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const candidatePath = `${API}/api/v1/exam-sessions/${encodeURIComponent(sessionId)}/candidates/${encodeURIComponent(sessionCandidateId)}`;
  const path = `${candidatePath}/attempt`;

  useEffect(() => {
    const controller = new AbortController();
    const query = request.before ? `?before=${encodeURIComponent(request.before)}` : '';
    async function load() {
      try {
        const response = await fetch(path + query, { credentials: 'include', cache: 'no-store', signal: controller.signal });
        if (controller.signal.aborted) return;
        if ([401, 403, 404].includes(response.status)) setMonitor(null);
        if (response.status === 401) throw new Error('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
        if (response.status === 403 || response.status === 404) throw new Error('Không thể truy cập lượt dự thi này.');
        if (!response.ok) throw new Error('Không tải được dữ liệu lượt dự thi.');
        const { monitor: next }: { monitor: AttemptMonitor } = await response.json();
        if (!controller.signal.aborted) setMonitor((current) => request.before && current
          ? { ...next, activity: [...current.activity, ...next.activity] } : next);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không tải được dữ liệu lượt dự thi.');
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [path, request]);

  function load(before: string | null = null) {
    setBusy(true);
    setError('');
    setRequest({ before });
  }

  async function updateParticipation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || saving) return;
    const form = new FormData(event.currentTarget);
    const reason = String(form.get('reason') ?? '').trim();
    if (reason.length < 5) { setActionError('Nhập lý do từ 5 ký tự trở lên.'); return; }
    const selectedDeadline = new Date(`${form.get('deadline')}:00+07:00`);
    if (action === 'extend' && !Number.isFinite(selectedDeadline.getTime())) {
      setActionError('Nhập hạn nộp mới theo giờ Việt Nam.');
      return;
    }
    setSaving(true);
    setActionError('');
    try {
      const response = await fetch(`${candidatePath}/${action === 'extend' ? 'deadline' : 'not-submitted'}`, {
        method: action === 'extend' ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'extend' ? { reason, deadlineAt: selectedDeadline.toISOString() } : { reason }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(participationErrors[result?.error] ?? 'Không cập nhật được lượt dự thi.');
      }
      setAction(null);
      load();
      onParticipationChange?.();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Không cập nhật được lượt dự thi.');
    } finally {
      setSaving(false);
    }
  }

  const final = monitor?.submissions.find((submission) => submission.id === monitor.finalSubmissionId);
  let participationLabel = monitor ? participationLabels[monitor.participationStatus] ?? monitor.participationStatus : '';
  if (monitor?.participationStatus === 'IN_PROGRESS') {
    if (monitor.sessionStatus === 'COMPLETED') participationLabel = 'Ca đã đóng, chờ xử lý lượt';
    else if (monitor.deadlineExpired) participationLabel = 'Hết hạn nộp, chờ xử lý lượt';
  }
  return <section className={styles.monitor} aria-label="Theo dõi lượt dự thi" aria-busy={busy}>
    <header className={styles.header}>
      <div><h3>Lượt dự thi</h3>{monitor ? <p>{participationLabel}</p> : null}</div>
      <button className={styles.action} type="button" disabled={busy} onClick={() => load()}><LuRefreshCw aria-hidden="true" />Làm mới</button>
    </header>
    {error ? <p className={styles.error} role="alert">{error}</p> : null}
    {busy && !monitor ? <p className={styles.empty} role="status">Đang tải lượt dự thi…</p> : null}
    {monitor ? <>
      <dl className={styles.summary}>
        <div><dt>Bắt đầu</dt><dd>{monitor.startedAt ? dateLabel(monitor.startedAt) : 'Chưa bắt đầu'}</dd></div>
        {monitor.deadlineAt ? <div><dt>Hạn nộp</dt><dd>{dateLabel(monitor.deadlineAt)}</dd></div> : null}
        <div><dt>Bài cuối</dt><dd>{final ? `Lần nộp ${final.sequenceNo}` : 'Chưa chốt'}</dd></div>
        {final ? <><div><dt>Tiếp nhận bài cuối</dt><dd>{dateLabel(monitor.finalReceivedAt)}</dd></div>
          <div><dt>Chốt lúc</dt><dd>{dateLabel(monitor.finalizedAt)}</dd></div></> : null}
      </dl>
      {canManageParticipation && (monitor.canExtend || monitor.canClose) ? <div className={styles.management}>
        {action ? <form key={action} className={styles.form} onSubmit={(event) => void updateParticipation(event)}>
          {action === 'extend' ? <label>Hạn nộp mới (giờ Việt Nam)<input name="deadline" type="datetime-local" required disabled={saving} /></label> : null}
          <label>{action === 'extend' ? 'Lý do gia hạn' : 'Lý do đóng lượt'}
            <textarea name="reason" required minLength={5} maxLength={500} rows={2} disabled={saving} />
          </label>
          {actionError ? <p className={styles.error} role="alert">{actionError}</p> : null}
          <div className={styles.manageActions}>
            <button type="submit" className={styles.action} disabled={saving}>{action === 'extend' ? 'Xác nhận gia hạn' : 'Xác nhận đóng lượt'}</button>
            <button type="button" className={styles.action} disabled={saving} onClick={() => { setAction(null); setActionError(''); }}>Hủy</button>
          </div>
        </form> : <div className={styles.manageActions}>
          {monitor.canExtend ? <button type="button" className={styles.action} onClick={() => setAction('extend')}>Gia hạn nộp bài</button> : null}
          {monitor.canClose ? <button type="button" className={styles.action} onClick={() => setAction('close')}>Đóng lượt chưa chốt</button> : null}
        </div>}
      </div> : null}
      <div className={styles.columns}>
        <section aria-label="Lịch sử nộp bài">
          <h4>Lịch sử nộp</h4>
          {monitor.submissions.length ? <ol className={styles.list}>{monitor.submissions.map((submission) => (
            <li key={submission.id} className={submission.id === monitor.finalSubmissionId ? styles.final : undefined}>
              <details open={submission.id === monitor.finalSubmissionId || undefined}>
                <summary>
                  <strong>Lần nộp {submission.sequenceNo}</strong>
                  <span>{submission.id === monitor.finalSubmissionId ? 'Bài cuối' : submissionLabels[submission.status] ?? submission.status}</span>
                  <small>{dateLabel(submission.receivedAt)}</small>
                </summary>
                {submission.files.length || submission.writtenAnswers.length ? <ul className={styles.files}>
                  {submission.files.map((file) => <Recording key={file.id} file={file} />)}
                  {submission.writtenAnswers.map((answer) => <li className={styles.file} key={answer.questionRef}>
                    <strong>{questionLabel(answer)}</strong><p className={styles.answer}>{answer.text}</p>
                  </li>)}
                </ul> : <p className={styles.empty}>Lần nộp này chưa có câu trả lời được lưu.</p>}
              </details>
            </li>
          ))}</ol> : <p className={styles.empty}>Chưa có lần nộp nào.</p>}
        </section>
        <section aria-label="Hoạt động dự thi">
          <h4>Hoạt động</h4>
          {monitor.activity.length ? <ol className={styles.list}>{monitor.activity.map((event) => {
            const { action, detail, partIndex, sectionIndex, questionIndex } = event.details;
            const location = [partIndex && `Phần ${partIndex}`, sectionIndex && `Mục ${sectionIndex}`, questionIndex && `Câu ${questionIndex}`].filter(Boolean).join(' · ');
            return <li key={event.id} className={`${styles.event} ${event.type === 'CHEAT_FLAGGED' ? styles.flagged : ''}`}>
              <strong>{eventLabels[event.type] ?? event.type}</strong><time dateTime={event.occurredAt}>{dateLabel(event.occurredAt)}</time>
              {event.type === 'CHEAT_FLAGGED' && action && eventLabels[action] ? <p>{eventLabels[action]}</p> : null}
              {location || detail ? <p>{[location, detail].filter(Boolean).join(' · ')}</p> : null}
            </li>;
          })}</ol> : <p className={styles.empty}>Chưa có hoạt động nào được ghi nhận.</p>}
          {monitor.nextActivityCursor ? <button type="button" className={styles.action} disabled={busy}
            onClick={() => load(monitor.nextActivityCursor)}>Xem sự kiện cũ hơn</button> : null}
        </section>
      </div>
    </> : null}
  </section>;
}
