import Link from 'next/link';
import FormSourceAutocomplete from '@/components/FormSourceAutocomplete';
import { Button } from '@/components/ui/button';
import { canOperateExams } from '@/utils/permissions';
import { dateLabel, localDateTime } from './format';
import { type useSessionDetails } from './useSessionDetails';
import { type Dashboard } from './useDashboard';

export function SessionConfig({
  dashboard,
  details,
}: {
  dashboard: Dashboard;
  details: ReturnType<typeof useSessionDetails>;
}) {
  const { openTerm, user, detailTab, busy, selected } = dashboard;
  const {
    importingExam,
    selectedUsesExamBank,
    selectedScheduleValid,
    selectedStartAllowed,
    updateSession,
    importExamPackage,
    updateStatus,
  } = details;
  return (
    <>
      {detailTab === 'config' ? (
        <div id="detail-panel-config" className="detail-tab-panel" role="tabpanel" aria-labelledby="detail-tab-config">
          <div className="detail-facts">
            <div>
              <small>THỜI GIAN</small>
              <strong>
                {dateLabel(selected.startsAt)} –{' '}
                {new Date(selected.endsAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
              </strong>
            </div>
            <div>
              <small>MÃ ĐỀ</small>
              <strong>{selected.examCode || 'Chưa có mã đề'}</strong>
            </div>
            <div className="detail-facts-actions">
              {canOperateExams(user.role) && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') ? (
                <>
                  {selected.status === 'DRAFT' ? (
                    <button
                      className="button primary"
                      disabled={busy || !selectedScheduleValid}
                      title={
                        !selectedScheduleValid
                          ? 'Lịch ca không hợp lệ; hãy chỉnh sửa trước khi lên lịch'
                          : 'Đưa lên lịch'
                      }
                      onClick={() => void updateStatus('SCHEDULED')}
                    >
                      Đưa lên lịch
                    </button>
                  ) : (
                    <button
                      className="button primary session-action-button"
                      disabled={busy || !selectedStartAllowed || selected.candidates.length === 0}
                      title={
                        selected.candidates.length === 0
                          ? 'Thêm ít nhất một thí sinh vào ca trước khi bắt đầu'
                          : !selectedScheduleValid
                            ? 'Lịch ca không hợp lệ; hãy chỉnh sửa trước khi bắt đầu'
                            : !selectedStartAllowed
                              ? 'Chỉ bắt đầu trong khoảng giờ đã lên lịch'
                              : 'Bắt đầu ca thi'
                      }
                      onClick={() => void updateStatus('IN_PROGRESS')}
                    >
                      Bắt đầu ca
                    </button>
                  )}
                  <button
                    className="button danger-quiet"
                    disabled={busy}
                    title="Hủy ca thi"
                    onClick={() => void updateStatus('CANCELLED')}
                  >
                    Hủy ca
                  </button>
                </>
              ) : null}
              {canOperateExams(user.role) && selected.status === 'IN_PROGRESS' ? (
                <button
                  className="button primary session-action-button"
                  disabled={busy}
                  title="Kết thúc ca thi"
                  onClick={() => void updateStatus('COMPLETED')}
                >
                  Kết thúc ca
                </button>
              ) : null}
            </div>
          </div>
          {canOperateExams(user.role) ? (
            <div className={`exam-import-panel ${selected.examRevisionNo ? 'is-loaded' : 'is-empty'}`}>
              <div className="exam-import-copy">
                <strong>
                  <i aria-hidden="true" />
                  {selectedUsesExamBank
                    ? 'Kho đề của môn'
                    : selected.examRevisionNo
                      ? 'Đề đã nạp thành công'
                      : 'Chưa nạp đề'}
                </strong>
                {selectedUsesExamBank && ['DRAFT', 'SCHEDULED'].includes(selected.status) ? (
                  <span>Phiên tự lấy đề từ kho của môn trong đợt khi mở ca.</span>
                ) : selected.examRevisionNo ? (
                  <span>
                    {selected.formSourceId} · Phiên bản {selected.examRevisionNo}
                  </span>
                ) : selectedUsesExamBank ? (
                  <span>
                    Đối chiếu đề theo ca tại Kho đề của môn {selected.subjectCode ?? selected.subject} trong đợt{' '}
                    {selected.wave?.code}.
                  </span>
                ) : ['DRAFT', 'SCHEDULED'].includes(selected.status) ? (
                  <span>Nhập mã nguồn đề rồi lưu để bắt đầu nạp.</span>
                ) : (
                  <span>Không có thông tin phiên bản đề của ca này.</span>
                )}
              </div>
              <div className="exam-import-actions">
                {selectedUsesExamBank && selected.termId && selected.waveId && !selected.examRevisionNo && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => openTerm(selected.termId!, 'waves', selected.waveId!)}
                  >
                    Mở cấu hình đợt
                  </Button>
                )}
                {selected.examRevisionNo ? (
                  <Link className="button secondary" href={`/sessions/${selected.id}/exam`}>
                    Xem đề đã nạp
                  </Link>
                ) : null}
                {!selectedUsesExamBank && ['DRAFT', 'SCHEDULED'].includes(selected.status) ? (
                  <button
                    className="button secondary"
                    type="button"
                    disabled={busy || !selected.formSourceId}
                    title={!selected.formSourceId ? 'Nhập và lưu mã nguồn đề trước khi tải' : 'Tải và ghim đề từ kho'}
                    onClick={() => void importExamPackage()}
                  >
                    {importingExam ? 'Đang tải đề…' : selected.examRevisionNo ? 'Tải bản duyệt mới' : 'Tải đề từ kho'}
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}
          {canOperateExams(user.role) && (selected.status === 'DRAFT' || selected.status === 'SCHEDULED') ? (
            <form key={selected.id} className="form-grid edit-form" onSubmit={(event) => void updateSession(event)}>
              <div className="edit-form-heading">
                <strong>Thông tin cấu hình</strong>
                <small>Cập nhật thông tin và thời gian của ca thi.</small>
              </div>
              <div className="edit-form-fields">
                <label>
                  Mã phiên
                  <input name="code" required defaultValue={selected.code} />
                </label>
                <label>
                  Tên kỳ thi
                  <input name="name" required defaultValue={selected.name} />
                </label>
                <label>
                  Môn thi
                  <input name="subject" required defaultValue={selected.subject} />
                </label>
                <label>
                  M&#227; &#273;&#7873;
                  <input name="examCode" required defaultValue={selected.examCode ?? ''} autoComplete="off" />
                  <small>
                    G&#7907;i &#253; theo ng&#224;y thi; c&#243; th&#7875; s&#7917;a. K&#7923;, &#273;&#7907;t v&#224;
                    ng&#224;y ph&#7843;i kh&#7899;p.
                  </small>
                </label>
                {!selectedUsesExamBank && (
                  <label>
                    Mã nguồn đề
                    <FormSourceAutocomplete
                      name="formSourceId"
                      defaultValue={selected.formSourceId ?? ''}
                      placeholder="Mã đề, môn hoặc tên đề public…"
                    />
                  </label>
                )}
                <label>
                  Bắt đầu
                  <input
                    name="startsAt"
                    type="datetime-local"
                    required
                    defaultValue={localDateTime(new Date(selected.startsAt))}
                  />
                </label>
                <label>
                  Kết thúc
                  <input
                    name="endsAt"
                    type="datetime-local"
                    required
                    defaultValue={localDateTime(new Date(selected.endsAt))}
                  />
                </label>

                <label>
                  Gia h&#7841;n t&#7843;i audio (gi&#226;y)
                  <input
                    name="lateUploadGraceSeconds"
                    type="number"
                    min={0}
                    max={3600}
                    step={30}
                    defaultValue={selected.lateUploadGraceSeconds ?? 0}
                  />
                  <small>
                    M&#225;y ch&#7911; gi&#7899;i h&#7841;n t&#7889;i &#273;a b&#7857;ng 10% th&#7901;i l&#432;&#7907;ng
                    ca thi.
                  </small>
                </label>
              </div>
              <div className="form-end">
                <button className="button secondary" disabled={busy}>
                  Lưu thay đổi
                </button>
              </div>
            </form>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
