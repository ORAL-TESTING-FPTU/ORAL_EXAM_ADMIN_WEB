'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LuCheck, LuClipboardList, LuDownload, LuHeadphones, LuRefreshCw, LuSearch, LuX } from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';
import DataTable from '@/components/DataTable';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
const PAGE_SIZES = [10, 20, 50];
const submissionLabels: Record<string, string> = {
  OPEN: 'Đang làm', FINALIZING: 'Đang hoàn tất', RECEIPTED: 'Đã nộp', LOCKED: 'Đã khóa',
};
const gradingLabels: Record<string, string> = {
  NOT_GRADED: 'Chưa chấm', IN_PROGRESS: 'Đang chấm', COMPLETED: 'Đã chấm',
};

type SessionOption = { id: string; code: string; name: string };
type SubmissionRow = {
  id: string;
  submissionStatus: string;
  receiptId: string | null;
  startedAt: string;
  updatedAt: string;
  candidateId: string;
  candidateRef: string;
  fullName: string;
  studentUsername: string | null;
  sessionId: string;
  sessionCode: string;
  sessionName: string;
  sessionSubject: string;
  examCode: string | null;
  sessionStatus: string;
  gradingStatus: string;
  totalScore: number;
  maxScore: number;
  answeredCount: number;
  writtenCount: number;
  audioCount: number;
};
type Recording = {
  id: string;
  questionId: string;
  status: string;
  contentType: string;
  byteSize: number;
  durationMs: number | null;
  recordedAt: string;
  uploadedAt: string | null;
  selected: boolean;
};
type Grade = { questionId: string; points: number; maxPoints: number; feedback: string; updatedAt: string; graderName: string | null };
type Question = {
  sourceId: string;
  itemNo: number;
  type: string;
  skillTag: string;
  responseMode: string;
  promptText: string | null;
  maxPoints: number;
  answer: { written: { text: string; updatedAt: string } | null; recordings: Recording[] };
  grade: Grade | null;
};
type SubmissionDetail = {
  submission: {
    id: string; status: string; receiptId: string | null; startedAt: string; submittedAt: string;
    candidate: { id: string; candidateRef: string; fullName: string; studentUsername: string | null };
    session: { id: string; code: string; name: string; subject: string; examCode: string | null; status: string };
  };
  exam: { parts: Array<{ title: string; sections: Array<{ title: string; instructions: string; items: Question[] }> }> };
  answerSummary: { answeredCount: number; questionCount: number; gradeableQuestionCount: number };
  grading: { status: string; totalScore: number; maxScore: number; completedAt: string | null };
  gradeEvents: Array<{
    id: string; questionId: string | null; action: string; beforeValue: Record<string, unknown> | null;
    afterValue: Record<string, unknown>; createdAt: string; actorName: string;
  }>;
};

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, { credentials: 'include', cache: 'no-store', ...init });
  if (response.status === 401) {
    window.location.assign('/login');
    throw new Error('Phiên đăng nhập đã hết hạn.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 404) throw new Error('Backend chưa nạp API quản lý bài làm. Hãy khởi động lại backend rồi tải lại trang.');
    if (body.error === 'GRADES_INCOMPLETE') throw new Error(`Còn ${body.missingQuestionIds?.length ?? 0} câu chưa được chấm.`);
    if (body.error === 'POINTS_EXCEED_MAXIMUM') throw new Error(`Điểm câu này không được vượt quá ${body.maxPoints} điểm.`);
    if (body.error === 'SUBMISSION_NOT_FINAL') throw new Error('Chỉ có thể chấm bài sau khi máy chủ xác nhận đã nộp.');
    throw new Error(body.error ?? `Yêu cầu không thành công (HTTP ${response.status}).`);
  }
  return body as T;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
}

