import { LuRotateCcw, LuX } from 'react-icons/lu';
import LockCandidateModal from '@/components/LockCandidateModal';
import { type useSessionDetails } from './useSessionDetails';
import { type Dashboard } from './useDashboard';

export function CandidateDialogs({
  dashboard,
  details,
}: {
  dashboard: Dashboard;
  details: ReturnType<typeof useSessionDetails>;
}) {
  const { selected } = dashboard;
  const {
    reentryCandidate,
    setReentryCandidate,
    reentryReason,
    setReentryReason,
    reentrySubmitting,
    lockDialog,
    approveReentry,
    closeLockDialog,
    submitCandidateLock,
  } = details;
  return (
    <>
      {reentryCandidate ? (
        <div
          className="reentry-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !reentrySubmitting) setReentryCandidate(null);
          }}
        >
          <section className="reentry-modal" role="dialog" aria-modal="true" aria-labelledby="reentry-modal-title">
            <header className="reentry-modal-head">
              <div>
                <p className="eyebrow">DUYỆT XỬ LÝ SỰ CỐ</p>
                <h2 id="reentry-modal-title">Cho phép vào lại bài thi</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                aria-label="Đóng hộp thoại"
                disabled={reentrySubmitting}
                onClick={() => setReentryCandidate(null)}
              >
                <LuX aria-hidden="true" />
              </button>
            </header>
            <div className="reentry-modal-body">
              <div className="reentry-candidate">
                <span className="avatar" aria-hidden="true">
                  {reentryCandidate.fullName.slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <strong>{reentryCandidate.fullName}</strong>
                  <span>
                    {reentryCandidate.candidateRef} · {reentryCandidate.studentId}
                  </span>
                </div>
              </div>
              <p className="reentry-modal-description">
                Sinh viên sẽ được tiếp tục bài thi hiện tại. Chỉ duyệt khi đã xác minh sự cố như mất mạng, mất điện hoặc
                lỗi thiết bị.
              </p>
              <label className="reentry-reason-field">
                Lý do duyệt
                <textarea
                  autoFocus
                  rows={3}
                  maxLength={500}
                  value={reentryReason}
                  onChange={(event) => setReentryReason(event.target.value)}
                  placeholder="Nhập lý do để lưu vào nhật ký…"
                />
              </label>
            </div>
            <footer className="reentry-modal-actions">
              <button
                className="button secondary"
                type="button"
                disabled={reentrySubmitting}
                onClick={() => setReentryCandidate(null)}
              >
                Hủy
              </button>
              <button
                className="button primary"
                type="button"
                disabled={reentrySubmitting || reentryReason.trim().length < 3}
                onClick={() => void approveReentry()}
              >
                <LuRotateCcw aria-hidden="true" />
                {reentrySubmitting ? 'Đang duyệt…' : 'Duyệt cho vào lại'}
              </button>
            </footer>
          </section>
        </div>
      ) : null}
      {lockDialog && selected ? (
        <LockCandidateModal
          candidate={lockDialog.candidate}
          mode={lockDialog.mode}
          onClose={closeLockDialog}
          onSubmit={submitCandidateLock}
        />
      ) : null}
    </>
  );
}
