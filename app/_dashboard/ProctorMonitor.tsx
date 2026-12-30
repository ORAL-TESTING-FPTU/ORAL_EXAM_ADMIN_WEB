import { LuCheck, LuLock, LuLockOpen, LuRefreshCw, LuRotateCcw, LuSearch, LuUsers, LuX } from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';
import SubmissionDrawer from '@/components/SubmissionDrawer';
import { hasPermission } from '@/utils/permissions';
import { dateLabel } from './format';
import { type useSessionDetails } from './useSessionDetails';
import { type Dashboard } from './useDashboard';

export function ProctorMonitor({
  dashboard,
  details,
}: {
  dashboard: Dashboard;
  details: ReturnType<typeof useSessionDetails>;
}) {
  const { user, busy, selected } = dashboard;
  const {
    setAnswerCandidate,
    candidateProgress,
    progressError,
    progressConnection,
    setProgressRefreshKey,
    monitorSearch,
    setMonitorSearch,
    monitorFilter,
    setMonitorFilter,
    monitorSubmissionId,
    setMonitorSubmissionId,
    setProgressPage,
    progressPageSize,
    setProgressPageSize,
    studentById,
    currentProgressCandidates,
    monitorCandidates,
    progressPageCount,
    currentProgressPage,
    visibleProgressCandidates,
    progressCounts,
    hasProgressSnapshot,
    progressErrorLabel,
    firstVisibleProgress,
    lastVisibleProgress,
    canEditAttendance,
    updateAttendance,
    openReentryDialog,
    openLockDialog,
  } = details;
  return (
    <div className="cand-card proctor-roster-card">
      <div className="proctor-roster-tools">
        {hasProgressSnapshot && !progressError ? (
          <div className="progress-summary" aria-label="Tổng quan tiến độ">
            <div className="progress-summary-item">
              <span className="progress-summary-dot not-started" />
              <span>Chưa vào thi</span>
              <strong>{progressCounts.NOT_STARTED}</strong>
            </div>
            <div className="progress-summary-item">
              <span className="progress-summary-dot in-progress" />
              <span>Đang làm bài</span>
              <strong>{progressCounts.IN_PROGRESS}</strong>
            </div>
            <div className="progress-summary-item">
              <span className="progress-summary-dot submitted" />
              <span>Đã nộp</span>
              <strong>{progressCounts.SUBMITTED}</strong>
            </div>
            <div className="progress-summary-item">
              <span className="progress-summary-dot locked" />
              <span>Đã khóa</span>
              <strong>{progressCounts.LOCKED}</strong>
            </div>
          </div>
        ) : (
          <span className="proctor-roster-loading">Đang tải trạng thái sinh viên…</span>
        )}
        <div className="progress-monitor-tools">
          <span className={`progress-connection ${progressConnection}`}>
            <i aria-hidden="true" />
            {selected.status === 'IN_PROGRESS'
              ? progressConnection === 'live'
                ? `Trực tiếp · ${candidateProgress?.sessionId === selected.id ? dateLabel(candidateProgress.refreshedAt) : 'đang tải...'}`
                : progressConnection === 'reconnecting'
                  ? 'Đang kết nối lại...'
                  : progressConnection === 'disconnected'
                    ? 'Mất kết nối'
                    : 'Đang kết nối...'
              : candidateProgress?.sessionId === selected.id
                ? `Dữ liệu · ${dateLabel(candidateProgress.refreshedAt)}`
                : 'Đang tải dữ liệu...'}
          </span>
          <button
            className="button secondary"
            type="button"
            onClick={() => setProgressRefreshKey((value) => value + 1)}
          >
            <LuRefreshCw aria-hidden="true" />
            {selected.status === 'IN_PROGRESS' ? 'Kết nối lại' : 'Làm mới'}
          </button>
        </div>
      </div>
      {progressErrorLabel ? (
        <div className="progress-error" role="alert">
          {progressErrorLabel}
        </div>
      ) : null}
      <div className="cand-toolbar">
        <label className="cand-search">
          <LuSearch aria-hidden="true" />
          <span className="sr-only">Tìm thí sinh</span>
          <input
            type="search"
            value={monitorSearch}
            onChange={(event) => {
              setMonitorSearch(event.target.value);
              setProgressPage(1);
            }}
            placeholder="Tìm theo tên hoặc MSSV"
          />
          {monitorSearch ? (
            <button
              className="cand-search-clear"
              type="button"
              aria-label="Xóa tìm kiếm"
              onClick={() => {
                setMonitorSearch('');
                setProgressPage(1);
              }}
            >
              <LuX aria-hidden="true" />
            </button>
          ) : null}
        </label>
        <div className="cand-filters" role="group" aria-label="Lọc theo trạng thái bài thi">
          <button
            className={`cand-filter all ${monitorFilter === 'all' ? 'active' : ''}`}
            type="button"
            aria-pressed={monitorFilter === 'all'}
            onClick={() => {
              setMonitorFilter('all');
              setProgressPage(1);
            }}
          >
            Tất cả<strong>{currentProgressCandidates.length}</strong>
          </button>
          <button
            className={`cand-filter not-started ${monitorFilter === 'NOT_STARTED' ? 'active' : ''}`}
            type="button"
            aria-pressed={monitorFilter === 'NOT_STARTED'}
            onClick={() => {
              setMonitorFilter('NOT_STARTED');
              setProgressPage(1);
            }}
          >
            <i aria-hidden="true" />
            Chưa vào<strong>{progressCounts.NOT_STARTED}</strong>
          </button>
          <button
            className={`cand-filter in-progress ${monitorFilter === 'IN_PROGRESS' ? 'active' : ''}`}
            type="button"
            aria-pressed={monitorFilter === 'IN_PROGRESS'}
            onClick={() => {
              setMonitorFilter('IN_PROGRESS');
              setProgressPage(1);
            }}
          >
            <i aria-hidden="true" />
            Đang làm<strong>{progressCounts.IN_PROGRESS}</strong>
          </button>
          <button
            className={`cand-filter submitted ${monitorFilter === 'SUBMITTED' ? 'active' : ''}`}
            type="button"
            aria-pressed={monitorFilter === 'SUBMITTED'}
            onClick={() => {
              setMonitorFilter('SUBMITTED');
              setProgressPage(1);
            }}
          >
            <i aria-hidden="true" />
            Đã nộp<strong>{progressCounts.SUBMITTED}</strong>
          </button>
          <button
            className={`cand-filter locked ${monitorFilter === 'LOCKED' ? 'active' : ''}`}
            type="button"
            aria-pressed={monitorFilter === 'LOCKED'}
            onClick={() => {
              setMonitorFilter('LOCKED');
              setProgressPage(1);
            }}
          >
            <i aria-hidden="true" />
            Đã khóa<strong>{progressCounts.LOCKED}</strong>
          </button>
        </div>
      </div>
      {visibleProgressCandidates.length ? (
        <div className="progress-table-wrap">
          <table className={`progress-table proctor-roster-table${selected.status === 'IN_PROGRESS' ? ' live' : ''}`}>
            <colgroup>
              <col className="progress-col-index" />
              <col className="proctor-col-name" />
              <col className="proctor-col-attendance" />
              <col className="proctor-col-status" />
              <col className="proctor-col-started" />
              {selected.status === 'IN_PROGRESS' ? <col className="proctor-col-action" /> : null}
            </colgroup>
            <thead>
              <tr>
                <th>STT</th>
                <th>Sinh viên</th>
                <th>Điểm danh</th>
                <th>Trạng thái bài thi</th>
                <th>Bắt đầu</th>
                {selected.status === 'IN_PROGRESS' ? <th>Thao tác</th> : null}
              </tr>
            </thead>
            <tbody>
              {visibleProgressCandidates.map((candidate, index) => {
                const attendance = candidate.attendanceStatus ?? 'PENDING';
                const avatarTone = ['green', 'blue', 'amber', 'plum'][
                  [...candidate.fullName].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4
                ];
                const violationCount = candidate.violationCount ?? 0;
                const submissionId = candidate.submissionId;
                const lockedForReentry =
                  candidate.submissionStatus === 'OPEN' &&
                  (candidate.connectionStatus === 'OFFLINE' || candidate.connectionStatus === 'UNKNOWN');
                const moderationAction = !hasPermission(user.role, 'moderateExam')
                  ? null
                  : candidate.lock
                    ? 'unlock'
                    : selected.status === 'IN_PROGRESS' && candidate.studentId && lockedForReentry
                      ? candidate.reentryPending
                        ? 'pending'
                        : 'reenter'
                      : selected.status === 'IN_PROGRESS' &&
                          candidate.studentId &&
                          candidate.examStatus === 'IN_PROGRESS'
                        ? 'lock'
                        : null;
                const lockTooltip = candidate.lock
                  ? `Lý do: ${candidate.lock.reason}${candidate.lock.lockedByName || candidate.lock.lockedBy ? ` · Khóa bởi: ${candidate.lock.lockedByName ?? candidate.lock.lockedBy}` : ''}${candidate.lock.lockedAt ? ` · ${dateLabel(candidate.lock.lockedAt)}` : ''}`
                  : undefined;
                return (
                  <tr key={candidate.id}>
                    <td className="progress-index">
                      {String((currentProgressPage - 1) * progressPageSize + index + 1).padStart(2, '0')}
                    </td>
                    <td>
                      <button
                        className="cand-student cand-student-link"
                        type="button"
                        title="Xem lượt dự thi"
                        onClick={() => {
                          if (submissionId) setMonitorSubmissionId(submissionId);
                          else
                            setAnswerCandidate({
                              sessionId: selected.id,
                              candidateId: candidate.id,
                              name: candidate.fullName,
                            });
                        }}
                      >
                        <span className={`cand-avatar ${avatarTone}`}>
                          {candidate.fullName.trim().slice(0, 1).toUpperCase()}
                        </span>
                        <span className="cand-identity">
                          <strong>{candidate.fullName}</strong>
                          <small>
                            {candidate.studentId
                              ? (studentById.get(candidate.studentId)?.username ?? candidate.candidateRef)
                              : candidate.candidateRef}
                          </small>
                        </span>
                      </button>
                    </td>
                    <td>
                      <div className="cand-attendance-cell">
                        <div className="cand-attendance-line">
                          <span
                            className={`cand-status ${attendance.toLowerCase()}`}
                            title={
                              candidate.attendanceUpdatedAt
                                ? `Cập nhật ${dateLabel(candidate.attendanceUpdatedAt)}`
                                : undefined
                            }
                          >
                            <i aria-hidden="true" />
                            {attendance === 'PRESENT'
                              ? 'Có mặt'
                              : attendance === 'ABSENT'
                                ? 'Vắng mặt'
                                : 'Chưa điểm danh'}
                          </span>
                          {canEditAttendance ? (
                            <span className="cand-attendance-actions">
                              {attendance !== 'PRESENT' ? (
                                <button
                                  className="present"
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void updateAttendance(candidate.id, 'PRESENT')}
                                >
                                  <LuCheck aria-hidden="true" />
                                  Có mặt
                                </button>
                              ) : null}
                              {attendance !== 'ABSENT' ? (
                                <button
                                  className="absent"
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void updateAttendance(candidate.id, 'ABSENT')}
                                >
                                  <LuX aria-hidden="true" />
                                  Vắng
                                </button>
                              ) : null}
                            </span>
                          ) : null}
                        </div>
                        {candidate.attendanceUpdatedAt ? (
                          <small className="cand-updated">Cập nhật {dateLabel(candidate.attendanceUpdatedAt)}</small>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      <div className="progress-status-stack">
                        <span
                          className={`progress-status ${candidate.examStatus.toLowerCase()}`}
                          title={candidate.examStatus === 'LOCKED' ? lockTooltip : undefined}
                        >
                          {candidate.examStatus === 'SUBMITTED'
                            ? 'Đã nộp'
                            : candidate.examStatus === 'LOCKED'
                              ? 'Đã khóa'
                              : candidate.examStatus === 'IN_PROGRESS'
                                ? 'Đang làm bài'
                                : 'Chưa vào thi'}
                        </span>
                        {candidate.connectionStatus !== 'NOT_APPLICABLE' ? (
                          <small className={`progress-connection-status ${candidate.connectionStatus.toLowerCase()}`}>
                            {candidate.connectionStatus === 'ONLINE'
                              ? 'Trực tuyến'
                              : candidate.connectionStatus === 'OFFLINE'
                                ? 'Mất kết nối'
                                : 'Đang xác định'}
                          </small>
                        ) : null}
                        {candidate.lock && candidate.examStatus !== 'LOCKED' ? (
                          <span className="progress-lock-badge" title={lockTooltip}>
                            <LuLock aria-hidden="true" />
                            Đã khóa
                          </span>
                        ) : null}
                        {violationCount > 0 ? (
                          <small className="progress-violation-count">Vi phạm: {violationCount}</small>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      {candidate.startedAt ? dateLabel(candidate.startedAt) : <span className="table-muted">—</span>}
                    </td>
                    {selected.status === 'IN_PROGRESS' ? (
                      <td className="progress-reentry-cell">
                        <div className="progress-action-stack">
                          {moderationAction === 'unlock' ? (
                            <button
                              className="button secondary progress-reentry-button progress-unlock-button"
                              type="button"
                              title="Mở khóa máy"
                              disabled={busy}
                              onClick={() => openLockDialog(candidate, 'unlock')}
                            >
                              <LuLockOpen aria-hidden="true" />
                              Mở khóa
                            </button>
                          ) : moderationAction === 'reenter' ? (
                            <button
                              className="button secondary progress-reentry-button"
                              type="button"
                              title="Cho vào lại"
                              disabled={busy}
                              onClick={() => openReentryDialog(candidate)}
                            >
                              <LuRotateCcw aria-hidden="true" />
                              Vào lại
                            </button>
                          ) : moderationAction === 'pending' ? (
                            <small className="progress-reentry-approved" title={candidate.reentryReason ?? undefined}>
                              Đã duyệt · Chờ vào lại
                            </small>
                          ) : moderationAction === 'lock' ? (
                            <button
                              className="button secondary progress-reentry-button progress-lock-button"
                              type="button"
                              title="Khóa máy"
                              disabled={busy}
                              onClick={() => openLockDialog(candidate, 'lock')}
                            >
                              <LuLock aria-hidden="true" />
                              Khóa
                            </button>
                          ) : (
                            <span className="table-muted">—</span>
                          )}
                        </div>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {progressPageCount > 1 ? (
            <div className="session-table-pagination progress-pagination">
              <span className="session-pagination-summary">
                Hiển thị{' '}
                <strong>
                  {firstVisibleProgress}–{lastVisibleProgress}
                </strong>{' '}
                trong <strong>{monitorCandidates.length}</strong> sinh viên
              </span>
              <div className="session-pagination-controls">
                <button
                  type="button"
                  disabled={currentProgressPage <= 1}
                  aria-label="Trang trước"
                  onClick={() => setProgressPage(currentProgressPage - 1)}
                >
                  Trước
                </button>
                <span>
                  Trang <strong>{currentProgressPage}</strong> / {progressPageCount}
                </span>
                <button
                  type="button"
                  disabled={currentProgressPage >= progressPageCount}
                  aria-label="Trang sau"
                  onClick={() => setProgressPage(currentProgressPage + 1)}
                >
                  Sau
                </button>
              </div>
              <label className="session-page-size">
                Số dòng
                <DropdownSelect
                  className="dropdown-select-compact"
                  ariaLabel="Số sinh viên mỗi trang"
                  value={String(progressPageSize)}
                  onChange={(value) => {
                    setProgressPageSize(Number(value));
                    setProgressPage(1);
                  }}
                  options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))}
                  placeholder="10"
                />
              </label>
            </div>
          ) : null}
        </div>
      ) : currentProgressCandidates.length ? (
        <div className="cand-empty">
          <LuSearch aria-hidden="true" />
          <strong>Không tìm thấy thí sinh phù hợp</strong>
          <span>Thử tìm bằng tên hoặc mã sinh viên khác, hoặc đổi bộ lọc trạng thái bài thi.</span>
          {monitorSearch || monitorFilter !== 'all' ? (
            <button
              className="button secondary compact"
              type="button"
              onClick={() => {
                setMonitorSearch('');
                setMonitorFilter('all');
                setProgressPage(1);
              }}
            >
              <LuX aria-hidden="true" />
              Xóa bộ lọc
            </button>
          ) : null}
        </div>
      ) : (
        <div className="progress-empty">
          <LuUsers aria-hidden="true" />
          <strong>{hasProgressSnapshot ? 'Ca thi chưa có sinh viên' : 'Đang tải trạng thái sinh viên'}</strong>
          <span>
            {hasProgressSnapshot
              ? 'Danh sách dự thi sẽ hiển thị tại đây khi được thêm vào ca.'
              : 'Dữ liệu sẽ xuất hiện ngay khi tải xong.'}
          </span>
        </div>
      )}
      {monitorSubmissionId ? (
        <SubmissionDrawer submissionId={monitorSubmissionId} onClose={() => setMonitorSubmissionId('')} />
      ) : null}
    </div>
  );
}
