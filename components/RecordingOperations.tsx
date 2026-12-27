'use client';

import { useCallback, useEffect, useState } from 'react';
import { LuArchiveX, LuCheck, LuHourglass, LuInbox, LuRefreshCw, LuRotateCcw, LuRotateCw, LuSend, LuShieldAlert } from 'react-icons/lu';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
type StatusCounts = Record<'DECLARED' | 'UPLOADED' | 'VERIFIED' | 'HASH_MISMATCH' | 'MISSING' | 'EXPIRED', number>;
type OperationsSnapshot = {
  sampledAt: string;
  pipeline: {
    statusCounts: StatusCounts;
    verificationBacklog: number;
    pendingCount: number;
    undispatchedCount: number;
    oldestPendingAgeMs: number;
    retryCount: number;
    errorCounts: Record<string, number>;
    outboxUnpublishedCount: number;
    outboxOldestAgeMs: number;
    averageVerifyLatencyMs: number;
    p95VerifyLatencyMs: number;
    stuckUploadedCount: number;
    stuckUploadedRecent: {
      recordingId: string;
      uploadedAt: string;
      ageMs: number;
      sessionCode: string | null;
      sessionName: string | null;
      examCode: string | null;
      candidateName: string | null;
      studentRef: string | null;
      questionId: string;
      questionLabel: string | null;
    }[];
    stuckDeclaredCount: number;
  };
  deadLetter: { count: number; recent: { id: string; recordingId: string | null; createdAt: string; error: string; attempts: number | null }[] };
  alerts: { code: string; severity: 'warning' | 'critical' | string; message: string }[];
};

