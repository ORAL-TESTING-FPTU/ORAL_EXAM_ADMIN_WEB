import { LuListChecks, LuRefreshCw, LuSearch, LuShieldAlert } from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';
import { activityActionLabels, securityWarningActions, activityDetailLabel } from './activity';
import { timeLabel, dayLabel } from './format';
import { type useActivity } from './useActivity';
import { type Dashboard } from './useDashboard';

export function ActivityPage({
  dashboard,
  activity,
}: {
  dashboard: Dashboard;
  activity: ReturnType<typeof useActivity>;
}) {
  const { sessions } = dashboard;
  const {
    activityLogs,
    activityNextCursor,
    activityTotal,
    activitySearch,
    setActivitySearch,
    activityAction,
    setActivityAction,
    activitySessionId,
    setActivitySessionId,
    activityLoading,
    activityLoadingMore,
    activityError,
    activityNewIds,
    activityStream,
    loadActivity,
    loadMoreActivity,
    activitySecurityCount,
  } = activity;
  return (
    <>
      <section className="page-heading activity-page-heading">
        <div>
          <p className="eyebrow">GIÁM SÁT CA THI</p>
          <h1>Nhật ký sinh viên</h1>
          <p className="muted">Thao tác của sinh viên trong ca thi, sắp xếp mới nhất trước.</p>
        </div>
        <div className="activity-heading-tools">
          <span className={`activity-live-badge ${activityStream}`} role="status">
            <i aria-hidden="true" />
            {activityStream === 'live'
              ? 'Trực tiếp'
              : activityStream === 'connecting'
                ? 'Đang kết nối…'
                : 'Đang kết nối lại…'}
          </span>
          <div className="activity-total">
            <strong>{(activityTotal ?? activityLogs.length).toLocaleString('vi-VN')}</strong>
            <span>{activityTotal != null ? 'sự kiện' : 'sự kiện đã tải'}</span>
          </div>
        </div>
      </section>
      {activityStream === 'reconnecting' ? (
        <div className="activity-stream-note" role="status">
          Mất kết nối trực tiếp — đang thử lại…
        </div>
      ) : null}
      {activityError ? (
        <div className="activity-error" role="alert">
          {activityError}
        </div>
      ) : null}
      <section className="panel activity-log-panel" aria-label="Nhật ký hoạt động thi">
        <section className="activity-toolbar activity-log-toolbar" aria-label="Lọc nhật ký thi">
          <label className="activity-search">
            <LuSearch aria-hidden="true" />
            <input
              value={activitySearch}
              onChange={(event) => setActivitySearch(event.target.value)}
              placeholder="Tìm sinh viên, MSSV hoặc mã ca"
              aria-label="Tìm nhật ký"
            />
          </label>
          <DropdownSelect
            ariaLabel="Lọc theo hoạt động"
            value={activityAction}
            onChange={(value) => setActivityAction(value)}
            options={[
              { value: '', label: 'Tất cả hoạt động' },
              ...Object.entries(activityActionLabels).map(([value, label]) => ({ value, label })),
            ]}
            placeholder="Tất cả hoạt động"
          />
          <DropdownSelect
            ariaLabel="Lọc theo ca thi"
            value={activitySessionId}
            onChange={(value) => setActivitySessionId(value)}
            options={[
              { value: '', label: 'Tất cả ca thi' },
              ...sessions.map((item) => ({
                value: item.id,
                label: `${item.code} · ${item.name}`,
                searchText: `${item.code} ${item.name}`,
              })),
            ]}
            placeholder="Tất cả ca thi"
            searchable
            searchPlaceholder="Tìm mã ca..."
          />
          <button
            className="button secondary activity-refresh"
            type="button"
            disabled={activityLoading}
            onClick={() => void loadActivity()}
          >
            <LuRefreshCw aria-hidden="true" />
            Làm mới
          </button>
          {activitySecurityCount > 0 ? (
            <span className="activity-security-chip">
              <LuShieldAlert aria-hidden="true" />
              {activitySecurityCount} cảnh báo vi phạm
            </span>
          ) : null}
        </section>
        {activityLoading && !activityLogs.length ? (
          <div className="activity-empty">Đang tải nhật ký thi…</div>
        ) : activityLogs.length ? (
          <>
            <div className="session-table-scroll">
              <table className="session-table activity-table">
                <thead>
                  <tr>
                    <th>Thời điểm</th>
                    <th>Sinh viên</th>
                    <th>Ca thi</th>
                    <th>Hoạt động</th>
                    <th>Vị trí</th>
                    <th>Nguồn</th>
                  </tr>
                </thead>
                <tbody>
                  {activityLogs.map((log) => (
                    <tr key={log.id} className={activityNewIds.has(log.id) ? 'activity-row-new' : undefined}>
                      <td className="activity-time">
                        <strong>{timeLabel(log.occurredAt ?? log.createdAt)}</strong>
                        <small>{dayLabel(log.occurredAt ?? log.createdAt)}</small>
                      </td>
                      <td>
                        <div className="activity-student">
                          <strong>{log.studentName || 'Tài khoản đã xóa'}</strong>
                          <small>{log.studentId || '—'}</small>
                        </div>
                      </td>
                      <td>{log.sessionCode || '—'}</td>
                      <td>
                        <span
                          className={`activity-action ${securityWarningActions.has(log.action) ? 'security-warning' : log.action.startsWith('RECORDING') ? 'recording' : log.action.includes('EXAM') ? 'exam' : ''}`}
                        >
                          {activityActionLabels[log.action] ?? log.action}
                        </span>
                        {log.detail ? (
                          <small className="activity-detail" title={log.detail}>
                            {activityDetailLabel(log.detail)}
                          </small>
                        ) : null}
                        {log.action === 'CLOCK_CHANGE_DETECTED' ? (
                          <small className="activity-guidance">
                            Giữ nguyên máy, không tự chỉnh giờ; đối chiếu thời điểm ghi âm với nhật ký máy chủ.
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
                  ))}
                </tbody>
              </table>
            </div>
            <div className="session-table-pagination">
              <span className="session-pagination-summary">
                Đã tải <strong>{activityLogs.length}</strong>
                {activityTotal != null ? (
                  <>
                    {' '}
                    trong tổng <strong>{activityTotal}</strong>
                  </>
                ) : null}{' '}
                sự kiện
              </span>
              <div className="session-pagination-controls">
                {!activityNextCursor && !activityLoading ? <span>Đã hiển thị toàn bộ sự kiện phù hợp.</span> : null}
                <button
                  type="button"
                  className="activity-load-more"
                  disabled={!activityNextCursor || activityLoading || activityLoadingMore}
                  onClick={() => void loadMoreActivity()}
                >
                  {activityLoadingMore ? 'Đang tải…' : 'Tải thêm sự kiện cũ hơn'}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="activity-empty">
            <LuListChecks aria-hidden="true" />
            <strong>{activityLoading ? 'Đang tải nhật ký thi…' : 'Chưa có hoạt động thi'}</strong>
            <span>{activityError || 'Sự kiện từ bài thi của sinh viên sẽ xuất hiện tại đây.'}</span>
          </div>
        )}
      </section>
    </>
  );
}
