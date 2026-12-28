'use client';

import { LuCalendarDays, LuCalendarRange, LuPlus, LuRefreshCw } from 'react-icons/lu';

type SessionsEmptyStateProps = {
  canOperate: boolean;
  busy?: boolean;
  onCreate: () => void;
  onManageTerms: () => void;
  onRefresh: () => void;
};

export default function SessionsEmptyState({ canOperate, busy = false, onCreate, onManageTerms, onRefresh }: SessionsEmptyStateProps) {
  const steps = canOperate ? [
    { title: 'Tạo kỳ & đợt', copy: 'Dựng kỳ SP / SU / FA và các đợt B3W, B5W, B10W theo lịch FPTU.' },
    { title: 'Xếp ca vào đợt', copy: 'Tạo từng ca hoặc tạo hàng loạt trong khung đợt đã chọn.' },
    { title: 'Phân công & bắt đầu', copy: 'Thêm giám thị, thí sinh rồi đưa ca lên lịch và bắt đầu ca.' },
  ] : [
    { title: 'Hội đồng xếp phiên', copy: 'Hội đồng tạo phiên thi cho kỳ và đợt đã cấu hình.' },
    { title: 'Phân công giám thị', copy: 'Bạn được thêm vào ca thi với vai trò giám thị.' },
    { title: 'Theo dõi & điểm danh', copy: 'Ca xuất hiện tại đây kèm roster và tiến độ bài làm.' },
  ];

  return (
    <div className="session-empty">
      <div className="session-empty-hero">
        <div className="session-empty-medal" aria-hidden="true">
          <LuCalendarDays />
          <span className="session-empty-chip chip-pe">PE</span>
          <span className="session-empty-chip chip-fe">FE</span>
          <span className="session-empty-chip chip-re">RE</span>
        </div>
        <strong>{canOperate ? 'Chưa có phiên thi nào' : 'Chưa có phiên thi được phân công'}</strong>
        <p>{canOperate ? 'Bắt đầu bằng việc tạo kỳ học và đợt thi, rồi xếp ca đầu tiên vào khung đợt để tổ chức thi.' : 'Hội đồng chưa phân công ca cho bạn. Khi được thêm vào ca, ca sẽ xuất hiện tại đây kèm danh sách thí sinh và tiến độ.'}</p>
        <div className="session-empty-actions">
          {canOperate ? <>
            <button className="button primary" type="button" onClick={onCreate}><LuPlus aria-hidden="true" />Tạo phiên thi</button>
            <button className="button secondary" type="button" onClick={onManageTerms}><LuCalendarRange aria-hidden="true" />Kỳ thi & đợt thi</button>
          </> : <button className="button secondary" type="button" disabled={busy} onClick={onRefresh}><LuRefreshCw aria-hidden="true" />Làm mới danh sách</button>}
        </div>
      </div>
      <ol className="session-empty-steps">
        {steps.map((step, index) => (
          <li key={step.title}>
            <span className="session-empty-step-no" aria-hidden="true">{index + 1}</span>
            <div><strong>{step.title}</strong><span>{step.copy}</span></div>
          </li>
        ))}
      </ol>
    </div>
  );
}
