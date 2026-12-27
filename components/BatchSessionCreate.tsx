'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LuCalendarPlus, LuCircleCheck, LuEye, LuLayers, LuPlus, LuTriangleAlert, LuX } from 'react-icons/lu';
import DropdownSelect from './DropdownSelect';
import FormSourceAutocomplete from './FormSourceAutocomplete';
import { type ExamSlot, type ExamTerm, type ExamWave, calendarRequest, currentTerm, termState, waveState, WAVE_STATE_LABELS, windowLabel } from './exam-calendar';
import { examCodeBase, examCodeSequence, nextExamCode } from './exam-code';

const pad2 = (value: number) => String(value).padStart(2, '0');
const pad3 = (value: number) => String(value).padStart(3, '0');
const toDateInput = (iso: string) => {
  const date = new Date(iso);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
};
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });

type BatchSessionCreateProps = {
  terms: ExamTerm[];
  sessions: Array<{ waveId: string | null; examCode: string | null }>;
  onCreated: (count: number, outsideWindow: boolean) => void;
};
type WaveRoster = { waveSubjects: Array<{ id: string; code: string; name: string }>; waveRooms: Array<{ id: string; code: string; name: string }> };

export default function BatchSessionCreate({ terms, sessions, onCreated }: BatchSessionCreateProps) {
  const initialTerm = currentTerm(terms) ?? terms[terms.length - 1] ?? null;
  const initialWave = initialTerm?.waves.find((wave) => waveState(wave) === 'open') ?? initialTerm?.waves[0] ?? null;
  const [termId, setTermId] = useState(initialTerm?.id ?? '');
  const [waveId, setWaveId] = useState(initialWave?.id ?? '');
  const [subject, setSubject] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [configuredSlots, setConfiguredSlots] = useState<ExamSlot[]>([]);
  const [roster, setRoster] = useState<WaveRoster>({ waveSubjects: [], waveRooms: [] });
  const [examCode, setExamCode] = useState('');
  const [formSourceId, setFormSourceId] = useState('');
  const [codePrefix, setCodePrefix] = useState(initialTerm && initialWave ? `${initialTerm.code}-${initialWave.code}` : '');
  const [namePrefix, setNamePrefix] = useState(initialTerm && initialWave ? `${initialTerm.name} · Đợt ${initialWave.code}` : '');
  const [days, setDays] = useState<string[]>(initialWave ? [toDateInput(initialWave.startsAt)] : []);
  const [dayDraft, setDayDraft] = useState(initialWave ? toDateInput(initialWave.startsAt) : '');
  const [perDay, setPerDay] = useState(4);
  const [graceSeconds, setGraceSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const codeTouched = useRef(false);
  const examCodeTouched = useRef(false);
  const nameTouched = useRef(false);
  const daysTouched = useRef(false);

  const term = terms.find((item) => item.id === termId) ?? null;
  const wave: ExamWave | null = term?.waves.find((item) => item.id === waveId) ?? null;
  const codeStart = sessions.filter((session) => session.waveId === wave?.id).length + 1;

  useEffect(() => {
    if (!terms.length || termId) return;
    const fallback = currentTerm(terms) ?? terms[terms.length - 1];
    setTermId(fallback.id);
    setWaveId(fallback.waves.find((item) => waveState(item) === 'open')?.id ?? fallback.waves[0]?.id ?? '');
  }, [terms, termId]);

  useEffect(() => {
    if (!term || !wave) return;
    if (!codeTouched.current) setCodePrefix(`${term.code}-${wave.code}`);
    if (!nameTouched.current) setNamePrefix(`${term.name} · Đợt ${wave.code}`);
    if (!daysTouched.current) {
      setDays([toDateInput(wave.startsAt)]);
      setDayDraft(toDateInput(wave.startsAt));
    }
  }, [term, wave]);

  useEffect(() => {
    let live = true;
    setConfiguredSlots([]); setRoster({ waveSubjects: [], waveRooms: [] }); setSubject(''); setSubjectId(''); setRoomId('');
    if (!wave) return () => { live = false; };
    void Promise.all([
      calendarRequest<{ slots: ExamSlot[] }>(`/api/v1/exam-waves/${wave.id}/slots`),
      calendarRequest<WaveRoster>(`/api/v1/exam-waves/${wave.id}/roster`),
    ]).then(([slotResult, rosterResult]) => {
      if (!live) return;
      setConfiguredSlots(slotResult.slots); setRoster(rosterResult);
      if (!daysTouched.current && slotResult.slots.length) {
        const dates = [...new Set(slotResult.slots.map((slot) => slot.examDate))].sort();
        setDays(dates); setDayDraft(dates[0]);
        const counts = new Map<string, number>();
        for (const slot of slotResult.slots) counts.set(slot.examDate, (counts.get(slot.examDate) ?? 0) + 1);
        setPerDay(Math.max(1, Math.min(12, ...counts.values())));
      }
    }).catch((cause) => { if (live) setError(cause instanceof Error ? cause.message : 'Không tải được dữ liệu đợt.'); });
    return () => { live = false; };
  }, [wave?.id]);

  const slots = useMemo(() => {
    if (!wave) return [];
    return days.flatMap((day) => configuredSlots.filter((slot) => slot.examDate === day).sort((a, b) => a.slotNo - b.slotNo).slice(0, perDay).map((slot) => ({ startsAt: slot.startsAt, endsAt: slot.endsAt, slotId: slot.id, outside: false })));
  }, [days, perDay, wave, configuredSlots]);
  const shortDays = useMemo(() => days.flatMap((day) => {
    const available = configuredSlots.filter((slot) => slot.examDate === day).length;
    return available < perDay ? [{ day, available }] : [];
  }), [days, perDay, configuredSlots]);

  const capped = slots.length > 60;
  const usable = slots.slice(0, 60);
  const outsideCount = usable.filter((slot) => slot.outside).length;
  const suggestedExamCode = term && wave && usable[0]
    ? nextExamCode(term.code, wave.code, usable[0].startsAt, sessions.map((session) => session.examCode))
    : '';
  useEffect(() => {
    if (!examCodeTouched.current) setExamCode(suggestedExamCode);
  }, [suggestedExamCode]);
  const previewExamCodes = useMemo(() => {
    if (!term || !wave) return [];
    const usedCodes = sessions.map((session) => session.examCode);
    const nextSequences = new Map<string, number>();
    return usable.map((slot, index) => {
      const base = examCodeBase(term.code, wave.code, slot.startsAt);
      const code = index === 0 && examCodeTouched.current && examCode.trim()
        ? examCode.trim().toUpperCase()
        : nextExamCode(term.code, wave.code, slot.startsAt, usedCodes, nextSequences.get(base) ?? 0);
      usedCodes.push(code);
      nextSequences.set(base, examCodeSequence(code) + 1);
      return code;
    });
  }, [examCode, sessions, term, usable, wave]);
  const ready = Boolean(term && wave && subjectId && roomId && subject.trim() && codePrefix.trim().length >= 2 && namePrefix.trim().length >= 2 && usable.length && outsideCount === 0 && shortDays.length === 0);

  function pickTerm(nextTermId: string) {
    examCodeTouched.current = false;
    setExamCode('');
    setTermId(nextTermId);
    const next = terms.find((item) => item.id === nextTermId);
    setWaveId(next?.waves.find((item) => waveState(item) === 'open')?.id ?? next?.waves[0]?.id ?? '');
    daysTouched.current = false;
  }

  function pickWave(nextWaveId: string) {
    daysTouched.current = false;
    setWaveId(nextWaveId);
  }

  function addDay() {
    if (!dayDraft || days.includes(dayDraft)) return;
    daysTouched.current = true;
    setDays((current) => [...current, dayDraft].sort());
  }

  async function submit() {
    if (!ready || !term || !wave || submitting) return;
    const source = formSourceId.trim();
    if (source && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(source) && !/^[A-Z0-9][A-Z0-9-]{0,19}-F(?:0[1-9]|[1-9][0-9])$/.test(source)) {
      setError('Mã nguồn đề không hợp lệ. Dùng mã như PEN401-F04 hoặc UUID cũ.');
      return;
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9-]*$/.test(codePrefix.trim())) {
      setError('Tiền tố mã ca chỉ gồm chữ, số và gạch nối, bắt đầu bằng chữ hoặc số.');
      return;
    }
    setSubmitting(true); setError('');
    try {
      const result = await calendarRequest<{ sessions: unknown[]; warnings?: string[] }>('/api/v1/exam-sessions/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          termId: term.id,
          waveId: wave.id,
          subjectId,
          roomId,
          subject: subject.trim(),
          ...(examCodeTouched.current && examCode.trim() ? { examCode: examCode.trim() } : {}),
          codePrefix: codePrefix.trim(),
          namePrefix: namePrefix.trim(),
          lateUploadGraceSeconds: graceSeconds,
          ...(source ? { formSourceId: source } : {}),
          slots: usable.map(({ slotId, startsAt, endsAt }) => ({ slotId, startsAt, endsAt })),
        }),
      });
      onCreated(result.sessions.length, Boolean(result.warnings?.includes('OUTSIDE_WAVE_WINDOW')));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tạo được loạt ca thi.');
    } finally { setSubmitting(false); }
  }

  if (!terms.length) {
    return (
      <section className="panel batch-panel">
        <div className="wave-board-empty">
          <LuLayers aria-hidden="true" />
          <div><strong>Chưa có kỳ học để tạo hàng loạt</strong><span>Tạo kỳ và đợt thi trước, sau đó quay lại để xếp ca theo khung đợt.</span></div>
        </div>
      </section>
    );
  }

  return (
    <section className="panel batch-panel" aria-label="Tạo ca thi hàng loạt">
      <header className="session-step-head">
        <span className="session-step-icon"><LuLayers aria-hidden="true" /></span>
        <div className="session-step-title"><h2>Tạo hàng loạt theo đợt</h2><p>Chọn các ngày và khung ca đã cấu hình trong đợt; hệ thống tự đánh mã và đặt tên.</p></div>
        <span className="session-step-chip">{usable.length} CA SẼ TẠO</span>
      </header>

      <div className="session-list-preview batch-preview">
        <div className="session-list-preview-head"><LuEye aria-hidden="true" /><span>Xem trước các ca sẽ tạo</span><span className="session-preview-live"><i aria-hidden="true" />Trực tiếp</span></div>
        {wave ? (
          <div className={`batch-summary${outsideCount ? ' has-outside' : ''}`} role="status" aria-live="polite">
            <LuCalendarPlus aria-hidden="true" />
            <span>
              Sẽ tạo <strong>{usable.length}</strong> ca trong <strong>{days.length}</strong> ngày · khung đợt {wave.code}: {windowLabel(wave.startsAt, wave.endsAt)}
              {capped ? ' · đã chạm trần 60 ca mỗi lần tạo' : ''}
              {outsideCount ? ` · ${outsideCount} ca ngoài khung đợt` : ''}
            </span>
          </div>
        ) : null}
        {shortDays.length ? <div className="batch-slot-shortage" role="alert">
          <LuTriangleAlert aria-hidden="true" />
          <span>Số ca mỗi ngày đang chọn là {perDay}, nhưng các ngày dưới đây có ít slot cấu hình hơn. Hãy giảm số ca mỗi ngày hoặc tạo thêm slot trước khi tiếp tục.</span>
          <ul>{shortDays.map(({ day, available }) => <li key={day}>{dayLabel(`${day}T12:00:00`)}: có {available}/{perDay} slot</li>)}</ul>
        </div> : null}
        {usable.length ? (
          <div className="batch-preview-wrap">
            <table className="batch-preview-table">
              <thead><tr><th>#</th><th>Mã ca</th><th>Mã đề</th><th>Tên ca</th><th>Bắt đầu</th><th>Kết thúc</th><th>Khung đợt</th></tr></thead>
              <tbody>
                {usable.map((slot, index) => (
                  <tr key={`${slot.startsAt}-${index}`}>
                    <td>{pad2(index + 1)}</td>
                    <td><span className="session-preview-code">{codePrefix.trim() || 'TIEN-TO'}-{pad3(codeStart + index)}</span></td>
                    <td><span className="session-preview-code">{previewExamCodes[index] || '—'}</span></td>
                    <td>{namePrefix.trim() || 'Đợt thi'} · Ca {pad2(index + 1)}</td>
                    <td>{dayLabel(slot.startsAt)} {timeLabel(slot.startsAt)}</td>
                    <td>{timeLabel(slot.endsAt)}</td>
                    <td><span className={`batch-window-pill${slot.outside ? ' outside' : ''}`}>{slot.outside ? 'Ngoài khung' : 'Trong khung'}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="batch-preview-cards">
              {usable.map((slot, index) => (
                <div className="batch-preview-card" key={`${slot.startsAt}-${index}`}>
                  <span className="session-card-top"><strong>{codePrefix.trim() || 'TIEN-TO'}-{pad3(codeStart + index)}</strong><span className={`batch-window-pill${slot.outside ? ' outside' : ''}`}>{slot.outside ? 'Ngoài khung' : 'Trong khung'}</span></span>
                  <span className="session-card-name">{namePrefix.trim() || 'Đợt thi'} · Ca {pad2(index + 1)}</span>
                  <span className="batch-preview-card-meta">
                    <span><small>Bắt đầu</small><strong>{dayLabel(slot.startsAt)} {timeLabel(slot.startsAt)}</strong></span>
                    <span><small>Kết thúc</small><strong>{timeLabel(slot.endsAt)}</strong></span>
                    <span><small>Mã đề</small><strong>{previewExamCodes[index] || '—'}</strong></span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="batch-preview-empty"><LuTriangleAlert aria-hidden="true" /><span>Thêm ít nhất một ngày tổ chức và chọn đợt thi để xem trước các ca sẽ tạo.</span></div>
        )}
      </div>

      {term ? (
        <p className="session-term-meta batch-term-meta">
          Kỳ {term.code}<span className={`wave-state-pill ${termState(term)}`}>{WAVE_STATE_LABELS[termState(term)]}</span>
          {wave ? <span className="session-term-meta-wave">Đợt {wave.code}<span className={`wave-state-pill ${waveState(wave)}`}>{WAVE_STATE_LABELS[waveState(wave)]}</span></span> : null}
          <span className="session-term-window">{windowLabel(term.startsAt, term.endsAt)}</span>
        </p>
      ) : null}

      <div className="batch-grid">
        <label>Kỳ học<DropdownSelect portal ariaLabel="Chọn kỳ học" value={termId} onChange={pickTerm} options={terms.map((item) => ({ value: item.id, label: item.name, secondaryLabel: windowLabel(item.startsAt, item.endsAt), leading: <span className="term-code-chip">{item.code}</span> }))} placeholder="Chọn kỳ học" /></label>
        <label>Đợt thi<DropdownSelect portal ariaLabel="Chọn đợt thi" value={waveId} onChange={pickWave} options={(term?.waves ?? []).map((item) => ({ value: item.id, label: item.name, secondaryLabel: `${windowLabel(item.startsAt, item.endsAt)} · ${WAVE_STATE_LABELS[waveState(item)]}`, leading: <span className={`wave-code-chip kind-${item.kind.toLowerCase()}`}>{item.code}</span> }))} placeholder="Chọn đợt thi" /></label>
        <label>Môn thi<select value={subjectId} onChange={(event) => { const next = roster.waveSubjects.find((item) => item.id === event.target.value); setSubjectId(next?.id ?? ''); setSubject(next?.name ?? ''); }}><option value="">Chọn môn trong đợt</option>{roster.waveSubjects.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select></label>
        <label>Phòng thi<select value={roomId} onChange={(event) => setRoomId(event.target.value)}><option value="">Chọn phòng trong đợt</option>{roster.waveRooms.map((item) => <option key={item.id} value={item.id}>{item.code} · {item.name}</option>)}</select></label>
        <label>Mã đề ca đầu<input value={examCode || suggestedExamCode} onChange={(event) => { examCodeTouched.current = true; setExamCode(event.target.value); }} placeholder="FA26_FE_20262512" autoComplete="off" /><small>Mã gợi ý theo ngày thi (YYYYDDMM); bạn có thể sửa. Các ca sau tự sinh theo ngày và tăng hậu tố khi trùng.</small></label>
        <label>Tiền tố mã ca<input value={codePrefix} onChange={(event) => { codeTouched.current = true; setCodePrefix(event.target.value); }} placeholder="FA26-FE" autoComplete="off" /><small>Mã ca sẽ là {codePrefix.trim() || 'TIEN-TO'}-{pad3(codeStart)}, -{pad3(codeStart + 1)}…</small></label>
        <label>Tiền tố tên ca<input value={namePrefix} onChange={(event) => { nameTouched.current = true; setNamePrefix(event.target.value); }} placeholder="Kỳ Fall 2026 · Đợt FE" autoComplete="off" /><small>Tên ca sẽ là «tiền tố · Ca 01»…</small></label>
      </div>

      <div className="batch-grid batch-grid-schedule">
        <label>Số ca mỗi ngày<input type="number" min={1} max={12} value={perDay} onChange={(event) => setPerDay(Math.min(12, Math.max(1, Number(event.target.value) || 1)))} /><small>Chọn tối đa số ca đầu tiên trong từng ngày đã chọn.</small></label>
        <label>Gia hạn tải audio (giây)<input type="number" min={0} max={3600} step={30} value={graceSeconds} onChange={(event) => setGraceSeconds(Math.max(0, Number(event.target.value) || 0))} /></label>
        <label>Mã nguồn đề (tùy chọn)<FormSourceAutocomplete name="formSourceId" value={formSourceId} onChange={setFormSourceId} placeholder="Mã đề, môn hoặc tên đề public…" /><small>Ghi nhận cho từng ca; nạp đề trong chi tiết ca.</small></label>
      </div>

      <div className="batch-days">
        <span className="batch-days-label">Ngày tổ chức</span>
        <div className="batch-day-chips">
          {days.map((day) => (
            <span className="batch-day-chip" key={day}>
              {new Date(`${day}T00:00:00`).toLocaleDateString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit' })}
              <button type="button" aria-label={`Bỏ ngày ${day}`} onClick={() => { daysTouched.current = true; setDays((current) => current.filter((item) => item !== day)); }}><LuX aria-hidden="true" /></button>
            </span>
          ))}
          {!days.length ? <span className="batch-day-none">Chưa chọn ngày nào</span> : null}
        </div>
        <div className="batch-day-add">
          <input type="date" value={dayDraft} onChange={(event) => setDayDraft(event.target.value)} aria-label="Ngày cần thêm" />
          <button className="button secondary compact" type="button" disabled={!dayDraft || days.includes(dayDraft)} onClick={addDay}><LuPlus aria-hidden="true" />Thêm ngày</button>
        </div>
      </div>

      {error ? <div className="flash error" role="alert">{error}</div> : null}

      <footer className="batch-footer">
        <p className="session-step-hint"><LuCircleCheck aria-hidden="true" /><span><strong>Tất cả ca tạo ra ở trạng thái Nháp.</strong> Mã ca trùng sẽ bị chặn toàn bộ loạt — không tạo dở dang.</span></p>
        <button className="button primary" type="button" disabled={!ready || submitting} onClick={() => void submit()}>
          {submitting ? 'Đang tạo loạt ca…' : <><LuLayers aria-hidden="true" />Tạo {usable.length || ''} ca thi</>}
        </button>
      </footer>
    </section>
  );
}