const dateLabel = (value: string) => new Date(value).toLocaleString('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
const durationLabel = (value: number) => {
  if (!Number.isFinite(value) || value <= 0) return '—';
  if (value < 1_000) return `${Math.round(value)} ms`;
  const seconds = Math.round(value / 1_000);
  return seconds < 60 ? `${seconds} giây` : `${Math.floor(seconds / 60)} phút ${seconds % 60} giây`;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
    headers: { ...(init?.body ? { 'content-type': 'application/json' } : {}), ...init?.headers },
  });
  if (response.status === 401) {
    window.location.assign('/login');
    throw new Error('Phiên đăng nhập đã hết hạn.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(body.error ?? `Yêu cầu thất bại (HTTP ${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export default function RecordingOperations() {
  const [snapshot, setSnapshot] = useState<OperationsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [streamStatus, setStreamStatus] = useState<'connecting' | 'live' | 'reconnecting'>('connecting');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [replayTarget, setReplayTarget] = useState<string | null>(null);
  const [replayReason, setReplayReason] = useState('');
  const [replaying, setReplaying] = useState(false);
  const [reconcileTarget, setReconcileTarget] = useState<string | null>(null);
  const [reconcileReason, setReconcileReason] = useState('');
  const [reconciling, setReconciling] = useState(false);
  const [queueTab, setQueueTab] = useState<'stuck' | 'dead-letter'>('stuck');

  const refresh = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      setSnapshot(await request<OperationsSnapshot>('/api/v1/recording-operations'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được tình trạng queue.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let fallbackTimer: number | undefined;
    const stopFallback = () => {
      if (fallbackTimer !== undefined) {
        window.clearInterval(fallbackTimer);
        fallbackTimer = undefined;
      }
    };
    const source = new EventSource(`${API}/api/v1/recording-operations/stream`, { withCredentials: true });
    source.onopen = () => {
      setStreamStatus('live');
      stopFallback();
    };
    source.addEventListener('snapshot', (event) => {
      try {
        setSnapshot(JSON.parse((event as MessageEvent<string>).data) as OperationsSnapshot);
        setLoading(false);
        setRefreshing(false);
        setError('');
        setStreamStatus('live');
        stopFallback();
      } catch {
        setError('Không đọc được dữ liệu cập nhật trực tiếp từ máy chủ.');
      }
    });
    source.addEventListener('stream_error', () => setStreamStatus('reconnecting'));
    source.onerror = () => {
      setStreamStatus('reconnecting');
      if (fallbackTimer === undefined) fallbackTimer = window.setInterval(() => void refresh(true), 10_000);
    };
    return () => {
      source.close();
      stopFallback();
    };
  }, [refresh]);

  const submitReplay = async (recordingId: string, deadLetterId: string) => {
    const reason = replayReason.trim();
    if (!reason || replaying) return;
    setReplaying(true);
    setError('');
    setNotice('');
    try {
      const result = await request<{ replayed: boolean; duplicate: boolean; recordingId: string }>('/api/v1/recording-operations/replay', {
        method: 'POST',
        body: JSON.stringify({ recordingId, deadLetterId, reason }),
      });
      setNotice(result.duplicate
        ? 'Yêu cầu replay này đã được ghi nhận trước đó; không tạo thêm tác vụ.'
        : 'Đã đưa bản ghi trở lại queue xác minh. Nhật ký lỗi gốc vẫn được giữ lại.');
      setReplayTarget(null);
      setReplayReason('');
      await refresh(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Replay thất bại. Kiểm tra trạng thái bản ghi rồi thử lại.');
    } finally {
      setReplaying(false);
    }
  };

  const submitReconcile = async (recordingId: string) => {
    const reason = reconcileReason.trim();
    if (!reason || reconciling) return;
    setReconciling(true);
    setError('');
    setNotice('');
    try {
      const result = await request<{ reconciled: boolean; duplicate: boolean; recordingId: string }>('/api/v1/recording-operations/reconcile', {
        method: 'POST',
        body: JSON.stringify({ recordingId, reason }),
      });
      setNotice(result.duplicate
        ? 'Đối soát cho bản ghi này đã được xếp hàng trước đó; không tạo thêm tác vụ.'
        : result.reconciled
          ? 'Đã đưa bản ghi còn thiếu vào queue xác minh sau khi đối chiếu object.'
          : 'Bản ghi đã được xử lý hoặc không còn đủ điều kiện; không tạo tác vụ mới.');
      setReconcileTarget(null);
      setReconcileReason('');
      await refresh(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Đối soát thất bại. Kiểm tra trạng thái bản ghi rồi thử lại.');
    } finally {
      setReconciling(false);
    }
  };

  const pipeline = snapshot?.pipeline;
  const stuckCount = pipeline?.stuckUploadedCount ?? 0;
  const deadCount = snapshot?.deadLetter.count ?? 0;
  const showStuck = stuckCount > 0;
  const showDead = deadCount > 0;
  const activeQueue = showStuck && showDead ? queueTab : showStuck ? 'stuck' : 'dead-letter';
  const verifiedCount = pipeline?.statusCounts.VERIFIED ?? 0;
  const metrics = pipeline && snapshot ? [
    { key: 'backlog', icon: LuInbox, label: 'Backlog xác minh', value: pipeline.verificationBacklog as number | string, note: pipeline.verificationBacklog > 0 ? `${pipeline.pendingCount} đang giữ · ${pipeline.undispatchedCount} chưa nhận` : '', tone: pipeline.verificationBacklog > 0 ? 'warn' : 'ok' },
    { key: 'pending', icon: LuHourglass, label: 'Pending lâu nhất', value: durationLabel(pipeline.oldestPendingAgeMs), note: pipeline.pendingCount > 0 ? `${pipeline.pendingCount} tác vụ đang giữ` : '', tone: pipeline.pendingCount > 0 ? 'warn' : 'ok' },
    { key: 'retry', icon: LuRotateCw, label: 'Lượt retry', value: pipeline.retryCount as number | string, note: '', tone: pipeline.retryCount > 0 ? 'warn' : 'ok' },
    { key: 'dead', icon: LuArchiveX, label: 'Dead-letter', value: deadCount as number | string, note: '', tone: deadCount > 0 ? 'danger' : 'ok' },
    { key: 'outbox', icon: LuSend, label: 'Outbox chưa phát', value: pipeline.outboxUnpublishedCount as number | string, note: pipeline.outboxUnpublishedCount > 0 ? `Cũ nhất ${durationLabel(pipeline.outboxOldestAgeMs)}` : '', tone: pipeline.outboxUnpublishedCount > 0 ? 'warn' : 'ok' },
  ] : [];
  const queueClear = Boolean(snapshot) && !showStuck && !showDead;

  return <>
    <section className="page-heading recording-ops-heading">
      <div><p className="eyebrow">VẬN HÀNH HỆ THỐNG</p><h1>Queue xác minh audio</h1></div>
      <div className="recording-ops-sampled"><span className={`ops-live-dot ${streamStatus === 'live' ? 'connected' : 'disconnected'}`} />{streamStatus === 'live' ? `Trực tiếp · ${snapshot ? dateLabel(snapshot.sampledAt) : 'đang nhận dữ liệu'}` : streamStatus === 'connecting' ? 'Đang kết nối luồng…' : 'Đang kết nối lại · cập nhật dự phòng'}<button className="button secondary compact" type="button" disabled={refreshing || loading} onClick={() => void refresh(true)}><LuRefreshCw aria-hidden="true" className={refreshing ? 'ops-spin' : ''} />Làm mới</button></div>
    </section>

    {error ? <div className="flash error" role="alert">{error}</div> : null}
    {notice ? <div className="flash success" role="status"><LuCheck aria-hidden="true" />{notice}</div> : null}

    {snapshot?.alerts.length ? <section className={`recording-ops-alerts ${snapshot.alerts.some((alert) => alert.severity === 'critical') ? 'has-critical' : ''}`} aria-label="Cảnh báo vận hành">
      {snapshot.alerts.map((alert) => <article className={`recording-ops-alert ${alert.severity === 'critical' ? 'critical' : 'warning'}`} key={alert.code}>
        <LuShieldAlert aria-hidden="true" /><span className="recording-ops-alert-level">{alert.severity === 'critical' ? 'Cần xử lý' : 'Theo dõi'}</span><span className="recording-ops-alert-message">{alert.message}</span><code>{alert.code}</code>
      </article>)}
    </section> : null}

    {metrics.length ? <section className="recording-ops-metrics" aria-label="Chỉ số queue">
      {metrics.map((item) => {
        const Icon = item.icon;
        return <article className={`recording-ops-metric tone-${item.tone}`} key={item.key}>
          <span className="recording-ops-metric-head"><i className="recording-ops-metric-icon"><Icon aria-hidden="true" /></i>{item.label}</span>
          <strong>{loading ? '…' : typeof item.value === 'number' ? item.value.toLocaleString('vi-VN') : item.value}</strong>{item.note ? <small>{item.note}</small> : null}
        </article>;
      })}
    </section> : loading ? <div className="recording-ops-metrics loading">Đang tải chỉ số queue…</div> : null}

    <section className="panel recording-ops-panel">
      <div className="recording-ops-panel-heading"><h2>Trạng thái bản ghi</h2><div className="recording-ops-latency" aria-label="Thống kê thời gian xác minh"><span title="Thời gian xác minh trung bình">TB <strong>{durationLabel(pipeline?.averageVerifyLatencyMs ?? 0)}</strong></span><span title="95% bản ghi được xác minh trong khoảng thời gian này">P95 <strong>{durationLabel(pipeline?.p95VerifyLatencyMs ?? 0)}</strong></span></div></div>
      <div className="recording-ops-statuses">
        {([['DECLARED', 'Đã khai báo'], ['UPLOADED', 'Đã upload'], ['VERIFIED', 'Đã xác minh'], ['HASH_MISMATCH', 'Sai checksum'], ['MISSING', 'Thiếu file'], ['EXPIRED', 'Hết hạn']] as const).map(([key, label]) => {
          const count = pipeline?.statusCounts[key] ?? 0;
          const isError = key === 'HASH_MISMATCH' || key === 'MISSING' || key === 'EXPIRED';
          return <span className={`recording-ops-status status-${key.toLowerCase()}${isError && count ? ' has-error' : ''}`} key={key}><i aria-hidden="true" /><span>{label}</span><strong>{loading ? '…' : count.toLocaleString('vi-VN')}</strong></span>;
        })}
      </div>
      {pipeline ? <p className="recording-ops-subnote">Chờ upload: <strong>{pipeline.stuckDeclaredCount.toLocaleString('vi-VN')}</strong><i aria-hidden="true" />Upload chờ xử lý quá ngưỡng: <strong>{stuckCount.toLocaleString('vi-VN')}</strong><i aria-hidden="true" />Đã xác minh: <strong>{verifiedCount.toLocaleString('vi-VN')}</strong></p> : null}
    </section>

    {queueClear ? <div className="recording-ops-health" role="status"><LuCheck aria-hidden="true" /><strong>Hàng đợi xác minh trống</strong><span>Không bản ghi treo · không dead-letter</span></div> : null}

    {showStuck || showDead ? <>
      {showStuck && showDead ? <div className="recording-ops-queue-tabs" role="tablist" aria-label="Bản ghi cần xử lý">
        <button type="button" role="tab" aria-selected={activeQueue === 'stuck'} aria-controls="recording-ops-stuck-panel" className={activeQueue === 'stuck' ? 'active' : ''} onClick={() => setQueueTab('stuck')}>
          Chờ xác minh <span>{stuckCount.toLocaleString('vi-VN')}</span>
        </button>
        <button type="button" role="tab" aria-selected={activeQueue === 'dead-letter'} aria-controls="recording-ops-dead-letter-panel" className={activeQueue === 'dead-letter' ? 'active' : ''} onClick={() => setQueueTab('dead-letter')}>
          Dead-letter <span>{deadCount.toLocaleString('vi-VN')}</span>
        </button>
      </div> : null}

      {showStuck ? <section id="recording-ops-stuck-panel" role="tabpanel" hidden={activeQueue !== 'stuck'} className={`panel recording-ops-panel ${activeQueue === 'stuck' ? 'tab-transition' : ''}`}>
        <div className="recording-ops-panel-heading"><h2>Bản ghi chờ xác minh</h2><span className="directory-count">{stuckCount.toLocaleString('vi-VN')} bản ghi</span></div>
        {loading && !snapshot ? <div className="recording-ops-empty">Đang tải danh sách…</div> : pipeline?.stuckUploadedRecent.length ? <div className="recording-ops-table-wrap"><table className="recording-ops-table"><thead><tr><th>Ca thi / thí sinh</th><th>Vị trí trong đề</th><th>Tải lên lúc</th><th>Đang chờ</th><th>Mã bản ghi</th><th>Thao tác</th></tr></thead><tbody>
          {pipeline.stuckUploadedRecent.map((item) => <tr key={item.recordingId}>
            <td><div className="recording-ops-context"><strong>{item.sessionCode || 'Không rõ ca thi'}</strong><span>{item.sessionName || item.examCode || '—'}</span><b>{item.candidateName || 'Không rõ thí sinh'}</b><small>{item.studentRef || 'Chưa có MSSV'}</small></div></td>
            <td><div className="recording-ops-context"><strong>{item.questionLabel || 'Không tìm thấy câu trong đề đã ghim'}</strong><small title={item.questionId}>Mã câu: {item.questionId}</small></div></td>
            <td>{dateLabel(item.uploadedAt)}</td><td><strong>{durationLabel(item.ageMs)}</strong></td><td><code title={item.recordingId}>{item.recordingId}</code></td>
            <td>{reconcileTarget === item.recordingId ? <form className="recording-ops-replay-form" onSubmit={(event) => { event.preventDefault(); void submitReconcile(item.recordingId); }}>
              <label>Lý do đối soát<textarea value={reconcileReason} onChange={(event) => setReconcileReason(event.target.value)} required minLength={8} maxLength={500} rows={2} placeholder="Mô tả đã kiểm tra gì trước khi đối soát" /></label>
              <div><button className="button primary compact" type="submit" disabled={reconciling || reconcileReason.trim().length < 8}>{reconciling ? 'Đang đối soát…' : 'Xác nhận đối soát'}</button><button className="button secondary compact" type="button" disabled={reconciling} onClick={() => { setReconcileTarget(null); setReconcileReason(''); }}>Hủy</button></div>
            </form> : <button className="button secondary compact" type="button" onClick={() => { setReconcileTarget(item.recordingId); setReconcileReason(''); setNotice(''); }}>Kiểm tra &amp; gửi lại queue</button>}</td>
          </tr>)}
        </tbody></table></div> : <div className="recording-ops-empty compact"><LuCheck aria-hidden="true" /><span>Không có bản upload bị treo.</span></div>}
      </section> : null}

      {showDead ? <section id="recording-ops-dead-letter-panel" role="tabpanel" hidden={activeQueue !== 'dead-letter'} className={`panel recording-ops-panel ${activeQueue === 'dead-letter' ? 'tab-transition' : ''}`}>
        <div className="recording-ops-panel-heading"><h2>Dead-letter</h2><span className="directory-count">{deadCount.toLocaleString('vi-VN')} mục</span></div>
        {loading && !snapshot ? <div className="recording-ops-empty">Đang tải hàng đợi…</div> : snapshot?.deadLetter.recent.length ? <div className="recording-ops-table-wrap"><table className="recording-ops-table"><thead><tr><th>Thời điểm</th><th>Recording ID</th><th>Số lần thử</th><th>Lỗi gần nhất</th><th>Thao tác</th></tr></thead><tbody>
          {snapshot.deadLetter.recent.map((item) => <tr key={item.id}>
            <td>{dateLabel(item.createdAt)}</td><td><code>{item.recordingId || '—'}</code></td><td>{item.attempts || '—'}</td><td className="recording-ops-error-cell">{item.error || 'Không có nội dung lỗi'}</td>
            <td>{!item.recordingId ? <span>Không đủ ID để replay</span> : replayTarget === item.id ? <form className="recording-ops-replay-form" onSubmit={(event) => { event.preventDefault(); void submitReplay(item.recordingId!, item.id); }}>
              <label>Lý do replay<textarea value={replayReason} onChange={(event) => setReplayReason(event.target.value)} required minLength={8} maxLength={240} rows={2} placeholder="Ví dụ: đã khôi phục kết nối MinIO và xác nhận object còn tồn tại" /></label>
              <div><button className="button primary compact" type="submit" disabled={replaying || replayReason.trim().length < 8}>{replaying ? 'Đang gửi…' : 'Xác nhận replay'}</button><button className="button secondary compact" type="button" disabled={replaying} onClick={() => { setReplayTarget(null); setReplayReason(''); }}>Hủy</button></div>
            </form> : <button className="button secondary compact" type="button" onClick={() => { setReplayTarget(item.id); setReplayReason(''); setNotice(''); }}><LuRotateCcw aria-hidden="true" />Replay có kiểm soát</button>}</td>
          </tr>)}
        </tbody></table></div> : <div className="recording-ops-empty compact"><LuCheck aria-hidden="true" /><span>Không có mục dead-letter nào gần đây.</span></div>}
      </section> : null}
    </> : null}
  </>;
}