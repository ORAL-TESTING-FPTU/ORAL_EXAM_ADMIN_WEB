'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  LuActivity,
  LuCheck,
  LuChevronDown,
  LuCopy,
  LuDatabase,
  LuDownload,
  LuHardDrive,
  LuLock,
  LuRefreshCw,
  LuSearch,
  LuServer,
  LuShieldCheck,
  LuSlidersHorizontal,
  LuTrash2,
  LuTriangleAlert,
  LuX,
} from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
const PAGE_SIZES = [10, 20, 50];
const databaseColumnLabels: Record<string, string> = {
  id: 'Mã', sessionId: 'Mã ca thi', candidateRef: 'MSSV', fullName: 'Họ và tên',
  attendanceStatus: 'Trạng thái', createdAt: 'Thời điểm tạo', updatedAt: 'Cập nhật lúc',
  email: 'Email', username: 'Tài khoản', role: 'Vai trò', isActive: 'Trạng thái',
  code: 'Mã ca', name: 'Tên ca thi', subject: 'Môn thi', status: 'Trạng thái',
  startsAt: 'Bắt đầu', endsAt: 'Kết thúc', examCode: 'Mã đề', examRevision: 'Phiên bản đề',
  receiptId: 'Mã biên nhận', questionId: 'Mã câu hỏi', byteSize: 'Dung lượng',
  contentType: 'Định dạng', objectLocked: 'Đã khóa file', recordedAt: 'Thời điểm ghi âm',
  verifiedAt: 'Thời điểm xác minh', eventType: 'Loại sự kiện', aggregateId: 'Mã đối tượng',
  publishedAt: 'Thời điểm xử lý', student: 'Tài khoản sinh viên', sessionCode: 'Mã ca',
  action: 'Thao tác', source: 'Nguồn', part: 'Phần', section: 'Mục', question: 'Câu',
  actorEmail: 'Người thực hiện', bucket: 'Bucket', objectKey: 'Đường dẫn file', reason: 'Lý do',
  result: 'Kết quả',
};
const databaseStatusLabels: Record<string, string> = {
  PENDING: 'Chờ xử lý', IN_PROGRESS: 'Đang làm bài', SUBMITTED: 'Đã nộp',
  COMPLETED: 'Hoàn thành', VERIFIED: 'Đã xác minh', UPLOADED: 'Đã tải lên',
  DECLARED: 'Đã khai báo', FAILED: 'Thất bại', EXPIRED: 'Hết hạn',
};
const databaseStatusTones: Record<string, string> = {
  PENDING: 'amber', IN_PROGRESS: 'amber', SUBMITTED: 'blue', COMPLETED: 'green',
  VERIFIED: 'green', UPLOADED: 'blue', DECLARED: 'blue', FAILED: 'red', EXPIRED: 'red',
};
type ConsoleTab = 'health' | 'storage' | 'database';
type HealthService = { status: 'healthy' | 'unavailable'; latencyMs: number; error?: string; version?: string; sizeBytes?: number; response?: string };
type HealthSnapshot = {
  status: 'healthy' | 'degraded'; checkedAt: string;
  components: { api: HealthService; database: HealthService; redis: HealthService; storage: Array<HealthService & { name: string; purpose: string; deletable: boolean }> };
};
type Bucket = { name: string; purpose: string; deletable: boolean };
type StoredObject = { key: string; sizeBytes: number; lastModified: string | null; etag: string | null; storageClass: string; sessionCode?: string | null; sessionName?: string | null; studentRef?: string | null; studentName?: string | null; questionId?: string | null; recordingStatus?: string | null; objectLocked?: boolean | null; exists?: boolean };
type ObjectPage = { bucket: string; objects: StoredObject[]; truncated: boolean; continuationToken: string | null; filtered?: boolean; total?: number };
type DatabaseTable = { name: string; label: string; rowCount: number };
type DatabaseRows = { table: string; page: number; pageSize: number; total: number; columns: string[]; rows: Array<Record<string, unknown>> };

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, { credentials: 'include', cache: 'no-store', ...init });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const messages: Record<string, string> = {
      UNAUTHENTICATED: 'Phiên đăng nhập đã hết hạn.', FORBIDDEN: 'Chỉ Quản trị viên được dùng chức năng này.',
      UNKNOWN_BUCKET: 'Bucket không nằm trong danh sách được phép.', OBJECT_NOT_FOUND: 'Không tìm thấy file tạm.',
      TABLE_NOT_AVAILABLE: 'Bảng này không nằm trong danh sách an toàn.', EXPORT_LIMIT_EXCEEDED: 'Lượt xuất vượt quá 5.000 dòng.',
    };
    throw new Error(messages[body.error] ?? `Yêu cầu thất bại (HTTP ${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

function formatBytes(value: number) {
  if (!Number.isFinite(value) || value < 0) return '—';
  if (value < 1024) return `${value} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = value / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) { size /= 1024; unit += 1; }
  return `${size.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} ${units[unit]}`;
}

