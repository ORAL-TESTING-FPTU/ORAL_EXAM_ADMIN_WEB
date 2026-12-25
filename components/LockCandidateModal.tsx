'use client';

import { memo, useEffect, useState } from 'react';
import { LuLock, LuLockOpen, LuX } from 'react-icons/lu';

export type LockModalCandidate = {
  id: string;
  fullName: string;
  candidateRef: string;
  studentId?: string | null;
  lock?: { reason: string } | null;
};

type LockCandidateModalProps = {
  candidate: LockModalCandidate;
  mode: 'lock' | 'unlock';
  onClose: () => void;
  onSubmit: (reason: string) => Promise<void>;
};

// Isolated from the dashboard so high-frequency progress SSE updates never
// re-render the reason textarea while the council is typing.
function LockCandidateModal({ candidate, mode, onClose, onSubmit }: LockCandidateModalProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !submitting) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [submitting, onClose]);

  async function submit() {
    const trimmed = reason.trim();
    if (mode === 'lock' && !trimmed) {
      setError('Vui lòng nhập lý do khóa máy thi.');
      return;
    }
    if (trimmed.length > 500) {
      setError('Lý do không được vượt quá 500 ký tự.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(trimmed);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Thao tác thất bại.');
      setSubmitting(false);
    }
  }

  return (
    <div className="reentry-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !submitting) onClose(); }}>
      <section className="reentry-modal" role="dialog" aria-modal="true" aria-labelledby="lock-modal-title">
        <header className="reentry-modal-head">
          <div><p className="eyebrow">GIÁM SÁT BÀI THI</p><h2 id="lock-modal-title">{mode === 'lock' ? 'Khóa máy thi' : 'Mở khóa máy thi'}</h2></div>
          <button className="icon-button" type="button" aria-label="Đóng hộp thoại" disabled={submitting} onClick={onClose}><LuX aria-hidden="true" /></button>
        </header>
        <div className="reentry-modal-body">
          <div className="reentry-candidate"><span className="avatar" aria-hidden="true">{candidate.fullName.slice(0, 1).toUpperCase()}</span><div><strong>{candidate.fullName}</strong><span>{candidate.candidateRef}{candidate.studentId ? ` · ${candidate.studentId}` : ''}</span></div></div>
          <p className="reentry-modal-description">{mode === 'lock' ? 'Máy thi của sinh viên sẽ bị khóa ngay lập tức và không thể tiếp tục làm bài cho đến khi được mở khóa. Chỉ khóa khi phát hiện vi phạm quy chế thi.' : 'Sinh viên sẽ tiếp tục làm bài trên máy thi của mình. Lý do mở khóa là tùy chọn nhưng nên ghi rõ để phục vụ đối chiếu.'}</p>
          {mode === 'unlock' && candidate.lock ? <p className="reentry-modal-description lock-modal-current-reason"><strong>Lý do khóa hiện tại:</strong> {candidate.lock.reason}</p> : null}
          <label className="reentry-reason-field">{mode === 'lock' ? 'Lý do khóa (bắt buộc)' : 'Lý do mở khóa (tùy chọn)'}<textarea autoFocus rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} placeholder={mode === 'lock' ? 'VD: Sử dụng tài liệu ngoài, trao đổi với người khác…' : 'Nhập lý do để lưu vào nhật ký…'} /></label>
          <small className="lock-modal-counter">{reason.trim().length}/500 ký tự</small>
          {error ? <div className="lock-modal-error" role="alert">{error}</div> : null}
        </div>
        <footer className="reentry-modal-actions"><button className="button secondary" type="button" disabled={submitting} onClick={onClose}>Hủy</button><button className="button primary" type="button" disabled={submitting || (mode === 'lock' && !reason.trim())} onClick={() => void submit()}>{mode === 'lock' ? <LuLock aria-hidden="true" /> : <LuLockOpen aria-hidden="true" />}{submitting ? 'Đang xử lý…' : mode === 'lock' ? 'Khóa máy' : 'Mở khóa'}</button></footer>
      </section>
    </div>
  );
}

export default memo(LockCandidateModal);