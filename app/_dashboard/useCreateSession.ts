import { FormEvent, useEffect, useRef, useState } from 'react';
import { type ExamSlot, type ExamWave, currentTerm, waveState } from '@/components/exam-calendar';
import { nextExamCode } from '@/components/exam-code';
import { type Session } from './models';
import { localDateTime } from './format';
import { request } from './api';
import { type DashboardState } from './useDashboard';

export function useCreateSession(dashboard: DashboardState) {
  const {
    setSessionPage,
    setActiveTab,
    sessions,
    setSessionDetailOpen,
    setBusy,
    terms,
    setCreateOpen,
    setError,
    setNotice,
    load,
  } = dashboard;
  const freshSessionDraft = () => ({
    code: '',
    name: '',
    subject: '',
    examCode: '',
    formSourceId: '',
    startsAt: localDateTime(new Date(Date.now() + 86400000)),
    endsAt: localDateTime(new Date(Date.now() + 90000000)),
  });
  const [createStep, setCreateStep] = useState(0);
  const [createStepDirection, setCreateStepDirection] = useState<'forward' | 'backward'>('forward');
  const stepEnteredAt = useRef(0);
  const [sessionDraft, setSessionDraft] = useState(freshSessionDraft);
  const [createMode, setCreateMode] = useState<'single' | 'batch' | 'allocate'>('single');
  const [draftTermId, setDraftTermId] = useState('');
  const [draftWaveId, setDraftWaveId] = useState('');
  const [sessionPlacementSelection, setSessionPlacementSelection] = useState({
    slotId: '',
    subjectId: '',
    roomId: '',
    subject: '',
  });
  const [datesResetKey, setDatesResetKey] = useState(0);
  const codeTouched = useRef(false);
  const examCodeTouched = useRef(false);
  const nameTouched = useRef(false);
  async function createSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (createStep < 2) {
      if (validateCreateStep(form, createStep)) goToCreateStep(createStep + 1);
      return;
    }
    // Nuốt submit do click đúp / giữ Enter từ nút "Tiếp tục" vừa đổi thành nút tạo ở cùng vị trí.
    if (Date.now() - stepEnteredAt.current < 600) return;
    if (!validateCreateStep(form, createStep)) return;
    const data = new FormData(form);
    const startsAt = new Date(String(data.get('startsAt'))).toISOString();
    const endsAt = new Date(String(data.get('endsAt'))).toISOString();
    const formSourceId = String(data.get('formSourceId') ?? '').trim();
    if (
      formSourceId &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(formSourceId) &&
      !/^[A-Z0-9][A-Z0-9-]{0,19}-F(?:0[1-9]|[1-9][0-9])$/i.test(formSourceId)
    ) {
      setError('Mã nguồn đề không hợp lệ. Dùng mã như PEN401-F04 hoặc UUID cũ.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await request<{ session?: Session; id?: string; warnings?: string[] }>('/api/v1/exam-sessions', {
        method: 'POST',
        body: JSON.stringify({
          code: data.get('code'),
          name: data.get('name'),
          subject: data.get('subject'),
          startsAt,
          endsAt,
          ...(data.get('examComponent') && { examComponent: data.get('examComponent') }),
          slotId: data.get('slotId'),
          subjectId: data.get('subjectId'),
          roomId: data.get('roomId'),
          ...(examCodeTouched.current ? { examCode: String(data.get('examCode') ?? '').trim() } : {}),
          lateUploadGraceSeconds: Number(data.get('lateUploadGraceSeconds') ?? 0),
          ...(formSourceId ? { formSourceId } : {}),
          ...(draftTermId ? { termId: draftTermId } : {}),
          ...(draftWaveId ? { waveId: draftWaveId } : {}),
        }),
      });
      const outsideNote = result.warnings?.includes('OUTSIDE_WAVE_WINDOW')
        ? ' Lưu ý: ca nằm ngoài khung thời gian của đợt đã chọn.'
        : '';
      const generatedCodeNote = result.session?.examCode ? ` Code: ${result.session.examCode}.` : '';
      const createdId = result.session?.id ?? result.id ?? null;
      let importedRevision: number | null = null;
      if (formSourceId && createdId) {
        try {
          const { importedExam } = await request<{ importedExam: { revisionNo: number } }>(
            `/api/v1/exam-sessions/${createdId}/exam-package/import`,
            { method: 'POST' },
          );
          importedRevision = importedExam.revisionNo;
        } catch (cause) {
          setError(
            `Đã tạo ca thi nhưng chưa nạp được đề từ kho: ${cause instanceof Error ? cause.message : 'lỗi không xác định.'} Mở chi tiết ca để tải lại.`,
          );
        }
      }
      if (importedRevision != null)
        setNotice(`Đã tạo ca thi và nạp đề revision ${importedRevision} từ kho.${generatedCodeNote}${outsideNote}`);
      else if (!formSourceId || !createdId)
        setNotice(`Đã tạo ca thi ở trạng thái Nháp.${generatedCodeNote}${outsideNote}`);
      await load();
      form.reset();
      setCreateStep(0);
      setSessionDraft(freshSessionDraft());
      setSessionPage(1);
      setActiveTab('sessions');
      setSessionDetailOpen(false);
      setCreateOpen(false);
      codeTouched.current = false;
      examCodeTouched.current = false;
      nameTouched.current = false;
      if (draftTermId && draftWaveId) applyDraftPlacement(draftTermId, draftWaveId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tạo được ca thi.');
    } finally {
      setBusy(false);
    }
  }

  function validateCreateStep(form: HTMLFormElement, step: number) {
    const group = form.querySelector<HTMLElement>(`[data-create-step="${step}"]`);
    const inputs = Array.from(
      group?.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('input, select, textarea') ??
        [],
    );
    if (inputs.some((input) => !input.checkValidity())) return false;
    if (
      step === 0 &&
      draftWaveId &&
      (!sessionPlacementSelection.slotId || !sessionPlacementSelection.subjectId || !sessionPlacementSelection.roomId)
    ) {
      setError('Vui lòng chọn khung giờ ca, môn thi và phòng đã đăng ký trong đợt.');
      return false;
    }
    if (step === 2) {
      const data = new FormData(form);
      const start = new Date(String(data.get('startsAt'))).getTime();
      const end = new Date(String(data.get('endsAt'))).getTime();
      const term = terms.find((item) => item.id === draftTermId);
      const wave = term?.waves.find((item) => item.id === draftWaveId);
      let message = '';
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
        message = 'Thời gian kết thúc phải sau thời gian bắt đầu.';
      else if (end - start < 15 * 60_000 || end - start > 8 * 60 * 60_000)
        message = 'Thời lượng ca phải từ 15 phút đến 8 giờ.';
      else if (!term || !wave || start < new Date(term.startsAt).getTime() || end > new Date(term.endsAt).getTime())
        message = 'Toàn bộ ca thi phải nằm trong khung thời gian của kỳ.';
      else if (start < new Date(wave.startsAt).getTime() || end > new Date(wave.endsAt).getTime())
        message = 'Toàn bộ ca thi phải nằm trong khung thời gian của đợt.';
      if (message) {
        setError(message);
        return false;
      }
    }
    return true;
  }

  function goToCreateStep(step: number) {
    setCreateStepDirection(step > createStep ? 'forward' : 'backward');
    setError('');
    stepEnteredAt.current = Date.now();
    setCreateStep(step);
  }

  function syncSessionDraft(form: HTMLFormElement) {
    const data = new FormData(form);
    setSessionDraft({
      code: String(data.get('code') ?? ''),
      name: String(data.get('name') ?? ''),
      subject: String(data.get('subject') ?? ''),
      examCode: examCodeTouched.current ? String(data.get('examCode') ?? '') : '',
      formSourceId: String(data.get('formSourceId') ?? ''),
      startsAt: String(data.get('startsAt') ?? ''),
      endsAt: String(data.get('endsAt') ?? ''),
    });
  }

  const draftStartMs = sessionDraft.startsAt ? new Date(sessionDraft.startsAt).getTime() : NaN;
  const draftEndMs = sessionDraft.endsAt ? new Date(sessionDraft.endsAt).getTime() : NaN;
  const draftMinutes =
    Number.isFinite(draftStartMs) && Number.isFinite(draftEndMs)
      ? Math.round((draftEndMs - draftStartMs) / 60000)
      : null;
  const draftDurationLabel =
    draftMinutes != null && draftMinutes > 0
      ? draftMinutes >= 60
        ? `${Math.floor(draftMinutes / 60)} giờ${draftMinutes % 60 ? ` ${draftMinutes % 60} phút` : ''}`
        : `${draftMinutes} phút`
      : null;
  const draftTerm = terms.find((item) => item.id === draftTermId) ?? null;
  const draftWave = draftTerm?.waves.find((item) => item.id === draftWaveId) ?? null;
  const draftExamCodeSuggestion =
    draftTerm && draftWave && Number.isFinite(draftStartMs)
      ? nextExamCode(
          draftTerm.code,
          draftWave.code,
          new Date(draftStartMs).toISOString(),
          sessions.map((item) => item.examCode),
        )
      : '';
  const draftOutsideWindow = Boolean(
    draftWave &&
      Number.isFinite(draftStartMs) &&
      Number.isFinite(draftEndMs) &&
      (draftStartMs < new Date(draftWave.startsAt).getTime() || draftEndMs > new Date(draftWave.endsAt).getTime()),
  );

  function openCreateSession(mode: 'single' | 'batch' | 'allocate' = 'single') {
    setCreateMode(mode);
    setError('');
    setCreateOpen(true);
  }

  function createFromCalendar(slot: ExamSlot, wave: ExamWave) {
    applyDraftPlacement(wave.termId, wave.id);
    setSessionPlacementSelection({ slotId: slot.id, subjectId: '', roomId: '', subject: '' });
    setSessionDraft((draft) => ({
      ...draft,
      startsAt: localDateTime(new Date(slot.startsAt)),
      endsAt: localDateTime(new Date(slot.endsAt)),
    }));
    setCreateStep(0);
    setCreateStepDirection('forward');
    openCreateSession();
  }

  function applyDraftPlacement(termId: string, waveId: string) {
    setDraftTermId(termId);
    setDraftWaveId(waveId);
    setSessionPlacementSelection({ slotId: '', subjectId: '', roomId: '', subject: '' });
    const wave = terms.find((item) => item.id === termId)?.waves.find((item) => item.id === waveId);
    if (!wave) return;
    const start = new Date(wave.startsAt).getTime();
    const end = Math.min(new Date(wave.endsAt).getTime(), start + 7200000);
    examCodeTouched.current = false;
    setSessionDraft((draft) => ({
      ...draft,
      examCode: '',
      startsAt: localDateTime(new Date(start)),
      endsAt: localDateTime(new Date(end)),
    }));
    setDatesResetKey((key) => key + 1);
  }

  useEffect(() => {
    if (!terms.length || draftTermId) return;
    const term = currentTerm(terms) ?? terms.findLast((item) => !item.closedAt);
    const wave = term?.waves.find((item) => waveState(item) === 'open') ?? term?.waves[0];
    if (term && wave) applyDraftPlacement(term.id, wave.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terms, draftTermId]);

  useEffect(() => {
    const term = terms.find((item) => item.id === draftTermId);
    const wave = term?.waves.find((item) => item.id === draftWaveId);
    if (!term || !wave) return;
    const count = sessions.filter((item) => item.waveId === wave.id).length;
    const pad = (value: number) => String(value).padStart(3, '0');
    setSessionDraft((draft) => ({
      ...draft,
      ...(codeTouched.current ? {} : { code: `${term.code}-${wave.code}-${pad(count + 1)}` }),
      ...(nameTouched.current ? {} : { name: `${term.name} · Đợt ${wave.code}` }),
    }));
  }, [terms, sessions, draftTermId, draftWaveId]);

  return {
    createStep,
    setCreateStep,
    createStepDirection,
    setCreateStepDirection,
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
    openCreateSession,
    createFromCalendar,
    applyDraftPlacement,
  };
}
