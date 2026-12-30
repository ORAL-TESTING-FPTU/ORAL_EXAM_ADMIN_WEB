import { useCallback, useEffect, useState } from 'react';
import { LuListChecks, LuLock, LuLockOpen, LuRefreshCw, LuTriangleAlert } from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';
import { type StudentActivityEntry } from './models';
import { activityActionLabels, violationLogActions, activityDetailLabel } from './activity';
import { timeLabel, dayLabel } from './format';
import { API, request } from './api';

export function SessionLiveLog({ sessionId, sessionStatus }: { sessionId: string; sessionStatus: string }) {
  const pageSize = 20;
  const [logs, setLogs] = useState<StudentActivityEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [violationsOnly, setViolationsOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [connection, setConnection] = useState<'connecting' | 'live' | 'reconnecting' | 'disconnected' | 'static'>(
    sessionStatus === 'IN_PROGRESS' ? 'connecting' : 'static',
  );
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (violationsOnly) query.set('violationsOnly', 'true');
      else if (action) query.set('action', action);
      const result = await request<{ logs: StudentActivityEntry[]; total: number; pageCount: number }>(
        `/api/v1/exam-sessions/${sessionId}/activity?${query}`,
      );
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

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  useEffect(() => {
    if (sessionStatus !== 'IN_PROGRESS') return;
    setConnection('connecting');
    const stream = new EventSource(`${API}/api/v1/exam-sessions/${sessionId}/progress/stream`, {
      withCredentials: true,
    });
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

  const connectionLabel =
    connection === 'live'
      ? 'Trực tiếp'
      : connection === 'reconnecting'
        ? 'Đang kết nối lại...'
        : connection === 'disconnected'
          ? 'Mất kết nối'
          : connection === 'static'
            ? 'Ca đã đóng · dữ liệu lưu'
            : 'Đang kết nối...';

  return (
    <section className="progress-monitor live-log-monitor" aria-label="Nhật ký trực tiếp ca thi">
      <div className="progress-monitor-head">
        <div>
          <h3>Nhật ký trực tiếp</h3>
          <p>
            {sessionStatus === 'IN_PROGRESS'
              ? 'Sự kiện từ máy sinh viên cập nhật ngay khi phát sinh, mới nhất trước.'
              : 'Toàn bộ sự kiện đã ghi của ca thi, mới nhất trước.'}
          </p>
        </div>
        <div className="progress-monitor-tools">
          <span className={`progress-connection ${connection}`}>
            <i aria-hidden="true" />
            {connectionLabel}
          </span>
          {violationsOnly ? (
            <span className="live-log-violation-total">
              <LuTriangleAlert aria-hidden="true" />
              {total} vi phạm
            </span>
          ) : null}
          <button
            className={`button secondary live-log-violation-toggle ${violationsOnly ? 'is-on' : ''}`}
            type="button"
            aria-pressed={violationsOnly}
            onClick={() => {
              setViolationsOnly((value) => !value);
              setAction('');
              setPage(1);
            }}
          >
            <LuTriangleAlert aria-hidden="true" />
            Chỉ vi phạm
          </button>
          <DropdownSelect
            className="live-log-action-filter"
            ariaLabel="Lọc theo hoạt động"
            value={action}
            onChange={(value) => {
              setAction(value);
              setViolationsOnly(false);
              setPage(1);
            }}
            options={[
              { value: '', label: 'Tất cả hoạt động' },
              ...Object.entries(activityActionLabels).map(([value, label]) => ({ value, label })),
            ]}
            placeholder="Tất cả hoạt động"
          />
          <button
            className="button secondary"
            type="button"
            disabled={loading}
            onClick={() => setRefreshKey((value) => value + 1)}
          >
            <LuRefreshCw aria-hidden="true" />
            Làm mới
          </button>
        </div>
      </div>
      {error ? (
        <div className="progress-error" role="alert">
          {error}
        </div>
      ) : null}
      {loading && !logs.length ? (
        <div className="activity-empty">Đang tải nhật ký ca thi…</div>
      ) : logs.length ? (
        <>
          <div className="progress-table-card">
            <div className="progress-table-wrap">
              <table className="session-table activity-table">
                <thead>
                  <tr>
                    <th>Thời điểm</th>
                    <th>Sinh viên</th>
                    <th>Hoạt động</th>
                    <th>Vị trí</th>
                    <th>Nguồn</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => {
                    const isViolation = violationLogActions.has(log.action);
                    return (
                      <tr
                        key={log.id}
                        className={
                          isViolation
                            ? 'live-log-violation-row'
                            : log.action === 'EXAM_LOCKED_BY_PROCTOR'
                              ? 'live-log-lock-row'
                              : undefined
                        }
                      >
                        <td className="activity-time">
                          <strong>{timeLabel(log.createdAt)}</strong>
                          <small>{dayLabel(log.createdAt)}</small>
                        </td>
                        <td>
                          <div className="activity-student">
                            <strong>{log.studentName || 'Tài khoản đã xóa'}</strong>
                            <small>{log.studentId || '—'}</small>
                          </div>
                        </td>
                        <td>
                          <span
                            className={`activity-action ${isViolation ? 'is-violation' : log.action === 'EXAM_LOCKED_BY_PROCTOR' ? 'is-lock' : log.action === 'EXAM_UNLOCKED_BY_PROCTOR' ? 'is-unlock' : log.action.startsWith('RECORDING') ? 'recording' : log.action.includes('EXAM') ? 'exam' : ''}`}
                          >
                            {isViolation ? (
                              <LuTriangleAlert aria-hidden="true" />
                            ) : log.action === 'EXAM_LOCKED_BY_PROCTOR' ? (
                              <LuLock aria-hidden="true" />
                            ) : log.action === 'EXAM_UNLOCKED_BY_PROCTOR' ? (
                              <LuLockOpen aria-hidden="true" />
                            ) : null}
                            {activityActionLabels[log.action] ?? log.action}
                          </span>
                          {log.detail ? (
                            <small className="activity-detail" title={log.detail}>
                              {activityDetailLabel(log.detail)}
                            </small>
                          ) : null}
                        </td>
                        <td className="activity-position">
                          {log.partIndex ? `Phần ${log.partIndex}` : ''}
                          {log.sectionIndex ? ` · Mục ${log.sectionIndex}` : ''}
                          {log.questionIndex ? ` · Câu ${log.questionIndex}` : ''}
                          {!log.partIndex && !log.sectionIndex && !log.questionIndex ? '—' : ''}
                        </td>
                        <td>
                          <span className={`activity-source ${log.source.toLowerCase()}`}>
                            {log.source === 'CLIENT' ? 'Máy thi' : 'Máy chủ'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {pageCount > 1 ? (
              <div className="session-table-pagination">
                <span className="session-pagination-summary">
                  Hiển thị{' '}
                  <strong>
                    {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)}
                  </strong>{' '}
                  trong <strong>{total}</strong> sự kiện
                </span>
                <div className="session-pagination-controls">
                  <button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>
                    Trước
                  </button>
                  <span>
                    Trang <strong>{page}</strong> / {pageCount}
                  </span>
                  <button
                    type="button"
                    disabled={page >= pageCount || loading}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Sau
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </>
      ) : (
        <div className="progress-empty">
          <LuListChecks aria-hidden="true" />
          <strong>{loading ? 'Đang tải nhật ký ca thi…' : 'Chưa có sự kiện nào'}</strong>
          <span>{error || 'Sự kiện từ máy sinh viên sẽ xuất hiện tại đây ngay khi phát sinh.'}</span>
        </div>
      )}
    </section>
  );
}
