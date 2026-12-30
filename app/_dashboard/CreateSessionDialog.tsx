import {
  LuArrowRight,
  LuArrowLeft,
  LuBookOpen,
  LuCalendarCheck2,
  LuCalendarClock,
  LuCalendarRange,
  LuCircleCheck,
  LuClock,
  LuEye,
  LuFileText,
  LuHash,
  LuLayers,
  LuClipboardList,
  LuPlus,
  LuSparkles,
  LuTimer,
  LuTriangleAlert,
  LuType,
  LuX,
} from 'react-icons/lu';
import FormSourceAutocomplete from '@/components/FormSourceAutocomplete';
import DropdownSelect from '@/components/DropdownSelect';
import BatchSessionCreate from '@/components/BatchSessionCreate';
import ExamSessionAllocation from '@/components/ExamSessionAllocation';
import SessionPlacementFields from '@/components/SessionPlacementFields';
import { termState, waveState, WAVE_STATE_LABELS, windowLabel } from '@/components/exam-calendar';
import { localDateTime } from './format';
import { type useCreateSession } from './useCreateSession';
import { type Dashboard } from './useDashboard';

export function CreateSessionDialog({
  dashboard,
  creation,
}: {
  dashboard: Dashboard;
  creation: ReturnType<typeof useCreateSession>;
}) {
  const { setSessionPage, setActiveTab, sessions, setSessionDetailOpen, busy, terms, setCreateOpen, setNotice, load } =
    dashboard;
  const {
    createStep,
    createStepDirection,
    sessionDraft,
    setSessionDraft,
    createMode,
    setCreateMode,
    draftTermId,
    draftWaveId,
    sessionPlacementSelection,
    setSessionPlacementSelection,
    datesResetKey,
    setDatesResetKey,
    codeTouched,
    examCodeTouched,
    nameTouched,
    createSession,
    validateCreateStep,
    goToCreateStep,
    syncSessionDraft,
    draftMinutes,
    draftDurationLabel,
    draftTerm,
    draftWave,
    draftExamCodeSuggestion,
    draftOutsideWindow,
    applyDraftPlacement,
  } = creation;
  return (
    <div
      className="create-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) setCreateOpen(false);
      }}
    >
      <section
        className={`create-modal${createMode === 'batch' ? ' is-batch' : createMode === 'allocate' ? ' is-allocation' : ' is-session-create'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-modal-title"
      >
        <header className="create-modal-head">
          <div className="create-modal-heading">
            {createMode === 'single' ? <p className="eyebrow">QUẢN TRỊ KỲ THI</p> : null}
            <h2 id="create-modal-title">Tạo phiên thi</h2>
          </div>
          <div className="create-mode-toggle" role="group" aria-label="Chế độ tạo ca thi">
            <button
              type="button"
              className={createMode === 'single' ? 'active' : ''}
              aria-pressed={createMode === 'single'}
              onClick={() => setCreateMode('single')}
            >
              <LuCalendarCheck2 aria-hidden="true" />
              Một ca
            </button>
            <button
              type="button"
              className={createMode === 'batch' ? 'active' : ''}
              aria-pressed={createMode === 'batch'}
              onClick={() => setCreateMode('batch')}
            >
              <LuLayers aria-hidden="true" />
              Hàng loạt theo đợt
            </button>
            <button
              type="button"
              className={createMode === 'allocate' ? 'active' : ''}
              aria-pressed={createMode === 'allocate'}
              onClick={() => setCreateMode('allocate')}
            >
              <LuSparkles aria-hidden="true" />
              Tự xếp phiên
            </button>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Đóng hộp thoại tạo ca thi"
            disabled={busy}
            onClick={() => setCreateOpen(false)}
          >
            <LuX aria-hidden="true" />
          </button>
        </header>
        <div className="create-modal-body">
          {createMode === 'allocate' ? (
            <ExamSessionAllocation
              terms={terms}
              initialTermId={draftTermId}
              initialWaveId={draftWaveId}
              onCreated={(sessionCount, studentCount, waveMode) => {
                setNotice(
                  `Đã tạo ${sessionCount} phiên thi và xếp ${studentCount} ${waveMode ? 'lượt thi' : 'sinh viên'}.`,
                );
                setCreateOpen(false);
                setSessionPage(1);
                setActiveTab('sessions');
                setSessionDetailOpen(false);
                void load();
              }}
            />
          ) : createMode === 'batch' ? (
            <BatchSessionCreate
              terms={terms}
              sessions={sessions}
              onCreated={(count, outside) => {
                setNotice(`Đã tạo ${count} phiên thi hàng loạt.${outside ? ' Một số phiên nằm ngoài khung đợt.' : ''}`);
                setCreateOpen(false);
                setSessionPage(1);
                setActiveTab('sessions');
                setSessionDetailOpen(false);
                void load();
              }}
            />
          ) : (
            <form
              className="session-create-form"
              noValidate
              onInput={(event) => syncSessionDraft(event.currentTarget)}
              onSubmit={(event) => void createSession(event)}
            >
              <section
                className="session-create-group"
                data-create-step="0"
                data-direction={createStepDirection}
                hidden={createStep !== 0}
              >
                <header className="session-step-head">
                  <span className="session-step-icon">
                    <LuClipboardList aria-hidden="true" />
                  </span>
                  <div className="session-step-title">
                    <h3>Nhận diện kỳ thi</h3>
                    <p>Thông tin giúp hội đồng và giám thị nhận đúng ca trong danh sách.</p>
                  </div>
                  <span className="session-step-chip">BƯỚC 1 / 3</span>
                </header>
                <div className="session-list-preview">
                  <div className="session-list-preview-head">
                    <LuEye aria-hidden="true" />
                    <span>Xem trước trong danh sách ca thi</span>
                    <span className="session-preview-live">
                      <i aria-hidden="true" />
                      Trực tiếp
                    </span>
                  </div>
                  <table className="session-preview-table">
                    <thead>
                      <tr>
                        <th>Mã phiên</th>
                        <th>Tên kỳ thi</th>
                        <th>Kỳ · Đợt</th>
                        <th>Môn thi</th>
                        <th>Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <span className={`session-preview-code${sessionDraft.code.trim() ? '' : ' placeholder'}`}>
                            {sessionDraft.code.trim() || 'mã-ca'}
                          </span>
                        </td>
                        <td>
                          <span className={`session-preview-name${sessionDraft.name.trim() ? '' : ' placeholder'}`}>
                            {sessionDraft.name.trim() || 'Tên kỳ thi'}
                          </span>
                        </td>
                        <td>
                          {draftTerm ? (
                            <span className="session-term-chip">
                              <strong>{draftTerm.code}</strong>
                              {draftWave ? (
                                <>
                                  <i aria-hidden="true">·</i>
                                  {draftWave.code}
                                </>
                              ) : null}
                            </span>
                          ) : (
                            <span className="placeholder">—</span>
                          )}
                        </td>
                        <td>
                          <span className={sessionDraft.subject.trim() ? '' : 'placeholder'}>
                            {sessionDraft.subject.trim() || 'Môn thi'}
                          </span>
                        </td>
                        <td>
                          <span className="badge draft">Nháp</span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <div className="session-preview-card">
                    <span className="session-card-top">
                      <strong className={sessionDraft.code.trim() ? '' : 'placeholder'}>
                        {sessionDraft.code.trim() || 'mã-ca'}
                      </strong>
                      <span className="badge draft">Nháp</span>
                    </span>
                    <span className={`session-card-name${sessionDraft.name.trim() ? '' : ' placeholder'}`}>
                      {sessionDraft.name.trim() || 'Tên kỳ thi'}
                    </span>
                    <span className="session-card-chips">
                      {draftTerm ? (
                        <span className="session-term-chip">
                          <strong>{draftTerm.code}</strong>
                          {draftWave ? (
                            <>
                              <i aria-hidden="true">·</i>
                              {draftWave.code}
                            </>
                          ) : null}
                        </span>
                      ) : (
                        <span className="placeholder">—</span>
                      )}
                      <span className={`session-card-subject${sessionDraft.subject.trim() ? '' : ' placeholder'}`}>
                        {sessionDraft.subject.trim() || 'Môn thi'}
                      </span>
                    </span>
                  </div>
                </div>
                {terms.length ? (
                  <div className="session-placement">
                    <label>
                      Kỳ học
                      <DropdownSelect
                        portal
                        ariaLabel="Chọn kỳ học"
                        value={draftTermId}
                        onChange={(value) => {
                          const next = terms.find((item) => item.id === value);
                          const wave = next?.waves.find((item) => waveState(item) === 'open') ?? next?.waves[0];
                          applyDraftPlacement(value, wave?.id ?? '');
                        }}
                        options={terms.map((item) => ({
                          value: item.id,
                          label: item.name,
                          secondaryLabel: windowLabel(item.startsAt, item.endsAt),
                          leading: <span className="term-code-chip">{item.code}</span>,
                        }))}
                        placeholder="Chọn kỳ học"
                      />
                    </label>
                    <label>
                      Đợt thi
                      <DropdownSelect
                        portal
                        ariaLabel="Chọn đợt thi"
                        value={draftWaveId}
                        onChange={(value) => applyDraftPlacement(draftTermId, value)}
                        options={(draftTerm?.waves ?? []).map((item) => ({
                          value: item.id,
                          label: item.name,
                          secondaryLabel: windowLabel(item.startsAt, item.endsAt),
                          leading: (
                            <span className={`wave-code-chip code-${item.code.toLowerCase()}`}>{item.code}</span>
                          ),
                        }))}
                        placeholder="Chọn đợt thi"
                      />
                    </label>
                    {draftWave ? (
                      <span className={`wave-state-pill ${waveState(draftWave)}`}>
                        {WAVE_STATE_LABELS[waveState(draftWave)]}
                      </span>
                    ) : null}
                    {draftTerm ? (
                      <span className="session-term-meta">
                        Kỳ {draftTerm.code}
                        <span className={`wave-state-pill ${termState(draftTerm)}`}>
                          {WAVE_STATE_LABELS[termState(draftTerm)]}
                        </span>
                        {draftWave ? (
                          <span className="session-term-meta-wave">
                            Đợt {draftWave.code}
                            <span className={`wave-state-pill ${waveState(draftWave)}`}>
                              {WAVE_STATE_LABELS[waveState(draftWave)]}
                            </span>
                          </span>
                        ) : null}
                        <span className="session-term-window">{windowLabel(draftTerm.startsAt, draftTerm.endsAt)}</span>
                      </span>
                    ) : null}
                  </div>
                ) : (
                  <p className="session-step-hint">
                    <LuTriangleAlert aria-hidden="true" />
                    <span>
                      Chưa có kỳ học. Mở mục <strong>Kỳ thi</strong> để tạo kỳ SP / SU / FA trước khi xếp ca.
                    </span>
                  </p>
                )}
                {draftWave ? (
                  <SessionPlacementFields
                    key={draftWave.id}
                    waveId={draftWave.id}
                    value={sessionPlacementSelection}
                    onChange={(value) => {
                      setSessionPlacementSelection(value);
                      setSessionDraft((draft) => ({ ...draft, subject: value.subject }));
                    }}
                    onSlot={(slot) => {
                      if (!slot) return;
                      setSessionDraft((draft) => ({
                        ...draft,
                        startsAt: localDateTime(new Date(slot.startsAt)),
                        endsAt: localDateTime(new Date(slot.endsAt)),
                      }));
                      setDatesResetKey((key) => key + 1);
                    }}
                  />
                ) : null}
                <div className="session-create-fields session-create-fields-three">
                  <label>
                    Mã phiên
                    <span className="session-input">
                      <LuHash aria-hidden="true" />
                      <input
                        name="code"
                        required
                        minLength={2}
                        value={sessionDraft.code}
                        onChange={(event) => {
                          codeTouched.current = true;
                          setSessionDraft((draft) => ({ ...draft, code: event.target.value }));
                        }}
                        placeholder="VD: FA26-FE-001"
                        autoComplete="off"
                        autoFocus
                      />
                    </span>
                  </label>
                  <label>
                    Tên kỳ thi
                    <span className="session-input">
                      <LuType aria-hidden="true" />
                      <input
                        name="name"
                        required
                        minLength={2}
                        value={sessionDraft.name}
                        onChange={(event) => {
                          nameTouched.current = true;
                          setSessionDraft((draft) => ({ ...draft, name: event.target.value }));
                        }}
                        placeholder="Kỳ Fall 2026 · Đợt FE"
                        autoComplete="off"
                      />
                    </span>
                    <span className="session-selected-subject">
                      <span>Môn thi</span>
                      <strong>{sessionPlacementSelection.subject || 'Chọn môn trong danh sách đợt'}</strong>
                    </span>
                  </label>
                </div>
              </section>
              <section
                className="session-create-group"
                data-create-step="1"
                data-direction={createStepDirection}
                hidden={createStep !== 1}
              >
                <header className="session-step-head">
                  <span className="session-step-icon">
                    <LuFileText aria-hidden="true" />
                  </span>
                  <div className="session-step-title">
                    <h3>Đề thi</h3>
                    <p>Gán mã đề và nguồn đề đã duyệt; đề sẽ nạp ngay khi tạo ca.</p>
                  </div>
                  <span className="session-step-chip">BƯỚC 2 / 3</span>
                </header>
                <div className="session-create-fields session-create-fields-two">
                  <label>
                    M&#227; &#273;&#7873;
                    <span className="session-input">
                      <LuFileText aria-hidden="true" />
                      <input
                        name="examCode"
                        required
                        value={sessionDraft.examCode || draftExamCodeSuggestion}
                        onChange={(event) => {
                          examCodeTouched.current = true;
                          setSessionDraft((draft) => ({ ...draft, examCode: event.target.value }));
                        }}
                        autoComplete="off"
                      />
                    </span>
                    <small>
                      M&#227; g&#7907;i &#253; theo ng&#224;y thi (YYYYDDMM); b&#7841;n c&#243; th&#7875; s&#7917;a. Ca
                      tr&#249;ng ng&#224;y d&#249;ng h&#7853;u t&#7889; _001, _002.
                    </small>
                  </label>
                  {sessionPlacementSelection.slotId && sessionPlacementSelection.subjectId ? (
                    <p className="session-step-hint">
                      <LuBookOpen aria-hidden="true" />
                      <span>Đề được lấy từ kho của môn trong đợt khi mở ca.</span>
                    </p>
                  ) : (
                    <label className="session-source-label">
                      Mã nguồn đề trong kho (tùy chọn)
                      <FormSourceAutocomplete name="formSourceId" className="session-source-autocomplete" />
                    </label>
                  )}
                </div>
                <p className="session-step-hint">
                  <LuCircleCheck aria-hidden="true" />
                  <span>
                    <strong>Nguồn đề là tùy chọn.</strong> Nếu nhập mã nguồn đề, đề sẽ được nạp và ghim ngay khi tạo ca
                    — không cần tải lại trong chi tiết.
                  </span>
                </p>
              </section>
              <section
                className="session-create-group"
                data-create-step="2"
                data-direction={createStepDirection}
                hidden={createStep !== 2}
              >
                <header className="session-step-head">
                  <span className="session-step-icon">
                    <LuCalendarClock aria-hidden="true" />
                  </span>
                  <div className="session-step-title">
                    <h3>Thời gian tổ chức</h3>
                    <p>Đặt giờ bắt đầu, kết thúc và thời gian tải bù audio cho ca thi.</p>
                  </div>
                  <span className="session-step-chip">BƯỚC 3 / 3</span>
                </header>
                {draftWave ? (
                  <div
                    className={`wave-window-banner${draftOutsideWindow ? ' is-outside' : ''}`}
                    role="status"
                    aria-live="polite"
                  >
                    <LuCalendarRange aria-hidden="true" />
                    <div>
                      <strong>
                        Khung đợt {draftWave.code}: {windowLabel(draftWave.startsAt, draftWave.endsAt)}
                      </strong>
                      <span>
                        {draftOutsideWindow
                          ? 'Thời gian ca đang nằm ngoài khung đợt — vẫn tạo được nhưng nên kiểm tra lại.'
                          : 'Thời gian ca nằm trong khung đợt đã chọn.'}
                      </span>
                    </div>
                    <button
                      className="button secondary compact"
                      type="button"
                      onClick={() => applyDraftPlacement(draftTermId, draftWave.id)}
                    >
                      Đặt theo khung đợt
                    </button>
                  </div>
                ) : null}
                <div className="session-create-fields session-create-fields-two session-create-dates">
                  <label>
                    Bắt đầu
                    <span className="session-input">
                      <LuClock aria-hidden="true" />
                      <input
                        key={`start-${draftTermId}-${draftWaveId}-${datesResetKey}`}
                        name="startsAt"
                        type="datetime-local"
                        required
                        defaultValue={sessionDraft.startsAt}
                        readOnly
                      />
                    </span>
                  </label>
                  <label>
                    Kết thúc
                    <span className="session-input">
                      <LuClock aria-hidden="true" />
                      <input
                        key={`end-${draftTermId}-${draftWaveId}-${datesResetKey}`}
                        name="endsAt"
                        type="datetime-local"
                        required
                        defaultValue={sessionDraft.endsAt}
                        readOnly
                      />
                    </span>
                  </label>
                  <label>
                    Thời gian tải bù audio (giây)
                    <span className="session-input">
                      <LuTimer aria-hidden="true" />
                      <input
                        name="lateUploadGraceSeconds"
                        type="number"
                        min={0}
                        max={3600}
                        step={30}
                        defaultValue={0}
                      />
                    </span>
                    <small>Máy chủ giới hạn tối đa bằng 10% thời lượng ca thi.</small>
                  </label>
                </div>
                {draftMinutes != null ? (
                  <div
                    className={`session-duration${draftMinutes > 0 ? '' : ' invalid'}`}
                    role="status"
                    aria-live="polite"
                  >
                    {draftMinutes > 0 ? (
                      <>
                        <LuTimer aria-hidden="true" />
                        <span>Thời lượng dự kiến</span>
                        <strong>{draftDurationLabel}</strong>
                      </>
                    ) : (
                      <>
                        <LuTriangleAlert aria-hidden="true" />
                        <span>Giờ kết thúc phải sau giờ bắt đầu.</span>
                      </>
                    )}
                  </div>
                ) : null}
                <p className="session-step-hint">
                  <LuCircleCheck aria-hidden="true" />
                  <span>
                    <strong>Sau khi tạo, ca ở trạng thái Nháp.</strong> Bạn vẫn có thể thêm thí sinh và phân công giám
                    thị trước khi lên lịch.
                  </span>
                </p>
              </section>
              <footer className="session-create-footer">
                <div className="session-create-footer-start">
                  {createStep > 0 ? (
                    <button className="button secondary" type="button" onClick={() => goToCreateStep(createStep - 1)}>
                      <LuArrowLeft aria-hidden="true" />
                      Quay lại
                    </button>
                  ) : (
                    <span className="session-step-count">Bước {createStep + 1} / 3</span>
                  )}
                </div>
                <div className="session-footer-dots" aria-hidden="true">
                  {[0, 1, 2].map((index) => (
                    <span key={index} className={index === createStep ? 'current' : index < createStep ? 'done' : ''} />
                  ))}
                </div>
                {createStep < 2 ? (
                  <button
                    key="next"
                    className="button primary"
                    type="button"
                    onClick={(event) => {
                      const form = event.currentTarget.form;
                      if (form && validateCreateStep(form, createStep)) goToCreateStep(createStep + 1);
                    }}
                  >
                    Tiếp tục
                    <LuArrowRight aria-hidden="true" />
                  </button>
                ) : (
                  <button key="submit" className="button primary" type="submit" disabled={busy}>
                    {busy ? (
                      'Đang tạo ca…'
                    ) : (
                      <>
                        <LuPlus aria-hidden="true" />
                        Tạo phiên thi
                      </>
                    )}
                  </button>
                )}
              </footer>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
