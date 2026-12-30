import { LuEye, LuLock, LuLockOpen, LuRefreshCw, LuRotateCcw, LuUsers } from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';
import SubmissionDrawer from '@/components/SubmissionDrawer';
import { canOperateExams, hasPermission } from '@/utils/permissions';
import { dateLabel } from './format';
import { type useSessionDetails } from './useSessionDetails';
import { type Dashboard } from './useDashboard';

export function SessionProgress({
  dashboard,
  details,
}: {
  dashboard: Dashboard;
  details: ReturnType<typeof useSessionDetails>;
}) {
  const { user, detailTab, busy, selected } = dashboard;
  const {
    setAnswerCandidate,
    candidateProgress,
    progressError,
    progressConnection,
    setProgressRefreshKey,
    monitorSubmissionId,
    setMonitorSubmissionId,
    setProgressPage,
    progressPageSize,
    setProgressPageSize,
    studentById,
    currentProgressCandidates,
    canViewSubmissions,
    isProctor,
    progressPageCount,
    currentProgressPage,
    visibleProgressCandidates,
    progressCounts,
    hasProgressSnapshot,
    progressErrorLabel,
    firstVisibleProgress,
    lastVisibleProgress,
    openReentryDialog,
    openLockDialog,
  } = details;
  return (
    <>
      {detailTab === 'progress' && !isProctor ? (
        <section
          id="detail-panel-progress"
          className="progress-monitor"
          role="tabpanel"
          aria-labelledby="detail-tab-progress"
        >
          <div className="progress-monitor-head">
            <div>
              <h3>Tiến độ sinh viên</h3>
              <p>
                {selected.status === 'IN_PROGRESS'
                  ? 'Trạng thái bài thi được cập nhật trực tiếp khi có thay đổi.'
                  : 'Trạng thái sinh viên được lưu từ lần cập nhật gần nhất của ca thi.'}
              </p>
            </div>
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
          ) : null}
          {progressErrorLabel ? (
            <div className="progress-error" role="alert">
              {progressErrorLabel}
            </div>
          ) : null}
          {currentProgressCandidates.length ? (
            <>
              <div className="progress-table-card">
                <div className="progress-table-wrap">
                  <table className="progress-table">
                    <colgroup>
                      <col className="progress-col-index" />
                      <col className="progress-col-name" />
                      <col className="progress-col-status" />
                      <col className="progress-col-started" />
                      <col className="progress-col-action" />
                    </colgroup>
                    <thead>
                      <tr>
                        <th>STT</th>
                        <th>Họ và tên</th>
                        <th>Trạng thái bài thi</th>
                        <th>Bắt đầu</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleProgressCandidates.map((candidate, index) => {
                        const violationCount = candidate.violationCount ?? 0;
                        const submissionId = candidate.submissionId;
                        const canModerate = hasPermission(user.role, 'moderateExam');
                        const lockedForReentry =
                          candidate.submissionStatus === 'OPEN' &&
                          (candidate.connectionStatus === 'OFFLINE' || candidate.connectionStatus === 'UNKNOWN');
                        const moderationAction = !canModerate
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
                              <div className="progress-student">
                                <strong>{candidate.fullName}</strong>
                                <small>
                                  {candidate.studentId
                                    ? (studentById.get(candidate.studentId)?.username ?? candidate.candidateRef)
                                    : candidate.candidateRef}
                                </small>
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
                                  <small
                                    className={`progress-connection-status ${candidate.connectionStatus.toLowerCase()}`}
                                  >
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
                              {candidate.startedAt ? (
                                dateLabel(candidate.startedAt)
                              ) : (
                                <span className="table-muted">—</span>
                              )}
                            </td>
                            <td className="progress-reentry-cell">
                              <div className="progress-action-stack">
                                {canViewSubmissions ? (
                                  <button
                                    className="button secondary progress-reentry-button"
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
                                    <LuEye aria-hidden="true" />
                                    Lượt dự thi
                                  </button>
                                ) : null}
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
                                  <small
                                    className="progress-reentry-approved"
                                    title={candidate.reentryReason ?? undefined}
                                  >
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
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {progressPageCount > 1 ? (
                  <div className="session-table-pagination progress-pagination">
                    <span className="session-pagination-summary">
                      Hiển thị{' '}
                      <strong>
                        {firstVisibleProgress}–{lastVisibleProgress}
                      </strong>{' '}
                      trong <strong>{currentProgressCandidates.length}</strong> sinh viên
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
            </>
          ) : progressErrorLabel ? null : (
            <div className="progress-empty">
              <LuUsers aria-hidden="true" />
              <strong>{hasProgressSnapshot ? 'Ca thi chưa có sinh viên' : 'Đang tải trạng thái sinh viên'}</strong>
              <span>
                {hasProgressSnapshot
                  ? 'Thêm sinh viên vào ca để theo dõi tiến độ tại đây.'
                  : 'Dữ liệu sẽ xuất hiện ngay khi tải xong.'}
              </span>
            </div>
          )}
          {monitorSubmissionId ? (
            <SubmissionDrawer
              submissionId={monitorSubmissionId}
              canManageParticipation={canOperateExams(user.role)}
              onClose={() => setMonitorSubmissionId('')}
            />
          ) : null}
        </section>
      ) : null}
    </>
  );
}
