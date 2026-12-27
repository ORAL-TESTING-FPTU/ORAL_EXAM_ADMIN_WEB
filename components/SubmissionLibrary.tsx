'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { LuCheck, LuClipboardList, LuCopy, LuDownload, LuHeadphones, LuMic, LuMinus, LuPenLine, LuRefreshCw, LuSearch, LuX } from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';
import DataTable from '@/components/DataTable';
import CandidateAttemptMonitor from '@/components/CandidateAttemptMonitor';
import { plainText } from '@/utils/plainText';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
const PAGE_SIZES = [10, 20, 50];
const submissionLabels: Record<string, string> = {
  OPEN: 'Đang làm', FINALIZING: 'Đang hoàn tất', RECEIPTED: 'Đã nộp', LOCKED: 'Đã khóa',
};
const recordingLabels: Record<string, string> = {
  DECLARED: 'Chờ tải lên', UPLOADED: 'Đã tải lên · chờ xác minh', VERIFIED: 'Đã xác minh',
  HASH_MISMATCH: 'Sai mã kiểm tra', VERIFICATION_FAILED: 'Xác minh thất bại', MISSING: 'Thiếu bản ghi', EXPIRED: 'Hết hạn',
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
type Question = {
  sourceId: string;
  itemNo: number;
  type: string;
  skillTag: string;
  responseMode: string;
  promptText: string | null;
  answer: { written: { text: string; updatedAt: string } | null; recordings: Recording[] };
};
type SubmissionDetail = {
  submission: {
    id: string; status: string; receiptId: string | null; startedAt: string; submittedAt: string;
    candidate: { id: string; candidateRef: string; fullName: string; studentUsername: string | null };
    session: { id: string; code: string; name: string; subject: string; examCode: string | null; status: string };
  };
  exam: { parts: Array<{ title: string; sections: Array<{ title: string; instructions: string; items: Question[] }> }> };
  answerSummary: { answeredCount: number; questionCount: number };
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

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '–';
  const first = words[0][0] ?? '';
  const last = words.length > 1 ? words[words.length - 1][0] ?? '' : '';
  return (first + last).toLocaleUpperCase('vi');
}

export default function SubmissionLibrary({ sessions, candidateView, canManageParticipation, onClose }: { sessions: SessionOption[]; candidateView?: { sessionId: string; candidateId: string; name: string }; canManageParticipation?: boolean; onClose?: () => void }) {
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [submissionStatus, setSubmissionStatus] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<SubmissionRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [candidateLoading, setCandidateLoading] = useState(Boolean(candidateView));
  const [candidateError, setCandidateError] = useState('');
  const [detailRefresh, setDetailRefresh] = useState(0);
  const [refreshedAt, setRefreshedAt] = useState<Date | null>(null);
  const closeDetail = () => { setSelectedId(''); onClose?.(); };
  const [detail, setDetail] = useState<SubmissionDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [copied, setCopied] = useState(false);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const audioUrlsRef = useRef<Record<string, string>>({});

  useEffect(() => () => Object.values(audioUrlsRef.current).forEach((url) => URL.revokeObjectURL(url)), []);
  useEffect(() => {
    const timeout = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    if (candidateView) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: '100', offset: '0' });
    if (search) params.set('search', search);
    if (submissionStatus) params.set('status', submissionStatus);
    if (sessionId) params.set('sessionId', sessionId);
    setLoading(true);
    setError('');
    async function loadSubmitted() {
      const all: SubmissionRow[] = [];
      let offset = 0;
      while (true) {
        params.set('offset', String(offset));
        const result = await apiRequest<{ submissions: SubmissionRow[]; total: number }>(`/api/v1/submissions?${params}`, { signal: controller.signal });
        all.push(...result.submissions);
        offset += result.submissions.length;
        if (!result.submissions.length || offset >= result.total) break;
      }
      return all.filter((row) => row.submissionStatus === 'FINALIZING' || Boolean(row.receiptId));
    }
    void loadSubmitted()
      .then((result) => { setRows(result.slice((page - 1) * pageSize, page * pageSize)); setTotal(result.length); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không tải được danh sách bài làm.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [search, submissionStatus, sessionId, pageSize, page, refreshKey, candidateView]);

  useEffect(() => { setPage(1); }, [search, submissionStatus, sessionId, pageSize]);

  useEffect(() => {
    if (!candidateView || selectedId) return;
    const controller = new AbortController();
    const { sessionId: viewSessionId, candidateId } = candidateView;
    async function findSubmission() {
      setCandidateLoading(true);
      setCandidateError('');
      try {
        let offset = 0;
        while (true) {
          const params = new URLSearchParams({ sessionId: viewSessionId, limit: '100', offset: String(offset) });
          const result = await apiRequest<{ submissions: SubmissionRow[]; total: number }>(`/api/v1/submissions?${params}`, { signal: controller.signal });
          const match = result.submissions.find((row) => row.candidateId === candidateId);
          if (match) { setSelectedId(match.id); return; }
          offset += result.submissions.length;
          if (!result.submissions.length || offset >= result.total) break;
        }
        setCandidateError('Sinh viên chưa bắt đầu bài thi hoặc chưa có bài làm trên server.');
      } catch (reason) {
        if (!controller.signal.aborted) setCandidateError(reason instanceof Error ? reason.message : 'Không tải được bài làm.');
      } finally { if (!controller.signal.aborted) setCandidateLoading(false); }
    }
    void findSubmission();
    return () => controller.abort();
  }, [candidateView, selectedId, detailRefresh]);

  useEffect(() => {
    if (!candidateView) return;
    const timer = window.setInterval(() => setDetailRefresh((value) => value + 1), 10000);
    return () => window.clearInterval(timer);
  }, [candidateView]);

  useEffect(() => {
    if (!selectedId) { setDetail(null); setDetailError(''); return; }
    const controller = new AbortController();
    if (!detailRefresh) setDetailLoading(true);
    setDetailError('');
    void apiRequest<SubmissionDetail>(`/api/v1/submissions/${encodeURIComponent(selectedId)}`, { signal: controller.signal })
      .then((result) => {
        setDetail(result);
        setRefreshedAt(new Date());
      })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setDetailError(reason instanceof Error ? reason.message : 'Không tải được bài làm.'); })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false); });
    return () => controller.abort();
  }, [selectedId, detailRefresh]);

  useEffect(() => {
    if (!selectedId && !candidateView) return;
    function onKeyDown(event: KeyboardEvent) {
       if (event.key === 'Escape') { setSelectedId(''); onClose?.(); }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, candidateView, onClose]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const sessionOptions = useMemo(() => [
    { value: '', label: 'Tất cả ca thi' },
    ...sessions.map((session) => ({ value: session.id, label: `${session.code} · ${session.name}`, searchText: `${session.code} ${session.name}` })),
  ], [sessions]);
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

  async function copyReceipt(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setDetailError('Không sao chép được mã biên nhận.');
    }
  }

  return <>
    {!candidateView ? <><section className="page-heading submission-page-heading">
      <div><p className="eyebrow">BÀI THI THÍ SINH</p><h1>Bài làm</h1><p className="muted">Xem bài đã nộp và câu trả lời của sinh viên theo từng ca thi.</p></div>
      <div className="activity-total"><strong>{total.toLocaleString('vi-VN')}</strong><span>bài làm</span></div>
    </section>
    {error ? <div className="activity-error" role="alert">{error}</div> : null}
    <section className="panel submission-library-panel" aria-label="Danh sách bài làm">
      <section className="activity-toolbar submission-toolbar" aria-label="Lọc bài làm">
        <label className="activity-search"><LuSearch aria-hidden="true" /><input value={searchInput} onChange={(event) => { setSearchInput(event.target.value); setPage(1); }} placeholder="Tìm sinh viên, MSSV hoặc ca thi" aria-label="Tìm bài làm" /></label>
        <DropdownSelect portal ariaLabel="Lọc trạng thái nộp" value={submissionStatus} onChange={(value) => { setSubmissionStatus(value); setPage(1); }} options={[{ value: '', label: 'Tất cả trạng thái nộp' }, ...Object.entries(submissionLabels).filter(([value]) => value !== 'OPEN').map(([value, label]) => ({ value, label }))]} placeholder="Tất cả trạng thái nộp" />
        <DropdownSelect portal ariaLabel="Lọc theo ca thi" value={sessionId} onChange={(value) => { setSessionId(value); setPage(1); }} options={sessionOptions} placeholder="Tất cả ca thi" searchable searchPlaceholder="Tìm mã ca..." />
        <button className="button secondary activity-refresh" type="button" aria-label="Làm mới danh sách" disabled={loading} onClick={() => setRefreshKey((value) => value + 1)}><LuRefreshCw aria-hidden="true" /><span className="activity-refresh-label">Làm mới</span></button>
      </section>
      {loading && !rows.length ? <div className="activity-empty">Đang tải danh sách bài làm…</div> : rows.length ? <>
        <DataTable ariaLabel="Danh sách bài làm"><thead><tr><th>Thí sinh</th><th>Ca thi / mã đề</th><th>Đã trả lời</th><th>Trạng thái nộp</th><th /></tr></thead><tbody>
          {rows.map((row) => <tr key={row.id}>
            <td><div className="submission-student"><span className="avatar submission-card-avatar" aria-hidden="true">{initials(row.fullName)}</span><strong>{row.fullName}</strong><span>{row.studentUsername ?? row.candidateRef}{row.studentUsername && row.studentUsername !== row.candidateRef ? ` · ${row.candidateRef}` : ''}</span></div></td>
            <td data-label="Ca thi / mã đề"><div className="submission-session"><strong>{row.sessionCode} · {row.sessionName}</strong><span>{row.sessionSubject}{row.examCode ? ` · ${row.examCode}` : ''}</span></div></td>
            <td data-label="Đã trả lời"><span className="submission-answer-count">{row.answeredCount} câu <small>({row.writtenCount} viết · {row.audioCount} nói)</small></span></td>
            <td><span className={`submission-state ${row.submissionStatus.toLowerCase()}`}>{submissionLabels[row.submissionStatus] ?? row.submissionStatus}</span></td>
             <td><button className="button secondary submission-open" type="button" onClick={() => setSelectedId(row.id)}><LuClipboardList aria-hidden="true" />Xem bài làm</button></td>
          </tr>)}
        </tbody></DataTable>
        {pageCount > 1 ? <div className="session-table-pagination"><span className="session-pagination-summary">Hiển thị <strong>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}</strong> trong <strong>{total}</strong> bài làm</span><div className="session-pagination-controls"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Trước</button><span>Trang <strong>{page}</strong> / {pageCount}</span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)}>Sau</button></div><label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" portal ariaLabel="Số bài làm mỗi trang" value={String(pageSize)} onChange={(value) => { setPageSize(Number(value)); setPage(1); }} options={PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }))} placeholder="20" /></label></div> : null}
      </> : <div className="activity-empty"><LuClipboardList aria-hidden="true" /><strong>{error ? 'Không thể tải bài làm' : 'Chưa có bài làm phù hợp'}</strong><span>{error ? 'Kiểm tra backend rồi chọn Làm mới.' : 'Các bài làm phát sinh trong ca thi sẽ xuất hiện tại đây.'}</span></div>}
    </section>

    </> : null}

    {(selectedId || candidateView) && typeof document !== 'undefined' ? createPortal(<div className="submission-drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeDetail(); }}>
      <section className="submission-drawer" role="dialog" aria-modal="true" aria-label="Chi tiết bài làm">
        <header className="submission-drawer-head">
          <div className="submission-drawer-id">
            <span className="submission-avatar" aria-hidden="true">{initials(detail?.submission.candidate.fullName ?? candidateView?.name ?? '…')}</span>
            <div><h2>{detail?.submission.candidate.fullName ?? candidateView?.name ?? (detailLoading ? 'Đang tải bài làm…' : 'Bài làm')}</h2>{detail ? <p>{detail.submission.candidate.studentUsername ?? detail.submission.candidate.candidateRef} · {detail.submission.session.code} · {detail.submission.session.name}</p> : null}</div>
          </div>
          <div className="submission-drawer-side">
            {detail ? <span className={`submission-state ${detail.submission.status.toLowerCase()}`}>{submissionLabels[detail.submission.status] ?? detail.submission.status}</span> : null}
            <button className="icon-button" type="button" aria-label="Đóng chi tiết" onClick={closeDetail}><LuX aria-hidden="true" /></button>
          </div>
        </header>
        {candidateView ? <CandidateAttemptMonitor sessionId={candidateView.sessionId} sessionCandidateId={candidateView.candidateId}
          canManageParticipation={canManageParticipation} onParticipationChange={() => setDetailRefresh((value) => value + 1)} />
          : detail ? <CandidateAttemptMonitor sessionId={detail.submission.session.id} sessionCandidateId={detail.submission.candidate.id}
            canManageParticipation={canManageParticipation} onParticipationChange={() => setDetailRefresh((value) => value + 1)} /> : null}
        {candidateView ? <div className="submission-live-tools"><span>{refreshedAt ? `Cập nhật ${formatDate(refreshedAt.toISOString())}` : 'Đáp án đã lưu trên server'} · Tự làm mới mỗi 10 giây</span><button className="button secondary compact" type="button" onClick={() => setDetailRefresh((value) => value + 1)}><LuRefreshCw aria-hidden="true" />Làm mới</button></div> : null}
        {candidateLoading ? <div className="activity-empty">Đang tìm bài làm…</div> : candidateError ? <div className="activity-empty">{candidateError}</div> : null}
        {detailError ? <div className="activity-error submission-detail-error" role="alert">{detailError}</div> : null}
         {detailLoading ? <div className="activity-empty">Đang tải câu trả lời…</div> : detail ? <>
          <div className="submission-detail-summary">
            <div className="submission-meta-cell">
              <span title="Câu có dữ liệu trên server">Câu có dữ liệu</span>
              <strong>{detail.answerSummary.answeredCount} / {detail.answerSummary.questionCount}</strong>
              <span className="submission-progress" role="img" aria-label={`${detail.answerSummary.answeredCount} trên ${detail.answerSummary.questionCount} câu có dữ liệu trên server`}><i style={{ width: `${detail.answerSummary.questionCount ? Math.round(detail.answerSummary.answeredCount / detail.answerSummary.questionCount * 100) : 0}%` }} /></span>
            </div>
            {detail.submission.receiptId ? <div className="submission-meta-cell submission-receipt">
              <span>Biên nhận</span>
              <strong title={detail.submission.receiptId}>{detail.submission.receiptId}</strong>
              <button className="submission-copy" type="button" aria-label="Sao chép mã biên nhận" onClick={() => void copyReceipt(detail.submission.receiptId as string)}>{copied ? <LuCheck aria-hidden="true" /> : <LuCopy aria-hidden="true" />}</button>
            </div> : null}
            <div className="submission-meta-cell submission-meta-time">
              <span>{detail.submission.receiptId ? 'Nộp lúc' : 'Bắt đầu'}</span>
              <strong>{formatDate(detail.submission.receiptId ? detail.submission.submittedAt : detail.submission.startedAt)}</strong>
            </div>
            {candidateView ? <small className="submission-live-note"><i aria-hidden="true" />Tự cập nhật mỗi 10 giây</small> : null}
          </div>
          <div className="submission-question-list">{detail.exam.parts.map((part, partIndex) => {
            const partQuestions = part.sections.reduce((count, section) => count + section.items.length, 0);
            return <section className="submission-part" key={`${part.title}-${partIndex}`}>
              <header><span className="submission-part-no">{String(partIndex + 1).padStart(2, '0')}</span><h3>{part.title}</h3><span className="submission-part-count">{partQuestions} câu</span></header>
              {part.sections.map((section, sectionIndex) => <div className="submission-section" key={`${section.title}-${sectionIndex}`}><div className="submission-section-head"><strong>{section.title}</strong>{section.instructions ? <span>{plainText(section.instructions)}</span> : null}</div>
                {section.items.map((question) => <article className="submission-question" key={question.sourceId}>
                  <div className="submission-question-head"><span className="submission-question-no">Câu {question.itemNo}</span><span className={`submission-mode ${question.responseMode === 'SPEAK_ALOUD' ? 'speak' : 'write'}`}>{question.responseMode === 'SPEAK_ALOUD' ? <LuMic aria-hidden="true" /> : <LuPenLine aria-hidden="true" />}{question.responseMode === 'SPEAK_ALOUD' ? 'Nói' : 'Viết'}</span></div>
                  {question.promptText ? <p className="submission-prompt">{plainText(question.promptText)}</p> : null}
                  {question.answer.written ? <div className="submission-written-answer"><small>CÂU TRẢ LỜI VIẾT · {formatDate(question.answer.written.updatedAt)}</small><pre>{question.answer.written.text || 'Sinh viên để trống câu trả lời.'}</pre></div> : null}
                  {question.answer.recordings.length ? <div className="submission-audio-answers"><small>BẢN GHI ÂM</small>{question.answer.recordings.map((recording) => <div className="submission-audio-row" key={recording.id}><span className={`recording-status ${recording.status.toLowerCase()}`}>{recordingLabels[recording.status] ?? recording.status}{recording.selected ? ' · Bản được chọn' : ''}</span><span>{formatDate(recording.recordedAt)} · {formatDuration(recording.durationMs)} · {formatSize(recording.byteSize)}</span><button className="button secondary" type="button" disabled={recording.status !== 'VERIFIED'} onClick={() => void getAudioUrl(recording).catch((reason: unknown) => setDetailError(reason instanceof Error ? reason.message : 'Không tải được audio.'))}><LuHeadphones aria-hidden="true" />Nghe</button><button className="button secondary icon-button" type="button" aria-label="Tải audio" disabled={recording.status !== 'VERIFIED'} onClick={() => void downloadAudio(recording)}><LuDownload aria-hidden="true" /></button>{audioUrls[recording.id] ? <audio controls preload="metadata" src={audioUrls[recording.id]}>Trình duyệt không hỗ trợ audio.</audio> : null}</div>)}</div> : null}
                  {!question.answer.written && !question.answer.recordings.length ? <div className="submission-no-answer"><LuMinus aria-hidden="true" />Chưa có câu trả lời được lưu cho câu này.</div> : null}
                </article>)}
              </div>)}
            </section>;
          })}</div>
        </> : null}
      </section>
    </div>, document.body) : null}
  </>;
}
