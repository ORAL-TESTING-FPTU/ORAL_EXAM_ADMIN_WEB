'use client';

import { useEffect, useMemo, useState } from 'react';
import { LuClipboardList, LuRefreshCw, LuSearch } from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';
import DataTable from '@/components/DataTable';
import SubmissionDrawer, { submissionLabels } from '@/components/SubmissionDrawer';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
const PAGE_SIZES = [10, 20, 50];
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

export default function SubmissionLibrary({ sessions }: { sessions: SessionOption[] }) {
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

  useEffect(() => {
    const timeout = window.setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ limit: String(pageSize), offset: String((page - 1) * pageSize) });
    if (search) params.set('search', search);
    if (submissionStatus) params.set('status', submissionStatus);
    if (sessionId) params.set('sessionId', sessionId);
    setLoading(true);
    setError('');
    void apiRequest<{ submissions: SubmissionRow[]; total: number }>(`/api/v1/submissions?${params}`, { signal: controller.signal })
      .then((result) => { setRows(result.submissions); setTotal(result.total); })
      .catch((reason: unknown) => { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không tải được danh sách bài làm.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [search, submissionStatus, sessionId, pageSize, page, refreshKey]);

  useEffect(() => { setPage(1); }, [search, submissionStatus, sessionId, pageSize]);

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const sessionOptions = useMemo(() => [
    { value: '', label: 'Tất cả ca thi' },
    ...sessions.map((session) => ({ value: session.id, label: `${session.code} · ${session.name}`, searchText: `${session.code} ${session.name}` })),
  ], [sessions]);

  return <>
    <section className="page-heading submission-page-heading">
      <div><p className="eyebrow">BÀI THI THÍ SINH</p><h1>Bài làm</h1><p className="muted">Xem bài đã nộp và câu trả lời của sinh viên theo từng ca thi.</p></div>
      <div className="activity-total"><strong>{total}</strong><span>bài làm</span></div>
    </section>
    {error ? <div className="activity-error" role="alert">{error}</div> : null}
    <section className="panel submission-library-panel" aria-label="Danh sách bài làm">
      <section className="activity-toolbar submission-toolbar" aria-label="Lọc bài làm">
        <label className="activity-search"><LuSearch aria-hidden="true" /><input value={searchInput} onChange={(event) => { setSearchInput(event.target.value); setPage(1); }} placeholder="Tìm sinh viên, MSSV hoặc ca thi" aria-label="Tìm bài làm" /></label>
        <DropdownSelect ariaLabel="Lọc trạng thái nộp" value={submissionStatus} onChange={(value) => { setSubmissionStatus(value); setPage(1); }} options={[{ value: '', label: 'Tất cả trạng thái nộp' }, ...Object.entries(submissionLabels).map(([value, label]) => ({ value, label }))]} placeholder="Tất cả trạng thái nộp" />
        <DropdownSelect ariaLabel="Lọc theo ca thi" value={sessionId} onChange={(value) => { setSessionId(value); setPage(1); }} options={sessionOptions} placeholder="Tất cả ca thi" searchable searchPlaceholder="Tìm mã ca..." />
        <button className="button secondary activity-refresh" type="button" disabled={loading} onClick={() => setRefreshKey((value) => value + 1)}><LuRefreshCw aria-hidden="true" />Làm mới</button>
      </section>
      {loading && !rows.length ? <div className="activity-empty">Đang tải danh sách bài làm…</div> : rows.length ? <>
        <DataTable ariaLabel="Danh sách bài làm"><thead><tr><th>Thí sinh</th><th>Ca thi / mã đề</th><th>Đã trả lời</th><th>Trạng thái nộp</th><th /></tr></thead><tbody>
          {rows.map((row) => <tr key={row.id}>
            <td><div className="submission-student"><strong>{row.fullName}</strong><span>{row.studentUsername ?? row.candidateRef} · {row.candidateRef}</span></div></td>
            <td><div className="submission-session"><strong>{row.sessionCode} · {row.sessionName}</strong><span>{row.sessionSubject}{row.examCode ? ` · ${row.examCode}` : ''}</span></div></td>
            <td><span className="submission-answer-count">{row.answeredCount} câu <small>({row.writtenCount} viết · {row.audioCount} nói)</small></span></td>
            <td><span className={`submission-state ${row.submissionStatus.toLowerCase()}`}>{submissionLabels[row.submissionStatus] ?? row.submissionStatus}</span></td>
             <td><button className="button secondary submission-open" type="button" onClick={() => setSelectedId(row.id)}><LuClipboardList aria-hidden="true" />Xem bài làm</button></td>
          </tr>)}
        </tbody></DataTable>
        <div className="session-table-pagination"><span className="session-pagination-summary">Hiển thị <strong>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}</strong> trong <strong>{total}</strong> bài làm</span><div className="session-pagination-controls"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Trước</button><span>Trang <strong>{page}</strong> / {pageCount}</span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)}>Sau</button></div><label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số bài làm mỗi trang" value={String(pageSize)} onChange={(value) => { setPageSize(Number(value)); setPage(1); }} options={PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }))} placeholder="20" /></label></div>
      </> : <div className="activity-empty"><LuClipboardList aria-hidden="true" /><strong>{error ? 'Không thể tải bài làm' : 'Chưa có bài làm phù hợp'}</strong><span>{error ? 'Kiểm tra backend rồi chọn Làm mới.' : 'Các bài làm phát sinh trong ca thi sẽ xuất hiện tại đây.'}</span></div>}
    </section>

    {selectedId ? <SubmissionDrawer submissionId={selectedId} onClose={() => setSelectedId('')} /> : null}
  </>;
}