function formatDate(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }) : '—';
}
const timeLabel = (value: string) => new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
const dayLabel = (value: string) => new Date(value).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });

function formatDatabaseValue(column: string, value: unknown) {
  if (value == null) return '—';
  if (typeof value === 'boolean') return value ? 'Có' : 'Không';
  if (value instanceof Date) return formatDate(value.toISOString());
  if (typeof value === 'string') {
    if (/At$/.test(column) && !Number.isNaN(Date.parse(value))) return formatDate(value);
    return databaseStatusLabels[value] ?? value;
  }
  return String(value);
}

function isDatabaseIdentifier(column: string, value: unknown) {
  return typeof value === 'string' && /^(id|sessionId|aggregateId|receiptId)$/.test(column) && /^[\da-f-]{24,}$/i.test(value);
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function objectFileName(key: string) {
  return key.split('/').pop() || key;
}
function objectParentPath(key: string) {
  const parts = key.split('/');
  return parts.length > 1 ? parts.slice(0, -1).join('/') : '';
}

export default function SystemAdminConsole() {
  const [tab, setTab] = useState<ConsoleTab>('health');
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthError, setHealthError] = useState('');
  const [buckets, setBuckets] = useState<Bucket[]>([]);
  const [bucket, setBucket] = useState('');
  const [prefixInput, setPrefixInput] = useState('');
  const [prefix, setPrefix] = useState('');
  const [sessionInput, setSessionInput] = useState('');
  const [sessionFilter, setSessionFilter] = useState('');
  const [ownerInput, setOwnerInput] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [objectPage, setObjectPage] = useState<ObjectPage | null>(null);
  const [objectLoading, setObjectLoading] = useState(false);
  const [objectError, setObjectError] = useState('');
  const [objectTokens, setObjectTokens] = useState<Array<string | null>>([null]);
  const [objectPageIndex, setObjectPageIndex] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<StoredObject | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [tables, setTables] = useState<DatabaseTable[]>([]);
  const [selectedTable, setSelectedTable] = useState('');
  const [tableSearchInput, setTableSearchInput] = useState('');
  const [tableSearch, setTableSearch] = useState('');
  const [tablePage, setTablePage] = useState(1);
  const [tablePageSize, setTablePageSize] = useState(20);
  const [tableRows, setTableRows] = useState<DatabaseRows | null>(null);
  const [databaseLoading, setDatabaseLoading] = useState(false);
  const [databaseError, setDatabaseError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const copyTimeoutRef = useRef<number | undefined>(undefined);

  const loadHealth = useCallback(async () => {
    setHealthLoading(true);
    setHealthError('');
    try { setHealth(await api<HealthSnapshot>('/api/v1/system-admin/health')); }
    catch (error) { setHealthError(error instanceof Error ? error.message : 'Không tải được sức khỏe hệ thống.'); }
    finally { setHealthLoading(false); }
  }, []);

  const loadObjects = useCallback(async (pageToken = objectTokens[objectPageIndex]) => {
    if (!bucket) return;
    setObjectLoading(true);
    setObjectError('');
    try {
      const query = new URLSearchParams({ bucket, limit: '30' });
      if (prefix) query.set('prefix', prefix);
      if (sessionFilter) query.set('session', sessionFilter);
      if (ownerFilter) query.set('owner', ownerFilter);
      if (sessionFilter || ownerFilter) query.set('page', String(objectPageIndex + 1));
      else if (pageToken) query.set('continuationToken', pageToken);
      setObjectPage(await api<ObjectPage>(`/api/v1/system-admin/storage/objects?${query}`));
    } catch (error) { setObjectError(error instanceof Error ? error.message : 'Không tải được danh sách file.'); }
    finally { setObjectLoading(false); }
  }, [bucket, objectPageIndex, objectTokens, ownerFilter, prefix, sessionFilter]);

  const loadDatabase = useCallback(async () => {
    if (!selectedTable) return;
    setDatabaseLoading(true);
    setDatabaseError('');
    try {
      const query = new URLSearchParams({ page: String(tablePage), pageSize: String(tablePageSize) });
      if (tableSearch) query.set('search', tableSearch);
      setTableRows(await api<DatabaseRows>(`/api/v1/system-admin/database/tables/${encodeURIComponent(selectedTable)}/rows?${query}`));
    } catch (error) { setDatabaseError(error instanceof Error ? error.message : 'Không tải được dữ liệu bảng.'); }
    finally { setDatabaseLoading(false); }
  }, [selectedTable, tablePage, tablePageSize, tableSearch]);

  useEffect(() => {
    if (tab !== 'health') return;
    void loadHealth();
    const timer = window.setInterval(() => void loadHealth(), 15000);
    return () => window.clearInterval(timer);
  }, [tab, loadHealth]);

  useEffect(() => {
    if (tab !== 'storage') return;
    let cancelled = false;
    void api<Bucket[]>('/api/v1/system-admin/storage/buckets').then((items) => {
      if (cancelled) return;
      setBuckets(items);
      setBucket((current) => current || items[0]?.name || '');
    }).catch((error: unknown) => { if (!cancelled) setObjectError(error instanceof Error ? error.message : 'Không tải được bucket.'); });
    return () => { cancelled = true; };
  }, [tab]);

  useEffect(() => {
    if (tab === 'storage' && bucket) void loadObjects();
  }, [tab, bucket, prefix, objectPageIndex, objectTokens, loadObjects]);

  useEffect(() => {
    if (tab !== 'database') return;
    let cancelled = false;
    void api<{ tables: DatabaseTable[] }>('/api/v1/system-admin/database/tables').then(({ tables: items }) => {
      if (cancelled) return;
      setTables(items);
      setSelectedTable((current) => current || items[0]?.name || '');
    }).catch((error: unknown) => { if (!cancelled) setDatabaseError(error instanceof Error ? error.message : 'Không tải được danh mục bảng.'); });
    return () => { cancelled = true; };
  }, [tab]);

  useEffect(() => {
    if (tab === 'database' && selectedTable) void loadDatabase();
  }, [tab, selectedTable, tableSearch, tablePage, tablePageSize, loadDatabase]);

  useEffect(() => () => window.clearTimeout(copyTimeoutRef.current), []);

  const selectedBucket = useMemo(() => buckets.find((item) => item.name === bucket), [buckets, bucket]);
  const pageCount = Math.max(1, Math.ceil((tableRows?.total ?? 0) / tablePageSize));
  const activeFilterCount = [prefix, sessionFilter, ownerFilter].filter(Boolean).length;

  function applyObjectFilters() {
    setPrefix(prefixInput.trim()); setSessionFilter(sessionInput.trim()); setOwnerFilter(ownerInput.trim());
    setObjectTokens([null]); setObjectPageIndex(0);
  }

  function clearObjectFilters() {
    setPrefixInput(''); setPrefix(''); setSessionInput(''); setSessionFilter(''); setOwnerInput(''); setOwnerFilter('');
    setObjectTokens([null]); setObjectPageIndex(0);
  }

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopiedKey(id);
    window.clearTimeout(copyTimeoutRef.current);
    copyTimeoutRef.current = window.setTimeout(() => setCopiedKey(''), 1600);
  }

  async function downloadObject(item: StoredObject) {
    try {
      const query = new URLSearchParams({ bucket, key: item.key });
      const response = await fetch(`${API}/api/v1/system-admin/storage/download?${query}`, { credentials: 'include', cache: 'no-store' });
      if (!response.ok) throw new Error(`Không tải được file (HTTP ${response.status}).`);
      saveBlob(await response.blob(), item.key.split('/').pop() || 'file');
    } catch (error) { setObjectError(error instanceof Error ? error.message : 'Không tải được file.'); }
  }

  async function deleteTemporaryObject() {
    if (!pendingDelete || deleteReason.trim().length < 10) return;
    setDeleting(true);
    setObjectError('');
    try {
      await api('/api/v1/system-admin/storage/staging-objects', {
        method: 'DELETE', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: pendingDelete.key, reason: deleteReason.trim(), confirm: 'DELETE_TEMP_OBJECT' }),
      });
      setNotice('Đã xóa file tạm và ghi lại thao tác quản trị.');
      setPendingDelete(null);
      setDeleteReason('');
      await loadObjects();
    } catch (error) { setObjectError(error instanceof Error ? error.message : 'Không xóa được file tạm.'); }
    finally { setDeleting(false); }
  }

  async function exportTable() {
    if (!selectedTable) return;
    setExporting(true);
    setDatabaseError('');
    try {
      const query = new URLSearchParams();
      if (tableSearch) query.set('search', tableSearch);
      const response = await fetch(`${API}/api/v1/system-admin/database/tables/${encodeURIComponent(selectedTable)}/export.csv?${query}`, { credentials: 'include', cache: 'no-store' });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error === 'EXPORT_LIMIT_EXCEEDED' ? 'Lượt xuất vượt quá 5.000 dòng. Hãy thu hẹp từ khóa trước.' : `Không xuất được dữ liệu (HTTP ${response.status}).`);
      }
      saveBlob(await response.blob(), `${selectedTable}.csv`);
    } catch (error) { setDatabaseError(error instanceof Error ? error.message : 'Không xuất được dữ liệu.'); }
    finally { setExporting(false); }
  }

  function showTab(next: ConsoleTab) {
    setTab(next);
    setNotice('');
  }

  const busy = healthLoading || objectLoading || databaseLoading;

  return (
    <div className="sac">
      <section className="page-heading sac-heading">
        <div className="sac-heading-copy">
          <span className="sac-medallion" aria-hidden="true"><LuActivity /></span>
          <div>
            <p className="eyebrow">QUẢN TRỊ HỆ THỐNG</p>
            <h1>Trung tâm hệ thống</h1>
            <p className="muted">Kiểm tra dịch vụ, lưu trữ và dữ liệu vận hành.</p>
          </div>
        </div>
        <button className="button secondary sac-refresh" type="button" disabled={busy} onClick={() => tab === 'health' ? void loadHealth() : tab === 'storage' ? void loadObjects() : void Promise.all([api<{ tables: DatabaseTable[] }>('/api/v1/system-admin/database/tables').then(({ tables: items }) => setTables(items)), loadDatabase()])}>
          <LuRefreshCw aria-hidden="true" className={busy ? 'sac-spin' : undefined} />Làm mới
        </button>
      </section>

      <div className="sac-tabs" role="tablist" aria-label="Quản trị hệ thống">
        <button type="button" role="tab" aria-selected={tab === 'health'} className={tab === 'health' ? 'active' : ''} onClick={() => showTab('health')}>
          <LuActivity aria-hidden="true" />Sức khỏe
          {health ? <i className={`sac-tab-dot ${health.status}`} aria-hidden="true" /> : null}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'storage'} className={tab === 'storage' ? 'active' : ''} onClick={() => showTab('storage')}>
          <LuHardDrive aria-hidden="true" />MinIO
        </button>
        <button type="button" role="tab" aria-selected={tab === 'database'} className={tab === 'database' ? 'active' : ''} onClick={() => showTab('database')}>
          <LuDatabase aria-hidden="true" />CSDL
        </button>
      </div>

      {notice ? <div className="sac-notice" role="status"><LuCheck aria-hidden="true" /><span>{notice}</span><button type="button" aria-label="Đóng thông báo" onClick={() => setNotice('')}><LuX aria-hidden="true" /></button></div> : null}

      {tab === 'health' ? (
        <section className="panel sac-panel sac-health-panel">
          <div className="sac-panel-head">
            <div>
              <h2>Tình trạng dịch vụ</h2>
              <span className="sac-panel-sub">Kiểm tra lần cuối: {formatDate(health?.checkedAt)}</span>
            </div>
            <div className="sac-panel-head-tools">
              <span className="sac-auto-chip"><i aria-hidden="true" />Tự cập nhật 15s</span>
              <span className={`sac-overall ${health?.status ?? 'unknown'}`}><i aria-hidden="true" />{health?.status === 'healthy' ? 'Hoạt động bình thường' : health?.status === 'degraded' ? 'Có dịch vụ lỗi' : 'Chưa có dữ liệu'}</span>
            </div>
          </div>
          {healthError ? <div className="sac-error" role="alert"><LuTriangleAlert aria-hidden="true" /><span>{healthError}</span></div> : null}
          {healthLoading && !health ? (
            <div className="sac-skeleton" role="status" aria-label="Đang kiểm tra dịch vụ">{Array.from({ length: 5 }, (_, index) => <div className="sac-skeleton-card" key={index} style={{ animationDelay: `${index * 90}ms` }}><span /><span /><span /></div>)}</div>
          ) : (
            <div className="sac-health-grid">
              {[
                { key: 'api', label: 'API', icon: LuServer, value: health?.components.api },
                { key: 'database', label: 'PostgreSQL', icon: LuDatabase, value: health?.components.database },
                { key: 'redis', label: 'Redis', icon: LuActivity, value: health?.components.redis },
                ...(health?.components.storage ?? []).map((value, index) => ({ key: `storage-${index}`, label: value.purpose, icon: LuHardDrive, value })),
              ].map(({ key, label, icon: Icon, value }) => (
                <article className={`sac-health-card ${value?.status ?? 'unknown'}`} key={key}>
                  <div className="sac-health-card-top">
                    <span className="sac-health-icon"><Icon aria-hidden="true" /></span>
                    <span className={`sac-health-status ${value?.status ?? 'unknown'}`}><i aria-hidden="true" />{value?.status === 'healthy' ? 'Tốt' : value?.status === 'unavailable' ? 'Mất kết nối' : 'Đang kiểm tra'}</span>
                  </div>
                  <strong className="sac-health-name" title={label}>{label}</strong>
                  <span className="sac-health-latency">{value?.latencyMs != null ? <>{value.latencyMs}<small> ms</small></> : '—'}</span>
                  <span className="sac-health-detail" title={value?.status === 'unavailable' ? value.error : undefined}>
                    {value?.version ? `PostgreSQL ${value.version}` : value?.status === 'unavailable' ? `Lỗi: ${value.error ?? 'unknown'}` : value?.sizeBytes != null ? `${formatBytes(value.sizeBytes)} dữ liệu` : 'Đang phản hồi'}
                  </span>
                </article>
              ))}
            </div>
          )}
          <div className="sac-security-note"><LuShieldCheck aria-hidden="true" /><span>Trang này không hiển thị thông tin kết nối, khóa truy cập hoặc dữ liệu bí mật.</span></div>
        </section>
      ) : null}

      {tab === 'storage' ? (
        <section className="panel sac-panel sac-storage-panel">
          <div className="sac-toolbar">
            <DropdownSelect className="sac-bucket-select" portal ariaLabel="Bucket MinIO" value={bucket} onChange={(value) => { setBucket(value); setObjectTokens([null]); setObjectPageIndex(0); }} options={buckets.map((item) => ({ value: item.name, label: item.name, secondaryLabel: item.purpose }))} placeholder="Chọn bucket" />
            <label className="activity-search sac-search">
              <LuSearch aria-hidden="true" />
              <input value={prefixInput} onChange={(event) => setPrefixInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') applyObjectFilters(); }} placeholder="Tìm theo tiền tố hoặc mã file" aria-label="Tiền tố tìm file" />
              {prefixInput ? <button type="button" className="sac-search-clear" aria-label="Xóa từ khóa" onClick={() => { setPrefixInput(''); if (prefix) { setPrefix(''); setObjectTokens([null]); setObjectPageIndex(0); } }}><LuX aria-hidden="true" /></button> : null}
            </label>
            <button type="button" className={`sac-filter-toggle${filtersOpen || activeFilterCount ? ' on' : ''}`} aria-expanded={filtersOpen || activeFilterCount > 0} onClick={() => setFiltersOpen((open) => !open)}>
              <LuSlidersHorizontal aria-hidden="true" />Bộ lọc{activeFilterCount ? <span className="sac-filter-count">{activeFilterCount}</span> : null}
              <LuChevronDown aria-hidden="true" className="sac-filter-chevron" />
            </button>
            <button className="button secondary sac-apply" type="button" onClick={applyObjectFilters} disabled={objectLoading}><LuSearch aria-hidden="true" />Tìm</button>
          </div>
          {filtersOpen || activeFilterCount ? (
            <div className="sac-filters">
              <label><span>Ca thi</span><input value={sessionInput} onChange={(event) => setSessionInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') applyObjectFilters(); }} placeholder="Mã, tên hoặc ID ca thi" /></label>
              <label><span>Thí sinh</span><input value={ownerInput} onChange={(event) => setOwnerInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') applyObjectFilters(); }} placeholder="Họ tên, MSSV hoặc tài khoản" /></label>
              {activeFilterCount || prefixInput || sessionInput || ownerInput ? <button type="button" className="sac-clear-filters" onClick={clearObjectFilters} disabled={objectLoading}><LuX aria-hidden="true" />Xóa lọc</button> : null}
            </div>
          ) : null}
          {selectedBucket ? (
            <div className={`sac-bucket-note${selectedBucket.deletable ? ' deletable' : ''}`}>
              {selectedBucket.deletable ? <LuTrash2 aria-hidden="true" /> : <LuLock aria-hidden="true" />}
              <span><strong>{selectedBucket.name}</strong> · {selectedBucket.purpose}{selectedBucket.deletable ? ' — có thể xóa file tạm sau khi nhập lý do.' : ' — Object Lock bảo vệ file đã xác minh, chỉ đọc và tải xuống.'}</span>
            </div>
          ) : null}
          {objectError ? <div className="sac-error" role="alert"><LuTriangleAlert aria-hidden="true" /><span>{objectError}</span></div> : null}
          {objectLoading && !objectPage ? (
            <div className="sac-skeleton-rows" role="status" aria-label="Đang tải danh sách file">{Array.from({ length: 6 }, (_, index) => <div className="sac-skeleton-row" key={index} style={{ animationDelay: `${index * 80}ms` }}><span /><span /><span /><span /></div>)}</div>
          ) : objectPage?.objects.length ? (
            <>
              <div className={`sac-table-wrap${objectLoading ? ' is-refreshing' : ''}`}>
                <table className="sac-table sac-storage-table" aria-label="Danh sách file MinIO">
                  <thead><tr><th>File</th><th>Ca thi</th><th>Thí sinh</th><th>Dung lượng</th><th>Cập nhật</th><th aria-label="Thao tác" /></tr></thead>
                  <tbody>
                    {objectPage.objects.map((item) => (
                      <tr key={`${bucket}:${item.key}`}>
                        <td className="sac-file-cell">
                          <span className="sac-file-line">
                            <code className="sac-file-name" title={item.key}>{objectFileName(item.key)}</code>
                            <button type="button" className={`sac-copy${copiedKey === item.key ? ' copied' : ''}`} aria-label="Sao chép object key" title="Sao chép object key" onClick={() => void copyText(item.key, item.key)}>
                              {copiedKey === item.key ? <LuCheck aria-hidden="true" /> : <LuCopy aria-hidden="true" />}
                            </button>
                          </span>
                          {objectParentPath(item.key) ? <small className="sac-file-path" title={`ETag ${item.etag ?? '—'}${item.questionId ? ` · Câu hỏi ${item.questionId}` : ''}`}>{objectParentPath(item.key)}</small> : null}
                          {item.exists === false ? <span className="sac-chip red">Không tìm thấy trong MinIO</span> : null}
                        </td>
                        <td>{item.sessionCode || item.sessionName ? <span className="sac-two-line"><strong>{item.sessionCode ?? 'Ca thi'}</strong><small>{item.sessionName ?? ''}</small></span> : <span className="sac-dash">—</span>}</td>
                        <td>{item.studentName || item.studentRef ? <span className="sac-two-line"><strong>{item.studentName ?? 'Thí sinh'}</strong><small>{item.studentRef ?? ''}</small></span> : <span className="sac-dash">Không liên kết</span>}</td>
                        <td><span className="sac-two-line"><strong className="sac-size">{formatBytes(item.sizeBytes)}</strong><small>{item.storageClass}</small></span></td>
                        <td className="sac-time-cell">{item.lastModified ? <span className="sac-two-line"><strong>{timeLabel(item.lastModified)}</strong><small>{dayLabel(item.lastModified)}</small></span> : <span className="sac-dash">—</span>}</td>
                        <td className="sac-actions-cell">
                          {item.exists === false ? <span className="sac-chip red">Thiếu file</span> : (
                            <>
                              <button type="button" className="sac-icon-button" aria-label="Tải file xuống" title="Tải xuống" onClick={() => void downloadObject(item)}><LuDownload aria-hidden="true" /></button>
                              {selectedBucket?.deletable
                                ? <button type="button" className="sac-icon-button danger" aria-label="Xóa file tạm" title="Xóa file tạm" onClick={() => { setPendingDelete(item); setDeleteReason(''); }}><LuTrash2 aria-hidden="true" /></button>
                                : <span className="sac-lock" title="Được Object Lock bảo vệ"><LuLock aria-hidden="true" /></span>}
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="session-table-pagination sac-pagination">
                <span className="session-pagination-summary">{objectPage?.filtered ? `Hiển thị ${objectPage.total ? objectPageIndex * 30 + 1 : 0}–${Math.min((objectPageIndex + 1) * 30, objectPage.total ?? 0)} trong ${(objectPage.total ?? 0).toLocaleString('vi-VN')} file` : <>Trang <strong>{objectPageIndex + 1}</strong>{objectPage?.truncated ? ' · còn trang tiếp' : ''}</>}</span>
                <div className="session-pagination-controls">
                  <button type="button" disabled={objectPageIndex === 0 || objectLoading} onClick={() => setObjectPageIndex((page) => Math.max(0, page - 1))}>Trước</button>
                  {objectPage?.filtered ? <span>Trang <strong>{objectPageIndex + 1}</strong> / {Math.max(1, Math.ceil((objectPage.total ?? 0) / 30))}</span> : null}
                  <button type="button" disabled={!objectPage?.truncated || objectLoading} onClick={() => { if (objectPage?.filtered) { setObjectPageIndex((page) => page + 1); return; } if (!objectPage?.continuationToken) return; setObjectTokens((current) => [...current.slice(0, objectPageIndex + 1), objectPage.continuationToken]); setObjectPageIndex((page) => page + 1); }}>Sau</button>
                </div>
              </div>
            </>
          ) : (
            <div className="sac-empty"><LuHardDrive aria-hidden="true" /><strong>{objectLoading ? 'Đang tải file…' : 'Không có file phù hợp'}</strong><span>Đổi bucket, tiền tố, ca thi hoặc thí sinh để tìm file.</span></div>
          )}
        </section>
      ) : null}

      {tab === 'database' ? (
        <section className="panel sac-panel sac-database-panel">
          <div className="sac-toolbar">
            <DropdownSelect className="sac-table-select" portal searchable searchPlaceholder="Tìm bảng…" ariaLabel="Chọn bảng dữ liệu" value={selectedTable} onChange={(value) => { setSelectedTable(value); setTablePage(1); }} options={tables.map((item) => ({ value: item.name, label: item.label, secondaryLabel: `${item.rowCount.toLocaleString('vi-VN')} dòng`, searchText: `${item.name} ${item.label}` }))} placeholder="Chọn bảng" />
            <label className="activity-search sac-search">
              <LuSearch aria-hidden="true" />
              <input value={tableSearchInput} onChange={(event) => setTableSearchInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { setTableSearch(tableSearchInput.trim()); setTablePage(1); } }} placeholder="Tìm nội dung trong bảng" aria-label="Tìm trong bảng" />
              {tableSearchInput ? <button type="button" className="sac-search-clear" aria-label="Xóa từ khóa" onClick={() => { setTableSearchInput(''); if (tableSearch) { setTableSearch(''); setTablePage(1); } }}><LuX aria-hidden="true" /></button> : null}
            </label>
            <button className="button secondary sac-apply" type="button" onClick={() => { setTableSearch(tableSearchInput.trim()); setTablePage(1); }} disabled={databaseLoading}><LuSearch aria-hidden="true" />Tìm</button>
            <button className="button secondary" type="button" onClick={() => void exportTable()} disabled={!selectedTable || exporting}><LuDownload aria-hidden="true" />{exporting ? 'Đang xuất…' : 'Xuất CSV'}</button>
          </div>
          <div className="sac-bucket-note"><LuShieldCheck aria-hidden="true" /><span><strong>{tables.length} bảng</strong> được phép truy cập · Các trường nhạy cảm đã được ẩn.</span></div>
          {databaseError ? <div className="sac-error" role="alert"><LuTriangleAlert aria-hidden="true" /><span>{databaseError}</span></div> : null}
          {databaseLoading && !tableRows ? (
            <div className="sac-skeleton-rows" role="status" aria-label="Đang tải dữ liệu bảng">{Array.from({ length: 6 }, (_, index) => <div className="sac-skeleton-row" key={index} style={{ animationDelay: `${index * 80}ms` }}><span /><span /><span /><span /></div>)}</div>
          ) : tableRows?.rows.length ? (
            <>
              <div className={`sac-table-wrap${databaseLoading ? ' is-refreshing' : ''}`}>
                <table className="sac-table sac-db-table" aria-label="Dữ liệu CSDL">
                  <thead><tr>{tableRows.columns.map((column) => <th key={column}>{databaseColumnLabels[column] ?? column}</th>)}</tr></thead>
                  <tbody>
                    {tableRows.rows.map((row, rowIndex) => (
                      <tr key={String(row.id ?? rowIndex)}>
                        {tableRows.columns.map((column) => {
                          const value = row[column];
                          const identifier = isDatabaseIdentifier(column, value);
                          const statusTone = typeof value === 'string' ? databaseStatusTones[value] : undefined;
                          return (
                            <td key={column}>
                              {identifier ? (
                                <code className="sac-db-code" title={String(value)}>{String(value).slice(0, 8)}…</code>
                              ) : statusTone ? (
                                <span className={`sac-chip ${statusTone}`}>{databaseStatusLabels[value as string]}</span>
                              ) : typeof value === 'boolean' ? (
                                <span className={`sac-chip ${value ? 'green' : 'neutral'}`}>{value ? 'Có' : 'Không'}</span>
                              ) : (
                                <span className="sac-db-cell" title={value == null ? '' : String(value)}>{formatDatabaseValue(column, value)}</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="session-table-pagination sac-pagination">
                <span className="session-pagination-summary">Hiển thị <strong>{tableRows && tableRows.total ? (tablePage - 1) * tablePageSize + 1 : 0}–{Math.min(tablePage * tablePageSize, tableRows?.total ?? 0)}</strong> trong <strong>{(tableRows?.total ?? 0).toLocaleString('vi-VN')}</strong> dòng</span>
                <div className="session-pagination-controls">
                  <button type="button" disabled={tablePage <= 1 || databaseLoading} onClick={() => setTablePage((page) => page - 1)}>Trước</button>
                  <span>Trang <strong>{tablePage}</strong> / {pageCount}</span>
                  <button type="button" disabled={tablePage >= pageCount || databaseLoading} onClick={() => setTablePage((page) => page + 1)}>Sau</button>
                </div>
                <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" portal ariaLabel="Số dòng mỗi trang" value={String(tablePageSize)} onChange={(value) => { setTablePageSize(Number(value)); setTablePage(1); }} options={PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }))} placeholder="20" /></label>
              </div>
            </>
          ) : (
            <div className="sac-empty"><LuDatabase aria-hidden="true" /><strong>{databaseLoading ? 'Đang tải dữ liệu…' : 'Bảng chưa có dữ liệu phù hợp'}</strong><span>Chọn bảng hoặc thay đổi từ khóa tìm kiếm.</span></div>
          )}
        </section>
      ) : null}

      {pendingDelete && typeof document !== 'undefined' ? createPortal(
        <div className="sac-delete-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) setPendingDelete(null); }}>
          <section className="sac-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="sac-delete-title">
            <span className="sac-delete-icon" aria-hidden="true"><LuTriangleAlert /></span>
            <h2 id="sac-delete-title">Xóa file tạm?</h2>
            <p>Thao tác xóa phiên bản object trong bucket staging là không thể hoàn tác và sẽ được ghi vào nhật ký hệ thống.</p>
            <code className="sac-delete-key" title={pendingDelete.key}>{pendingDelete.key}</code>
            <label className="sac-delete-reason">
              <span>Lý do xóa <small>{deleteReason.trim().length}/500 · tối thiểu 10 ký tự</small></span>
              <textarea rows={3} maxLength={500} value={deleteReason} onChange={(event) => setDeleteReason(event.target.value)} placeholder="Ví dụ: file tải lên bị hỏng, sinh viên đã nộp lại bản ghi mới…" autoFocus />
            </label>
            {objectError ? <div className="sac-error" role="alert"><LuTriangleAlert aria-hidden="true" /><span>{objectError}</span></div> : null}
            <div className="sac-delete-actions">
              <button className="button secondary" type="button" disabled={deleting} onClick={() => { setPendingDelete(null); setObjectError(''); }}>Hủy</button>
              <button className="button sac-danger-button" type="button" disabled={deleting || deleteReason.trim().length < 10} onClick={() => void deleteTemporaryObject()}><LuTrash2 aria-hidden="true" />{deleting ? 'Đang xóa…' : 'Xác nhận xóa'}</button>
            </div>
          </section>
        </div>, document.body) : null}
    </div>
  );
}