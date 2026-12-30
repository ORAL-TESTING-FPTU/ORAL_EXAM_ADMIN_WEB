import { LuCheck, LuClipboardList, LuPlus, LuSearch, LuUserRoundPlus, LuUsers, LuX, LuTrash2 } from 'react-icons/lu';
import StudentCombobox from '@/components/StudentCombobox';
import DropdownSelect from '@/components/DropdownSelect';
import { dateLabel } from './format';
import { type useSessionDetails } from './useSessionDetails';
import { type Dashboard } from './useDashboard';

export function CandidateAttendance({
  dashboard,
  details,
}: {
  dashboard: Dashboard;
  details: ReturnType<typeof useSessionDetails>;
}) {
  const { busy, selected } = dashboard;
  const {
    setAnswerCandidate,
    candidateStudentId,
    setCandidateStudentId,
    setCandidatePage,
    candidatePageSize,
    setCandidatePageSize,
    candidateSearch,
    setCandidateSearch,
    candidateStatusFilter,
    setCandidateStatusFilter,
    detailCandidateCount,
    candidatePageCount,
    currentCandidatePage,
    visibleCandidates,
    firstVisibleCandidate,
    lastVisibleCandidate,
    studentById,
    canViewSubmissions,
    availableStudents,
    canEditRoster,
    canEditAttendance,
    attendanceSummary,
    addCandidate,
    updateAttendance,
    removeCandidate,
  } = details;
  return (
    <>
      <div className="cand-card">
        {canEditRoster ? (
          <form
            key={`roster-add-${selected.id}`}
            className="form-grid roster-form"
            onSubmit={(event) => void addCandidate(event)}
          >
            <div className="roster-student-field">
              <StudentCombobox
                students={availableStudents}
                value={candidateStudentId}
                onChange={setCandidateStudentId}
              />
            </div>
            <div className="form-end">
              <button className="button secondary" disabled={busy}>
                <LuPlus aria-hidden="true" />
                Thêm thí sinh
              </button>
            </div>
            <p className="cand-add-hint">
              <LuUserRoundPlus aria-hidden="true" />
              Chỉ tài khoản đang hoạt động và chưa có trong ca mới hiển thị ở đây.
            </p>
          </form>
        ) : null}
        {selected.candidates.length ? (
          <>
            <div className="cand-toolbar">
              <label className="cand-search">
                <LuSearch aria-hidden="true" />
                <span className="sr-only">Tìm thí sinh</span>
                <input
                  type="search"
                  value={candidateSearch}
                  onChange={(event) => {
                    setCandidateSearch(event.target.value);
                    setCandidatePage(1);
                  }}
                  placeholder="Tìm theo tên hoặc MSSV"
                />
                {candidateSearch ? (
                  <button
                    className="cand-search-clear"
                    type="button"
                    aria-label="Xóa tìm kiếm"
                    onClick={() => {
                      setCandidateSearch('');
                      setCandidatePage(1);
                    }}
                  >
                    <LuX aria-hidden="true" />
                  </button>
                ) : null}
              </label>
              <div className="cand-filters" role="group" aria-label="Lọc theo trạng thái điểm danh">
                <button
                  className={`cand-filter all ${candidateStatusFilter === 'all' ? 'active' : ''}`}
                  type="button"
                  aria-pressed={candidateStatusFilter === 'all'}
                  onClick={() => {
                    setCandidateStatusFilter('all');
                    setCandidatePage(1);
                  }}
                >
                  Tất cả<strong>{selected.candidates.length}</strong>
                </button>
                <button
                  className={`cand-filter pending ${candidateStatusFilter === 'PENDING' ? 'active' : ''}`}
                  type="button"
                  aria-pressed={candidateStatusFilter === 'PENDING'}
                  onClick={() => {
                    setCandidateStatusFilter('PENDING');
                    setCandidatePage(1);
                  }}
                >
                  <i aria-hidden="true" />
                  Chờ<strong>{attendanceSummary.pending}</strong>
                </button>
                <button
                  className={`cand-filter present ${candidateStatusFilter === 'PRESENT' ? 'active' : ''}`}
                  type="button"
                  aria-pressed={candidateStatusFilter === 'PRESENT'}
                  onClick={() => {
                    setCandidateStatusFilter('PRESENT');
                    setCandidatePage(1);
                  }}
                >
                  <i aria-hidden="true" />
                  Có mặt<strong>{attendanceSummary.present}</strong>
                </button>
                <button
                  className={`cand-filter absent ${candidateStatusFilter === 'ABSENT' ? 'active' : ''}`}
                  type="button"
                  aria-pressed={candidateStatusFilter === 'ABSENT'}
                  onClick={() => {
                    setCandidateStatusFilter('ABSENT');
                    setCandidatePage(1);
                  }}
                >
                  <i aria-hidden="true" />
                  Vắng<strong>{attendanceSummary.absent}</strong>
                </button>
              </div>
            </div>
            {visibleCandidates.length ? (
              <div className="cand-table-wrap">
                <table className="cand-table">
                  <thead>
                    <tr>
                      <th className="cand-col-index">STT</th>
                      <th>Sinh viên</th>
                      <th>Điểm danh</th>
                      {canViewSubmissions ? <th>Bài làm</th> : null}
                      {canEditRoster ? <th className="cand-col-actions">Thao tác</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleCandidates.map((candidate, index) => {
                      const linkedStudent = candidate.studentId ? studentById.get(candidate.studentId) : undefined;
                      const attendance = candidate.attendanceStatus ?? 'PENDING';
                      const avatarTone = ['green', 'blue', 'amber', 'plum'][
                        [...candidate.fullName].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 4
                      ];
                      return (
                        <tr key={candidate.id}>
                          <td className="cand-index">
                            {String((currentCandidatePage - 1) * candidatePageSize + index + 1).padStart(2, '0')}
                          </td>
                          <td>
                            <div className="cand-student">
                              <span className={`cand-avatar ${avatarTone}`}>
                                {candidate.fullName.trim().slice(0, 1).toUpperCase()}
                              </span>
                              <span className="cand-identity">
                                <strong>{candidate.fullName}</strong>
                                <small>
                                  {candidate.studentId
                                    ? (linkedStudent?.username ?? candidate.candidateRef)
                                    : candidate.candidateRef}
                                </small>
                              </span>
                            </div>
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
                                <small className="cand-updated">
                                  Cập nhật {dateLabel(candidate.attendanceUpdatedAt)}
                                </small>
                              ) : null}
                            </div>
                          </td>
                          {canViewSubmissions ? (
                            <td>
                              <button
                                className="cand-answer"
                                type="button"
                                onClick={() =>
                                  setAnswerCandidate({
                                    sessionId: selected.id,
                                    candidateId: candidate.id,
                                    name: candidate.fullName,
                                  })
                                }
                              >
                                <LuClipboardList aria-hidden="true" />
                                Xem lượt dự thi
                              </button>
                            </td>
                          ) : null}
                          {canEditRoster ? (
                            <td className="cand-actions">
                              <button
                                className="cand-remove"
                                type="button"
                                disabled={busy}
                                aria-label={`Xóa ${candidate.fullName} khỏi ca thi`}
                                title="Xóa khỏi ca thi"
                                onClick={() => void removeCandidate(candidate.id)}
                              >
                                <LuTrash2 aria-hidden="true" />
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="cand-empty">
                <LuSearch aria-hidden="true" />
                <strong>Không tìm thấy thí sinh phù hợp</strong>
                <span>Thử tìm bằng tên hoặc mã sinh viên khác, hoặc đổi bộ lọc điểm danh.</span>
                {candidateSearch || candidateStatusFilter !== 'all' ? (
                  <button
                    className="button secondary compact"
                    type="button"
                    onClick={() => {
                      setCandidateSearch('');
                      setCandidateStatusFilter('all');
                      setCandidatePage(1);
                    }}
                  >
                    <LuX aria-hidden="true" />
                    Xóa bộ lọc
                  </button>
                ) : null}
              </div>
            )}
            {candidatePageCount > 1 ? (
              <div className="session-table-pagination cand-pagination">
                <span className="session-pagination-summary">
                  Hiển thị{' '}
                  <strong>
                    {firstVisibleCandidate}–{lastVisibleCandidate}
                  </strong>{' '}
                  trong <strong>{detailCandidateCount}</strong> sinh viên
                </span>
                <div className="session-pagination-controls">
                  <button
                    type="button"
                    disabled={currentCandidatePage <= 1}
                    aria-label="Trang trước"
                    onClick={() => setCandidatePage(currentCandidatePage - 1)}
                  >
                    Trước
                  </button>
                  <span>
                    Trang <strong>{currentCandidatePage}</strong> / {candidatePageCount}
                  </span>
                  <button
                    type="button"
                    disabled={currentCandidatePage >= candidatePageCount}
                    aria-label="Trang sau"
                    onClick={() => setCandidatePage(currentCandidatePage + 1)}
                  >
                    Sau
                  </button>
                </div>
                <label className="session-page-size">
                  Số dòng
                  <DropdownSelect
                    className="dropdown-select-compact"
                    ariaLabel="Số sinh viên mỗi trang"
                    value={String(candidatePageSize)}
                    onChange={(value) => {
                      setCandidatePageSize(Number(value));
                      setCandidatePage(1);
                    }}
                    options={[10, 20, 50].map((size) => ({ value: String(size), label: String(size) }))}
                    placeholder="10"
                  />
                </label>
              </div>
            ) : null}
          </>
        ) : (
          <div className="cand-empty">
            <LuUsers aria-hidden="true" />
            <strong>Chưa có thí sinh trong ca này</strong>
            <span>
              {canEditRoster
                ? 'Chọn sinh viên ở phía trên để bắt đầu thêm vào danh sách.'
                : 'Danh sách dự thi sẽ hiển thị tại đây khi được thêm vào ca.'}
            </span>
          </div>
        )}
      </div>
    </>
  );
}