function formatDuration(milliseconds: number | null) {
  const seconds = Math.max(0, Math.round((milliseconds ?? 0) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SubmissionLibrary({ sessions }: { sessions: SessionOption[] }) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [submissionStatus, setSubmissionStatus] = useState('');
  const [gradingStatus, setGradingStatus] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<SubmissionRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { points: string; feedback: string }>>({});
  const [savingQuestionId, setSavingQuestionId] = useState('');
  const [completingGrade, setCompletingGrade] = useState(false);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const audioUrlsRef = useRef<Record<string, string>>({});

  useEffect(() => () => Object.values(audioUrlsRef.current).forEach((url) => URL.revokeObjectURL(url)), []);
  useEffect(() => {
    const timeout = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: String(pageSize), offset: String((page - 1) * pageSize) });
    if (search) params.set('search', search);
    if (submissionStatus) params.set('status', submissionStatus);
    if (gradingStatus) params.set('gradingStatus', gradingStatus);
    if (sessionId) params.set('sessionId', sessionId);
    setLoading(true);
    setError('');
    void apiRequest<{ submissions: SubmissionRow[]; total: number }>(`/api/v1/submissions?${params}`, { signal: controller.signal })
      .then((result) => { setRows(result.submissions); setTotal(result.total); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không tải được danh sách bài làm.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [search, submissionStatus, gradingStatus, sessionId, pageSize, page, refreshKey]);

  useEffect(() => { setPage(1); }, [search, submissionStatus, gradingStatus, sessionId, pageSize]);

  useEffect(() => {
    if (!selectedId) { setDetail(null); setDetailError(''); return; }
    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError('');
    void apiRequest<SubmissionDetail>(`/api/v1/submissions/${encodeURIComponent(selectedId)}`, { signal: controller.signal })
      .then((result) => {
        setDetail(result);
        const drafts: Record<string, { points: string; feedback: string }> = {};
        result.exam.parts.forEach((part) => part.sections.forEach((section) => section.items.forEach((question) => {
          drafts[question.sourceId] = {
            points: question.grade ? String(question.grade.points) : '',
            feedback: question.grade?.feedback ?? '',
          };
        })));
        setGradeDrafts(drafts);
      })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setDetailError(reason instanceof Error ? reason.message : 'Không tải được bài làm.'); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !savingQuestionId && !completingGrade) setSelectedId('');
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, savingQuestionId, completingGrade]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const sessionOptions = useMemo(() => [
    { value: '', label: 'Tất cả ca thi' },
    ...sessions.map((session) => ({ value: session.id, label: `${session.code} · ${session.name}`, searchText: `${session.code} ${session.name}` })),
  ], [sessions]);
  const canGrade = detail && ['RECEIPTED', 'LOCKED'].includes(detail.submission.status);

  async function reloadDetailAndList() {
    setRefreshKey((value) => value + 1);
    if (selectedId) {
      const result = await apiRequest<SubmissionDetail>(`/api/v1/submissions/${encodeURIComponent(selectedId)}`);
      setDetail(result);
      const drafts: Record<string, { points: string; feedback: string }> = {};
      result.exam.parts.forEach((part) => part.sections.forEach((section) => section.items.forEach((question) => {
        drafts[question.sourceId] = { points: question.grade ? String(question.grade.points) : '', feedback: question.grade?.feedback ?? '' };
      })));
      setGradeDrafts(drafts);
    }
  }

  async function saveGrade(question: Question) {
    if (!detail || !canGrade) return;
    const draft = gradeDrafts[question.sourceId] ?? { points: '', feedback: '' };
    const points = Number(draft.points);
    if (!draft.points.trim() || !Number.isFinite(points) || points < 0 || points > question.maxPoints) {
      setDetailError(`Nhập điểm từ 0 đến ${question.maxPoints} cho câu ${question.itemNo}.`);
      return;
    }
    setSavingQuestionId(question.sourceId);
    setDetailError('');
    try {
      await apiRequest(`/api/v1/submissions/${detail.submission.id}/grades/${question.sourceId}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ points, feedback: draft.feedback }),
      });
      await reloadDetailAndList();
    } catch (reason) {
      setDetailError(reason instanceof Error ? reason.message : 'Không lưu được điểm.');
    } finally { setSavingQuestionId(''); }
  }

  async function completeGrading() {
    if (!detail || !canGrade) return;
    setCompletingGrade(true);
    setDetailError('');
    try {
      await apiRequest(`/api/v1/submissions/${detail.submission.id}/grades/complete`, { method: 'POST' });
      await reloadDetailAndList();
    } catch (reason) {
      setDetailError(reason instanceof Error ? reason.message : 'Không hoàn tất được việc chấm.');
    } finally { setCompletingGrade(false); }
  }

  async function getAudioUrl(recording: Recording) {
    const cached = audioUrlsRef.current[recording.id];
    if (cached) return cached;
    if (!detail) throw new Error('Không tìm thấy bài làm.');
    const response = await fetch(`${API}/api/v1/exam-sessions/${encodeURIComponent(detail.submission.session.id)}/recordings/${encodeURIComponent(recording.id)}/content`, {
      credentials: 'include', cache: 'no-store',
    });
    if (response.status === 401) { window.location.assign('/login'); throw new Error('Phiên đăng nhập đã hết hạn.'); }
    if (!response.ok) throw new Error(`Không tải được audio (HTTP ${response.status}).`);
    const url = URL.createObjectURL(await response.blob());
    audioUrlsRef.current[recording.id] = url;
    setAudioUrls((current) => ({ ...current, [recording.id]: url }));
    return url;
  }

  async function downloadAudio(recording: Recording) {
    try {
      const url = await getAudioUrl(recording);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${detail?.submission.candidate.candidateRef}-${recording.id}.${recording.contentType === 'audio/ogg' ? 'ogg' : 'webm'}`;
      document.body.append(anchor); anchor.click(); anchor.remove();
    } catch (reason) { setDetailError(reason instanceof Error ? reason.message : 'Không tải được audio.'); }
  }

  return <>
    <section className="page-heading submission-page-heading">
      <div><p className="eyebrow">BÀI THI THÍ SINH</p><h1>Bài làm</h1><p className="muted">Xem bài đã nộp, câu trả lời và kết quả chấm theo từng ca thi.</p></div>
      <div className="activity-total"><strong>{total}</strong><span>bài làm</span></div>
    </section>
    {error ? <div className="activity-error" role="alert">{error}</div> : null}
    <section className="panel submission-library-panel" aria-label="Danh sách bài làm">
      <section className="activity-toolbar submission-toolbar" aria-label="Lọc bài làm">
        <label className="activity-search"><LuSearch aria-hidden="true" /><input value={searchInput} onChange={(event) => { setSearchInput(event.target.value); setPage(1); }} placeholder="Tìm sinh viên, MSSV hoặc ca thi" aria-label="Tìm bài làm" /></label>
        <DropdownSelect ariaLabel="Lọc trạng thái nộp" value={submissionStatus} onChange={(value) => { setSubmissionStatus(value); setPage(1); }} options={[{ value: '', label: 'Tất cả trạng thái nộp' }, ...Object.entries(submissionLabels).map(([value, label]) => ({ value, label }))]} placeholder="Tất cả trạng thái nộp" />
        <DropdownSelect ariaLabel="Lọc trạng thái chấm" value={gradingStatus} onChange={(value) => { setGradingStatus(value); setPage(1); }} options={[{ value: '', label: 'Tất cả trạng thái chấm' }, ...Object.entries(gradingLabels).map(([value, label]) => ({ value, label }))]} placeholder="Tất cả trạng thái chấm" />
        <DropdownSelect ariaLabel="Lọc theo ca thi" value={sessionId} onChange={(value) => { setSessionId(value); setPage(1); }} options={sessionOptions} placeholder="Tất cả ca thi" searchable searchPlaceholder="Tìm mã ca..." />
        <button className="button secondary activity-refresh" type="button" disabled={loading} onClick={() => setRefreshKey((value) => value + 1)}><LuRefreshCw aria-hidden="true" />Làm mới</button>
      </section>
      {loading && !rows.length ? <div className="activity-empty">Đang tải danh sách bài làm…</div> : rows.length ? <>
        <DataTable><thead><tr><th>Thí sinh</th><th>Ca thi / mã đề</th><th>Đã trả lời</th><th>Trạng thái nộp</th><th>Chấm điểm</th><th /></tr></thead><tbody>
          {rows.map((row) => <tr key={row.id}>
            <td><div className="submission-student"><strong>{row.fullName}</strong><span>{row.studentUsername ?? row.candidateRef} · {row.candidateRef}</span></div></td>
            <td><div className="submission-session"><strong>{row.sessionCode} · {row.sessionName}</strong><span>{row.sessionSubject}{row.examCode ? ` · ${row.examCode}` : ''}</span></div></td>
            <td><span className="submission-answer-count">{row.answeredCount} câu <small>({row.writtenCount} viết · {row.audioCount} nói)</small></span></td>
            <td><span className={`submission-state ${row.submissionStatus.toLowerCase()}`}>{submissionLabels[row.submissionStatus] ?? row.submissionStatus}</span></td>
            <td><div className="submission-grade-state"><span className={`submission-state grading ${row.gradingStatus.toLowerCase()}`}>{gradingLabels[row.gradingStatus] ?? row.gradingStatus}</span>{row.gradingStatus !== 'NOT_GRADED' ? <small>{row.totalScore} / {row.maxScore} điểm</small> : null}</div></td>
            <td><button className="button secondary submission-open" type="button" onClick={() => setSelectedId(row.id)}><LuClipboardList aria-hidden="true" />Mở bài làm</button></td>
          </tr>)}
        </tbody></DataTable>
        <div className="session-table-pagination"><span className="session-pagination-summary">Hiển thị <strong>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}</strong> trong <strong>{total}</strong> bài làm</span><div className="session-pagination-controls"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Trước</button><span>Trang <strong>{page}</strong> / {pageCount}</span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)}>Sau</button></div><label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số bài làm mỗi trang" value={String(pageSize)} onChange={(value) => { setPageSize(Number(value)); setPage(1); }} options={PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }))} placeholder="20" /></label></div>
      </> : <div className="activity-empty"><LuClipboardList aria-hidden="true" /><strong>{error ? 'Không thể tải bài làm' : 'Chưa có bài làm phù hợp'}</strong><span>{error ? 'Kiểm tra backend rồi chọn Làm mới.' : 'Các bài làm phát sinh trong ca thi sẽ xuất hiện tại đây.'}</span></div>}
    </section>

    {selectedId && typeof document !== 'undefined' ? createPortal(<div className="submission-drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingQuestionId && !completingGrade) setSelectedId(''); }}>
      <section className="submission-drawer" role="dialog" aria-modal="true" aria-label="Chi tiết bài làm">
        <header className="submission-drawer-head"><div><p className="eyebrow">CHI TIẾT BÀI LÀM</p><h2>{detail?.submission.candidate.fullName ?? (detailLoading ? 'Đang tải bài làm…' : 'Bài làm')}</h2>{detail ? <p>{detail.submission.candidate.studentUsername ?? detail.submission.candidate.candidateRef} · {detail.submission.session.code} · {detail.submission.session.name}</p> : null}</div><button className="icon-button" type="button" aria-label="Đóng chi tiết" onClick={() => setSelectedId('')}><LuX aria-hidden="true" /></button></header>
        {detailError ? <div className="activity-error submission-detail-error" role="alert">{detailError}</div> : null}
        {detailLoading ? <div className="activity-empty">Đang tải câu trả lời và trạng thái chấm…</div> : detail ? <>
          <div className="submission-detail-summary">
            <div><span>Nộp bài</span><strong className={`submission-state ${detail.submission.status.toLowerCase()}`}>{submissionLabels[detail.submission.status] ?? detail.submission.status}</strong></div>
            <div><span>Đã trả lời</span><strong>{detail.answerSummary.answeredCount} / {detail.answerSummary.questionCount} câu</strong></div>
            <div><span>Chấm điểm</span><strong className={`submission-state grading ${detail.grading.status.toLowerCase()}`}>{gradingLabels[detail.grading.status] ?? detail.grading.status}</strong></div>
            <div><span>Tổng điểm</span><strong>{detail.grading.totalScore} / {detail.grading.maxScore} điểm</strong></div>
            {detail.submission.receiptId ? <div className="submission-receipt"><span>Mã biên nhận</span><strong>{detail.submission.receiptId}</strong><small>{formatDate(detail.submission.submittedAt)}</small></div> : null}
          </div>
          {canGrade ? <div className="grading-toolbar"><span>{detail.grading.status === 'COMPLETED' ? 'Bài đã chấm xong. Lưu chỉnh sửa sẽ mở lại trạng thái chấm.' : 'Chấm điểm theo từng câu, sau đó hoàn tất để khóa kết quả.'}</span><button className="button primary" type="button" disabled={completingGrade || detail.grading.status === 'COMPLETED'} onClick={() => void completeGrading()}><LuCheck aria-hidden="true" />{completingGrade ? 'Đang hoàn tất…' : 'Hoàn tất chấm'}</button></div> : <div className="grading-readonly-note">Chỉ chấm được sau khi bài thi đã nộp và được máy chủ xác nhận.</div>}
          <div className="submission-question-list">{detail.exam.parts.map((part, partIndex) => <section className="submission-part" key={`${part.title}-${partIndex}`}><header><span>PHẦN {String(partIndex + 1).padStart(2, '0')}</span><h3>{part.title}</h3></header>
            {part.sections.map((section, sectionIndex) => <div className="submission-section" key={`${section.title}-${sectionIndex}`}><div className="submission-section-head"><strong>{section.title}</strong>{section.instructions ? <span>{section.instructions}</span> : null}</div>
              {section.items.map((question) => <article className="submission-question" key={question.sourceId}>
                <div className="submission-question-head"><span>Câu {question.itemNo}</span><span>{question.responseMode === 'SPEAK_ALOUD' ? 'Nói' : 'Viết'} · Tối đa {question.maxPoints} điểm</span></div>
                {question.promptText ? <p className="submission-prompt">{question.promptText}</p> : null}
                {question.answer.written ? <div className="submission-written-answer"><small>CÂU TRẢ LỜI VIẾT · {formatDate(question.answer.written.updatedAt)}</small><pre>{question.answer.written.text || 'Sinh viên để trống câu trả lời.'}</pre></div> : null}
                {question.answer.recordings.length ? <div className="submission-audio-answers"><small>BẢN GHI ÂM</small>{question.answer.recordings.map((recording) => <div className="submission-audio-row" key={recording.id}><span className={`recording-status ${recording.status.toLowerCase()}`}>{recording.selected ? 'Đã chọn' : recording.status}</span><span>{formatDate(recording.recordedAt)} · {formatDuration(recording.durationMs)} · {formatSize(recording.byteSize)}</span><button className="button secondary" type="button" disabled={recording.status !== 'VERIFIED'} onClick={() => void getAudioUrl(recording).catch((reason: unknown) => setDetailError(reason instanceof Error ? reason.message : 'Không tải được audio.'))}><LuHeadphones aria-hidden="true" />Nghe</button><button className="button secondary icon-button" type="button" aria-label="Tải audio" disabled={recording.status !== 'VERIFIED'} onClick={() => void downloadAudio(recording)}><LuDownload aria-hidden="true" /></button>{audioUrls[recording.id] ? <audio controls preload="metadata" src={audioUrls[recording.id]}>Trình duyệt không hỗ trợ audio.</audio> : null}</div>)}</div> : null}
                {!question.answer.written && !question.answer.recordings.length ? <div className="submission-no-answer">Chưa có câu trả lời được lưu cho câu này.</div> : null}
                {question.maxPoints > 0 ? <div className="question-grade-editor"><div className="question-grade-fields"><label>Điểm<input type="number" min="0" max={question.maxPoints} step="0.01" disabled={!canGrade || savingQuestionId === question.sourceId} value={gradeDrafts[question.sourceId]?.points ?? ''} onChange={(event) => setGradeDrafts((current) => ({ ...current, [question.sourceId]: { ...(current[question.sourceId] ?? { points: '', feedback: '' }), points: event.target.value } }))} placeholder={`0–${question.maxPoints}`} /></label><span>/ {question.maxPoints}</span><label className="question-feedback">Nhận xét<textarea rows={2} maxLength={5000} disabled={!canGrade || savingQuestionId === question.sourceId} value={gradeDrafts[question.sourceId]?.feedback ?? ''} onChange={(event) => setGradeDrafts((current) => ({ ...current, [question.sourceId]: { ...(current[question.sourceId] ?? { points: '', feedback: '' }), feedback: event.target.value } }))} placeholder="Nhận xét cho câu trả lời…" /></label></div><button className="button secondary" type="button" disabled={!canGrade || savingQuestionId === question.sourceId} onClick={() => void saveGrade(question)}>{savingQuestionId === question.sourceId ? 'Đang lưu…' : 'Lưu điểm'}</button>{question.grade ? <small>Đã chấm bởi {question.grade.graderName ?? 'Hội đồng'} · {formatDate(question.grade.updatedAt)}</small> : null}</div> : null}
              </article>)}
            </div>)}
          </section>)}</div>
          {detail.gradeEvents.length ? <section className="grading-history"><h3>Lịch sử chấm</h3>{detail.gradeEvents.map((event) => <div className="grading-history-row" key={event.id}><span>{event.action === 'GRADE_COMPLETED' ? 'Hoàn tất chấm' : `Cập nhật câu ${event.questionId ? detail.exam.parts.flatMap((part) => part.sections.flatMap((section) => section.items)).find((question) => question.sourceId === event.questionId)?.itemNo ?? '—' : '—'}`}{event.action === 'QUESTION_GRADED' ? <small className="grading-history-diff">{event.beforeValue?.points === undefined ? '—' : String(event.beforeValue.points)} → {String(event.afterValue.points)} điểm</small> : <small className="grading-history-diff">{String(event.afterValue.totalScore ?? 0)} / {String(event.afterValue.maxScore ?? 0)} điểm</small>}</span><small>{event.actorName} · {formatDate(event.createdAt)}</small></div>)}</section> : null}
        </> : null}
      </section>
    </div>, document.body) : null}
  </>;
}
