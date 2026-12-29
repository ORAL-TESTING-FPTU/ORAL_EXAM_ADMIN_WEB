'use client';

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import {
  LuActivity,
  LuCheck,
  LuChevronDown,
  LuCopy,
  LuDatabase,
  LuListChecks,
  LuRefreshCw,
  LuScrollText,
  LuSearch,
  LuShieldCheck,
  LuTrash2,
  LuTriangleAlert,
  LuX,
} from 'react-icons/lu';
import DataTable from '@/components/DataTable';
import DropdownSelect from '@/components/DropdownSelect';

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';

type SystemLogEntry = {
  id: string; actorEmail: string; action: string; bucket: string; objectKey: string;
  reason: string; result: string; createdAt: string;
};

const actionLabels: Record<string, string> = {
  STAGING_OBJECT_DELETE: 'Xóa file chờ xác minh',
};
const resultLabels: Record<string, string> = {
  DELETED: 'Đã xóa', PENDING: 'Đang xử lý', FAILED: 'Thất bại',
};
const resultOptions = [
  { value: '', label: 'Tất cả kết quả' },
  { value: 'DELETED', label: 'Đã xóa' },
  { value: 'PENDING', label: 'Đang xử lý' },
  { value: 'FAILED', label: 'Thất bại' },
];

const timeLabel = (value: string) => new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
const dayLabel = (value: string) => new Date(value).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
const fullLabel = (value: string) => new Date(value).toLocaleString('vi-VN', { dateStyle: 'full', timeStyle: 'medium', timeZone: 'Asia/Ho_Chi_Minh' });

