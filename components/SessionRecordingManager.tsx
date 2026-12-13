'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LuChevronDown, LuDownload, LuHeadphones, LuRefreshCw, LuSearch } from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';

type Recording = {
  id: string;
  questionId: string;
  questionLabel: string;
  status: string;
  late: boolean;
  contentType: string;
  byteSize: number;
  durationMs: number;
  recordedAt: string;
  uploadedAt: string | null;
  playable: boolean;
};

type RecordingCandidate = {
  id: string;
  candidateRef: string;
  fullName: string;
  studentUsername: string | null;
  submissionId: string | null;
  submissionStatus: string | null;
  recordings: Recording[];
};

const statusLabels: Record<string, string> = {
  DECLARED: 'Đang chờ tải lên',
  UPLOADED: 'Đã tải lên',
  VERIFIED: 'Đã xác minh',
  HASH_MISMATCH: 'Sai checksum',
  MISSING: 'Thiếu file',
  EXPIRED: 'Hết hạn',
};

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(milliseconds: number) {
  const seconds = Math.max(0, Math.round(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });
}

export default function SessionRecordingManager({ sessionId }: { sessionId: string }) {
  const [candidates, setCandidates] = useState<RecordingCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'late' | 'missing'>('all');
  const [error, setError] = useState('');
  const [activeRecordingId, setActiveRecordingId] = useState('');
  const [loadingRecordingId, setLoadingRecordingId] = useState('');
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [expandedCandidates, setExpandedCandidates] = useState<Record<string, boolean>>({});
  const audioUrlsRef = useRef<Record<string, string>>({});

  useEffect(() => () => {
    Object.values(audioUrlsRef.current).forEach((url) => URL.revokeObjectURL(url));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    void fetch(`${API}/api/v1/exam-sessions/${encodeURIComponent(sessionId)}/recordings`, {
      credentials: 'include', cache: 'no-store', signal: controller.signal,
    }).then(async (response) => {
      if (response.status === 401) {
        window.location.assign('/login');
        throw new Error('Phiên đăng nhập đã hết hạn.');
      }
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error ?? `Không tải được danh sách bản ghi (HTTP ${response.status}).`);
      }
      const result = await response.json() as { candidates: RecordingCandidate[] };
      setCandidates(result.candidates);
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không tải được danh sách bản ghi.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [sessionId, refreshKey]);

  const totalRecordings = candidates.reduce((total, candidate) => total + candidate.recordings.length, 0);
  const verifiedRecordings = candidates.reduce((total, candidate) => total + candidate.recordings.filter((recording) => recording.status === 'VERIFIED').length, 0);
  const uploadedRecordings = candidates.reduce((total, candidate) => total + candidate.recordings.filter((recording) => recording.status === 'UPLOADED').length, 0);
  const visibleCandidates = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('vi-VN');
    return candidates.flatMap((candidate) => {
      const matchesSearch = !term || `${candidate.fullName} ${candidate.candidateRef} ${candidate.studentUsername ?? ''}`.toLocaleLowerCase('vi-VN').includes(term);
      if (!matchesSearch) return [];
      const recordings = statusFilter === 'late'
        ? candidate.recordings.filter((recording) => recording.late)
        : statusFilter === 'missing'
          ? candidate.recordings.filter((recording) => recording.status === 'MISSING')
          : candidate.recordings;
      return statusFilter !== 'all' && recordings.length === 0 ? [] : [{ ...candidate, recordings }];
    });
  }, [candidates, search, statusFilter]);

  const getAudioUrl = useCallback(async (recordingId: string) => {
    const cached = audioUrlsRef.current[recordingId];
    if (cached) return cached;
    const response = await fetch(
      `${API}/api/v1/exam-sessions/${encodeURIComponent(sessionId)}/recordings/${encodeURIComponent(recordingId)}/content`,
      { credentials: 'include', cache: 'no-store' },
    );
    if (response.status === 401) {
      window.location.assign('/login');
      throw new Error('Phiên đăng nhập đã hết hạn.');
    }
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error ?? `Không tải được file audio (HTTP ${response.status}).`);
    }
    const url = URL.createObjectURL(await response.blob());
    audioUrlsRef.current[recordingId] = url;
    setAudioUrls((current) => ({ ...current, [recordingId]: url }));
    return url;
  }, [sessionId]);

  async function listenTo(recording: Recording) {
    setError('');
    setLoadingRecordingId(recording.id);
    try {
      await getAudioUrl(recording.id);
      setActiveRecordingId((current) => current === recording.id ? '' : recording.id);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không mở được file audio.');
    } finally {
      setLoadingRecordingId('');
    }
  }

  async function download(recording: Recording, candidate: RecordingCandidate) {
    setError('');
    setLoadingRecordingId(recording.id);
    try {
      const url = await getAudioUrl(recording.id);
      const extension = { 'audio/ogg': 'ogg', 'audio/webm': 'webm', 'audio/mp4': 'm4a' }[recording.contentType] ?? 'audio';
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${candidate.candidateRef}-${recording.id}.${extension}`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không tải được file audio.');
    } finally {
      setLoadingRecordingId('');
    }
  }

  return <section className="recording-manager" aria-label="Quản lý audio thí sinh">
    <div className="recording-manager-head">
      <div>
        <h3>Audio bài thi</h3>
        <p>Danh sách bản ghi theo thí sinh. File được lưu dưới dạng audio gốc trên kho của hệ thống.</p>
      </div>
      <button className="button secondary activity-refresh" type="button" disabled={loading} onClick={() => setRefreshKey((value) => value + 1)}>
        <LuRefreshCw aria-hidden="true" />Làm mới
      </button>
    </div>

    <div className="recording-summary" aria-label="Tổng quan bản ghi">
      <div><span>Tổng bản ghi</span><strong>{totalRecordings}</strong></div>
      <div><span>Đã tải lên</span><strong>{uploadedRecordings}</strong></div>
      <div><span>Đã xác minh</span><strong>{verifiedRecordings}</strong></div>
    </div>

    <label className="recording-search"><LuSearch aria-hidden="true" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm sinh viên theo tên hoặc MSSV" /></label>
    <DropdownSelect
      className="recording-status-filter"
      ariaLabel="Lọc trạng thái bản ghi"
      value={statusFilter}
      onChange={(value) => setStatusFilter(value as typeof statusFilter)}
      placeholder="Tất cả bản ghi"
      options={[
        { value: 'all', label: 'Tất cả bản ghi' },
        { value: 'late', label: 'Nộp trễ' },
        { value: 'missing', label: 'Thiếu file' },
      ]}
    />
    {error ? <div className="recording-error" role="alert">{error}</div> : null}
    {loading ? <div className="recording-empty">Đang tải danh sách bản ghi…</div>
      : visibleCandidates.length ? <div className="recording-candidates">{visibleCandidates.map((candidate) => {
        const isExpanded = Boolean(expandedCandidates[candidate.id]);
        const panelId = `recordings-candidate-${sessionId}-${candidate.id}`;
        return <article className="recording-candidate" key={candidate.id}>
        <button
          className={`recording-candidate-head recording-candidate-toggle${isExpanded ? ' expanded' : ''}`}
          type="button"
          aria-expanded={isExpanded}
          aria-controls={panelId}
          onClick={() => {
            setExpandedCandidates((current) => ({ ...current, [candidate.id]: !current[candidate.id] }));
            if (isExpanded && candidate.recordings.some((recording) => recording.id === activeRecordingId)) setActiveRecordingId('');
          }}
        >
          <div><strong>{candidate.fullName}</strong><span>{candidate.studentUsername ?? candidate.candidateRef} · {candidate.candidateRef}</span></div>
          <span className="recording-candidate-count">{candidate.recordings.length} bản ghi</span>
          <LuChevronDown className="recording-candidate-chevron" aria-hidden="true" />
        </button>
        <div className="recording-candidate-body" id={panelId} hidden={!isExpanded}>
        {candidate.recordings.length ? <div className="recording-list">{candidate.recordings.map((recording, index) => <div className="recording-row" key={recording.id}>
          <div className="recording-row-main">
            <span className="recording-order">{String(index + 1).padStart(2, '0')}</span>
            <div className="recording-meta">
              <strong>{recording.questionLabel}</strong>
              <span>{formatDate(recording.recordedAt)} · {formatDuration(recording.durationMs)} · {formatSize(recording.byteSize)} · {recording.contentType}</span>
            </div>
            <span className={`recording-status ${recording.late ? "late" : recording.status.toLowerCase()}`}>{recording.late ? "Nộp trễ" : statusLabels[recording.status] ?? recording.status}</span>
            <div className="recording-actions">
              <button className="button secondary" type="button" disabled={!recording.playable || loadingRecordingId === recording.id} onClick={() => void listenTo(recording)}>
                <LuHeadphones aria-hidden="true" />{loadingRecordingId === recording.id ? 'Đang tải…' : activeRecordingId === recording.id ? 'Đang nghe' : 'Nghe'}
              </button>
              <button className="button secondary icon-button" type="button" aria-label={`Tải audio của ${candidate.fullName}`} title="Tải file audio" disabled={!recording.playable || loadingRecordingId === recording.id} onClick={() => void download(recording, candidate)}>
                <LuDownload aria-hidden="true" />
              </button>
            </div>
          </div>
          {activeRecordingId === recording.id && audioUrls[recording.id] ? <div className="recording-player"><audio controls autoPlay preload="metadata" src={audioUrls[recording.id]}>Trình duyệt không hỗ trợ phát audio.</audio></div> : null}
        </div>)}</div> : <div className="recording-candidate-empty">Sinh viên này chưa có bản ghi audio trong ca.</div>}
        </div>
      </article>})}</div>
        : <div className="recording-empty"><LuHeadphones aria-hidden="true" /><strong>Không có thí sinh phù hợp</strong><span>Thử từ khóa tên hoặc mã sinh viên khác.</span></div>}
  </section>;
}