function relativeLabel(value: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.round(hours / 24)} ngày trước`;
}

function actorInitials(email: string) {
  const local = email.split('@')[0] ?? '';
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.slice(0, 2).map((part) => part[0]!.toUpperCase()).join('');
}

const avatarTones = ['green', 'blue', 'amber', 'plum'] as const;
function actorTone(email: string) {
  let hash = 0;
  for (let index = 0; index < email.length; index += 1) hash = (hash * 31 + email.charCodeAt(index)) >>> 0;
  return avatarTones[hash % avatarTones.length];
}

function resultKind(result: string): 'deleted' | 'pending' | 'failed' {
  if (result === 'DELETED') return 'deleted';
  if (result === 'PENDING') return 'pending';
  return 'failed';
}

async function api<T>(path: string): Promise<T> {
  const response = await fetch(`${API}${path}`, { credentials: 'include', cache: 'no-store' });
  if (response.status === 401) {
    window.location.assign('/login');
    throw new Error('Phiên đăng nhập đã hết hạn.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body?.error === 'string' && body.error === 'FORBIDDEN'
      ? 'Chỉ Quản trị viên được xem nhật ký hệ thống.'
      : `Không tải được nhật ký hệ thống (HTTP ${response.status}).`);
  }
  return response.json() as Promise<T>;
}

type LogPage = { logs: SystemLogEntry[]; total: number };

export default function SystemAuditLog() {
  const [logs, setLogs] = useState<SystemLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState<{ deleted: number; pending: number } | null>(null);
  const [expandedId, setExpandedId] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const requestRef = useRef(0);
  const copyTimeoutRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError('');
    const base = new URLSearchParams({ page: '1', pageSize: '10' });
    if (search.trim()) base.set('search', search.trim());
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
    if (search.trim()) params.set('search', search.trim());
    if (resultFilter) params.set('result', resultFilter);
    const countQuery = (result: string) => {
      const query = new URLSearchParams(base);
      query.set('result', result);
      return query.toString();
    };
    try {
      const [main, deleted, pending] = await Promise.all([
        api<LogPage>(`/api/v1/system-admin/audit-logs?${params.toString()}`),
        api<LogPage>(`/api/v1/system-admin/audit-logs?${countQuery('DELETED')}`),
        api<LogPage>(`/api/v1/system-admin/audit-logs?${countQuery('PENDING')}`),
      ]);
      if (requestId !== requestRef.current) return;
      setLogs(main.logs);
      setTotal(main.total);
      setStats({ deleted: deleted.total, pending: pending.total });
      setUpdatedAt(new Date());
    } catch (cause) {
      if (requestId !== requestRef.current) return;
      setError(cause instanceof Error ? cause.message : 'Không tải được nhật ký hệ thống.');
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [page, pageSize, search, resultFilter]);

  useEffect(() => {
    const timeout = window.setTimeout(() => void load(), search ? 250 : 0);
    return () => window.clearTimeout(timeout);
  }, [load, search]);

  useEffect(() => {
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    if (page > pageCount) setPage(pageCount);
  }, [total, page, pageSize]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = window.setInterval(() => void load(), 30000);
    return () => window.clearInterval(interval);
  }, [autoRefresh, load]);

  useEffect(() => () => window.clearTimeout(copyTimeoutRef.current), []);

  async function copyKey(id: string, key: string) {
    try {
      await navigator.clipboard.writeText(key);
    } catch {
      const area = document.createElement('textarea');
      area.value = key;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopiedId(id);
    window.clearTimeout(copyTimeoutRef.current);
    copyTimeoutRef.current = window.setTimeout(() => setCopiedId(''), 1600);
  }

  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const failedCount = stats ? Math.max(0, total - stats.deleted - stats.pending) : null;
  const hasFilters = Boolean(search.trim() || resultFilter);
  const scopeNote = search.trim() ? 'theo từ khóa tìm kiếm' : 'toàn bộ nhật ký';

  return (
    <div className="syslog">
      <section className="page-heading">
        <div>
          <p className="eyebrow">QUẢN TRỊ HỆ THỐNG</p>
          <h1>Nhật ký hệ thống</h1>
          <p className="muted">Thao tác quản trị và sự kiện hệ thống, tách biệt với nhật ký sinh viên.</p>
        </div>
        <div className="heading-actions syslog-heading-meta">
          <span className="syslog-integrity"><LuShieldCheck aria-hidden="true" />Ghi tự động · chỉ đọc</span>
          {updatedAt ? <span className="syslog-updated" role="status">Cập nhật lúc {updatedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span> : null}
        </div>
      </section>

      <section className="stat-grid syslog-stats" aria-label="Thống kê nhật ký hệ thống">
        <button type="button" className={`stat-card syslog-stat${resultFilter === '' ? ' active' : ''}`} aria-pressed={resultFilter === ''} onClick={() => { setResultFilter(''); setPage(1); }}>
          <span><i aria-hidden="true" />Tổng sự kiện</span>
          <strong>{total.toLocaleString('vi-VN')}</strong>
          <small>{scopeNote}</small>
        </button>
        <button type="button" className={`stat-card syslog-stat tone-success${resultFilter === 'DELETED' ? ' active' : ''}`} aria-pressed={resultFilter === 'DELETED'} onClick={() => { setResultFilter(resultFilter === 'DELETED' ? '' : 'DELETED'); setPage(1); }}>
          <span><i aria-hidden="true" />Đã xóa thành công</span>
          <strong>{stats ? stats.deleted.toLocaleString('vi-VN') : '—'}</strong>
          <small>bấm để lọc</small>
        </button>
        <button type="button" className={`stat-card syslog-stat tone-warning${resultFilter === 'PENDING' ? ' active' : ''}`} aria-pressed={resultFilter === 'PENDING'} onClick={() => { setResultFilter(resultFilter === 'PENDING' ? '' : 'PENDING'); setPage(1); }}>
          <span><i aria-hidden="true" />Đang xử lý</span>
          <strong>{stats ? stats.pending.toLocaleString('vi-VN') : '—'}</strong>
          <small>bấm để lọc</small>
        </button>
        <div className="stat-card syslog-stat tone-danger" title="Số sự kiện có kết quả lỗi, tính từ tổng trừ đi đã xóa và đang xử lý">
          <span><i aria-hidden="true" />Thất bại / lỗi</span>
          <strong>{failedCount != null ? failedCount.toLocaleString('vi-VN') : '—'}</strong>
          <small>cần kiểm tra lại</small>
        </div>
      </section>

      {error ? <div className="activity-error syslog-error" role="alert"><LuTriangleAlert aria-hidden="true" /><span>{error}</span><button type="button" onClick={() => void load()}>Thử lại</button></div> : null}

      <section className="panel directory-panel student-directory-panel" aria-label="Nhật ký hệ thống">
        <div className="student-directory-toolbar student-toolbar syslog-toolbar">
          <div className="student-toolbar-main">
            <h2>Danh sách sự kiện</h2>
            <span className="student-match-count">{total.toLocaleString('vi-VN')} sự kiện</span>
          </div>
          <div className="student-directory-tools">
            <label className="student-search syslog-search">
              <LuSearch aria-hidden="true" />
              <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Tìm quản trị viên, hành động, đối tượng hoặc lý do" aria-label="Tìm nhật ký hệ thống" />
              {search ? <button type="button" className="syslog-search-clear" aria-label="Xóa từ khóa" onClick={() => { setSearch(''); setPage(1); }}><LuX aria-hidden="true" /></button> : null}
            </label>
            <DropdownSelect ariaLabel="Lọc theo kết quả" value={resultFilter} onChange={(value) => { setResultFilter(value); setPage(1); }} options={resultOptions} placeholder="Tất cả kết quả" />
            <label className={`syslog-auto${autoRefresh ? ' on' : ''}`}>
              <input type="checkbox" checked={autoRefresh} onChange={(event) => setAutoRefresh(event.target.checked)} />
              <span className="syslog-auto-track" aria-hidden="true"><i /></span>
              <span>Tự làm mới 30s</span>
            </label>
            <button className="button secondary compact syslog-refresh" type="button" disabled={loading} onClick={() => void load()}>
              <LuRefreshCw aria-hidden="true" className={loading ? 'syslog-spin' : undefined} />Làm mới
            </button>
          </div>
        </div>

        {loading && !logs.length ? (
          <div className="syslog-skeleton" role="status" aria-label="Đang tải nhật ký hệ thống">
            <div className="syslog-skeleton-head" />
            {Array.from({ length: 6 }, (_, index) => (
              <div className="syslog-skeleton-row" key={index} style={{ animationDelay: `${index * 90}ms` }}>
                <span className="sk-time" /><span className="sk-actor" /><span className="sk-action" /><span className="sk-object" /><span className="sk-reason" /><span className="sk-result" /><span className="sk-expand" />
              </div>
            ))}
          </div>
        ) : logs.length ? (
          <>
            <DataTable className="syslog-table" wrapperClassName={`syslog-table-wrap${loading ? ' is-refreshing' : ''}`} ariaLabel="Nhật ký hệ thống">
              <thead><tr><th>Thời điểm</th><th>Quản trị viên</th><th>Hành động</th><th>Đối tượng</th><th>Lý do</th><th>Kết quả</th><th aria-label="Chi tiết" /></tr></thead>
              <tbody>
                {logs.map((log) => {
                  const kind = resultKind(log.result);
                  const expanded = expandedId === log.id;
                  return (
                    <Fragment key={log.id}>
                      <tr className={`syslog-row${expanded ? ' expanded' : ''}`}>
                        <td className="syslog-time" title={`${fullLabel(log.createdAt)} · ${relativeLabel(log.createdAt)}`}>
                          <strong>{timeLabel(log.createdAt)}</strong>
                          <small>{dayLabel(log.createdAt)}</small>
                        </td>
                        <td>
                          <span className="syslog-actor">
                            <span className={`syslog-avatar tone-${actorTone(log.actorEmail)}`} aria-hidden="true">{actorInitials(log.actorEmail)}</span>
                            <span className="syslog-actor-copy">
                              <strong>{log.actorEmail || 'Hệ thống'}</strong>
                              <small>{relativeLabel(log.createdAt)}</small>
                            </span>
                          </span>
                        </td>
                        <td>
                          <span className={`syslog-action${log.action === 'STAGING_OBJECT_DELETE' ? ' destructive' : ''}`} title={log.action}>
                            {log.action === 'STAGING_OBJECT_DELETE' ? <LuTrash2 aria-hidden="true" /> : <LuActivity aria-hidden="true" />}
                            {actionLabels[log.action] ?? log.action}
                          </span>
                        </td>
                        <td className="syslog-object-cell">
                          <span className="syslog-bucket"><LuDatabase aria-hidden="true" />{log.bucket}</span>
                          <span className="syslog-key-line">
                            <code className="syslog-key" title={log.objectKey}>{log.objectKey}</code>
                            <button type="button" className={`syslog-copy${copiedId === log.id ? ' copied' : ''}`} aria-label="Sao chép đường dẫn file" title="Sao chép đường dẫn" onClick={() => void copyKey(log.id, log.objectKey)}>
                              {copiedId === log.id ? <LuCheck aria-hidden="true" /> : <LuCopy aria-hidden="true" />}
                            </button>
                          </span>
                        </td>
                        <td className="syslog-reason-cell"><span className="syslog-reason" title={log.reason}>{log.reason}</span></td>
                        <td>
                          <span className={`syslog-result ${kind}`}>
                            {kind === 'deleted' ? <LuCheck aria-hidden="true" /> : kind === 'pending' ? <i className="syslog-pending-dot" aria-hidden="true" /> : <LuTriangleAlert aria-hidden="true" />}
                            {resultLabels[log.result] ?? (kind === 'failed' ? 'Thất bại' : log.result)}
                          </span>
                          {kind === 'failed' && log.result !== 'FAILED' ? <small className="syslog-result-code" title={log.result}>{log.result}</small> : null}
                        </td>
                        <td className="syslog-expand-cell">
                          <button type="button" className={`syslog-expand${expanded ? ' open' : ''}`} aria-expanded={expanded} aria-label={expanded ? 'Thu gọn chi tiết' : 'Xem chi tiết sự kiện'} onClick={() => setExpandedId(expanded ? '' : log.id)}>
                            <LuChevronDown aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                      {expanded ? (
                        <tr className="syslog-detail-row">
                          <td colSpan={7}>
                            <div className="syslog-detail">
                              <div className="syslog-detail-block wide">
                                <small>ĐƯỜNG DẪN ĐẦY ĐỦ</small>
                                <span className="syslog-detail-key">
                                  <code>{log.bucket}/{log.objectKey}</code>
                                  <button type="button" className={`syslog-copy${copiedId === `${log.id}-full` ? ' copied' : ''}`} aria-label="Sao chép đường dẫn đầy đủ" onClick={() => void copyKey(`${log.id}-full`, `${log.bucket}/${log.objectKey}`)}>
                                    {copiedId === `${log.id}-full` ? <LuCheck aria-hidden="true" /> : <LuCopy aria-hidden="true" />}
                                  </button>
                                </span>
                              </div>
                              <div className="syslog-detail-block wide">
                                <small>LÝ DO ĐẦY ĐỦ</small>
                                <p>{log.reason}</p>
                              </div>
                              <div className="syslog-detail-block">
                                <small>MÃ HÀNH ĐỘNG</small>
                                <code>{log.action}</code>
                              </div>
                              <div className="syslog-detail-block">
                                <small>MÃ KẾT QUẢ</small>
                                <code>{log.result}</code>
                              </div>
                              <div className="syslog-detail-block">
                                <small>THỜI ĐIỂM CHÍNH XÁC</small>
                                <span>{fullLabel(log.createdAt)}</span>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </DataTable>
            <div className="session-table-pagination syslog-pagination">
              <span className="session-pagination-summary">Hiển thị <strong>{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}</strong> trong <strong>{total.toLocaleString('vi-VN')}</strong> sự kiện</span>
              <div className="session-pagination-controls">
                <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>Trước</button>
                <span>Trang <strong>{page}</strong> / {pageCount}</span>
                <button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((current) => current + 1)}>Sau</button>
              </div>
              <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" portal ariaLabel="Số nhật ký mỗi trang" value={String(pageSize)} onChange={(value) => { setPageSize(Number(value)); setPage(1); }} options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))} placeholder="20" /></label>
            </div>
          </>
        ) : (
          <div className="empty-state directory-empty student-empty">
            {hasFilters ? <LuSearch aria-hidden="true" /> : <LuScrollText aria-hidden="true" />}
            <strong>{hasFilters ? 'Không tìm thấy sự kiện phù hợp' : 'Chưa có sự kiện hệ thống'}</strong>
            <p>{hasFilters ? 'Thử đổi từ khóa hoặc bỏ bộ lọc kết quả để xem toàn bộ nhật ký.' : 'Mọi thao tác quản trị nhạy cảm đều được ghi lại tự động tại đây, không thể chỉnh sửa hay xóa.'}</p>
            {hasFilters ? (
              <button type="button" className="button secondary" onClick={() => { setSearch(''); setResultFilter(''); setPage(1); }}><LuX aria-hidden="true" />Xóa bộ lọc</button>
            ) : (
              <div className="syslog-empty-hints">
                <span><LuTrash2 aria-hidden="true" />Xóa file chờ xác minh khỏi kho lưu trữ</span>
                <span><LuListChecks aria-hidden="true" />Kèm lý do, người thực hiện và kết quả</span>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
