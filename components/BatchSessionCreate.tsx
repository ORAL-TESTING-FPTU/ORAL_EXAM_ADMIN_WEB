'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LuCalendarPlus, LuCircleCheck, LuLayers, LuPlus, LuTriangleAlert, LuX } from 'react-icons/lu';
import DropdownSelect from './DropdownSelect';
import { ProtectionModeField } from '@/components/SessionProtection';
import type { ProtectionMode } from '@/utils/protection';
import { type ExamTerm, type ExamWave, calendarRequest, currentTerm, termState, waveState, WAVE_STATE_LABELS, windowLabel } from './exam-calendar';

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
  sessions: Array<{ waveId: string | null }>;
  onCreated: (count: number, outsideWindow: boolean) => void;
};

export default function BatchSessionCreate({ terms, sessions, onCreated }: BatchSessionCreateProps) {
  const initialTerm = currentTerm(terms) ?? terms[terms.length - 1] ?? null;
  const initialWave = initialTerm?.waves.find((wave) => waveState(wave) === 'open') ?? initialTerm?.waves[0] ?? null;
  const [termId, setTermId] = useState(initialTerm?.id ?? '');
  const [waveId, setWaveId] = useState(initialWave?.id ?? '');
  const [subject, setSubject] = useState('');
  const [examCode, setExamCode] = useState('');
  const [formSourceId, setFormSourceId] = useState('');
  const [codePrefix, setCodePrefix] = useState(initialTerm && initialWave ? `${initialTerm.code}-${initialWave.code}` : '');
  const [namePrefix, setNamePrefix] = useState(initialTerm && initialWave ? `${initialTerm.name} · Đợt ${initialWave.code}` : '');
  const [days, setDays] = useState<string[]>(initialWave ? [toDateInput(initialWave.startsAt)] : []);
  const [dayDraft, setDayDraft] = useState(initialWave ? toDateInput(initialWave.startsAt) : '');
  const [startTime, setStartTime] = useState('07:30');
  const [durationMin, setDurationMin] = useState(120);
  const [gapMin, setGapMin] = useState(30);
  const [perDay, setPerDay] = useState(4);
  const [graceSeconds, setGraceSeconds] = useState(0);
  const [protectionMode, setProtectionMode] = useState<ProtectionMode>('OFF');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const codeTouched = useRef(false);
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

  const slots = useMemo(() => {
    if (!wave) return [];
    const waveStart = new Date(wave.startsAt).getTime();
    const waveEnd = new Date(wave.endsAt).getTime();
    const list: Array<{ startsAt: string; endsAt: string; outside: boolean }> = [];
    for (const day of days) {
      for (let index = 0; index < perDay; index += 1) {
        const start = new Date(`${day}T${startTime || '07:30'}:00`);
        if (Number.isNaN(start.getTime())) continue;
        start.setMinutes(start.getMinutes() + index * (durationMin + gapMin));
        const end = new Date(start.getTime() + durationMin * 60000);
        list.push({ startsAt: start.toISOString(), endsAt: end.toISOString(), outside: start.getTime() < waveStart || end.getTime() > waveEnd });
      }
    }
    return list;
  }, [days, startTime, durationMin, gapMin, perDay, wave]);

  const capped = slots.length > 60;
  const usable = slots.slice(0, 60);
  const outsideCount = usable.filter((slot) => slot.outside).length;
  const ready = Boolean(term && wave && subject.trim() && examCode.trim() && codePrefix.trim().length >= 2 && namePrefix.trim().length >= 2 && usable.length && durationMin >= 15);

  function pickTerm(nextTermId: string) {
    setTermId(nextTermId);
    const next = terms.find((item) => item.id === nextTermId);
    setWaveId(next?.waves.find((item) => waveState(item) === 'open')?.id ?? next?.waves[0]?.id ?? '');
    daysTouched.current = false;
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
          subject: subject.trim(),
          examCode: examCode.trim(),
          codePrefix: codePrefix.trim(),
          namePrefix: namePrefix.trim(),
          lateUploadGraceSeconds: graceSeconds,
          protectionMode,
          ...(source ? { formSourceId: source } : {}),
          slots: usable.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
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
      <div className="panel-title">
        <div>
          <h2>Tạo hàng loạt theo đợt</h2>
          <p className="muted">Sinh nhiều ca cùng môn trong một đợt: chọn ngày, giờ bắt đầu và nhịp ca — hệ thống tự đánh mã và đặt tên.</p>
        </div>
      </div>

      {term ? <div className="batch-term-state">Kỳ {term.code}<span className={`wave-state-pill ${termState(term)}`}>{WAVE_STATE_LABELS[termState(term)]}</span></div> : null}
      <div className="batch-grid">
        <label>Kỳ học<DropdownSelect portal ariaLabel="Chọn kỳ học" value={termId} onChange={pickTerm} options={terms.map((item) => ({ value: item.id, label: item.name, secondaryLabel: windowLabel(item.startsAt, item.endsAt), leading: <span className="term-code-chip">{item.code}</span> }))} placeholder="Chọn kỳ học" /></label>
        <label>Đợt thi<DropdownSelect portal ariaLabel="Chọn đợt thi" value={waveId} onChange={setWaveId} options={(term?.waves ?? []).map((item) => ({ value: item.id, label: item.name, secondaryLabel: `${windowLabel(item.startsAt, item.endsAt)} · ${WAVE_STATE_LABELS[waveState(item)]}`, leading: <span className={`wave-code-chip kind-${item.kind.toLowerCase()}`}>{item.code}</span> }))} placeholder="Chọn đợt thi" /></label>
        <label>Môn thi<input value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="VD: Tiếng Anh" autoComplete="off" /></label>
        <label>Mã đề<input value={examCode} onChange={(event) => setExamCode(event.target.value)} placeholder="VD: SPEAKING-A" autoComplete="off" /></label>
        <label>Tiền tố mã ca<input value={codePrefix} onChange={(event) => { codeTouched.current = true; setCodePrefix(event.target.value); }} placeholder="FA26-FE" autoComplete="off" /><small>Mã ca sẽ là {codePrefix.trim() || 'TIEN-TO'}-{pad3(codeStart)}, -{pad3(codeStart + 1)}…</small></label>
        <label>Tiền tố tên ca<input value={namePrefix} onChange={(event) => { nameTouched.current = true; setNamePrefix(event.target.value); }} placeholder="Kỳ Fall 2026 · Đợt FE" autoComplete="off" /><small>Tên ca sẽ là «tiền tố · Ca 01»…</small></label>
      </div>

      <div className="batch-grid batch-grid-schedule">
        <label>Giờ bắt đầu mỗi ngày<input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} /></label>
        <label>Thời lượng ca (phút)<input type="number" min={15} max={480} step={5} value={durationMin} onChange={(event) => setDurationMin(Math.max(0, Number(event.target.value) || 0))} /></label>
        <label>Nghỉ giữa ca (phút)<input type="number" min={0} max={240} step={5} value={gapMin} onChange={(event) => setGapMin(Math.max(0, Number(event.target.value) || 0))} /></label>
        <label>Số ca mỗi ngày<input type="number" min={1} max={12} value={perDay} onChange={(event) => setPerDay(Math.min(12, Math.max(1, Number(event.target.value) || 1)))} /></label>
        <label>Gia hạn tải audio (giây)<input type="number" min={0} max={3600} step={30} value={graceSeconds} onChange={(event) => setGraceSeconds(Math.max(0, Number(event.target.value) || 0))} /></label>
        <ProtectionModeField onChange={setProtectionMode} />
        <label>Mã nguồn đề (tùy chọn)<input value={formSourceId} onChange={(event) => setFormSourceId(event.target.value)} placeholder="VD: PEN401-F04" maxLength={36} autoComplete="off" /><small>Ghi nhận cho từng ca; nạp đề trong chi tiết ca.</small></label>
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

      {usable.length ? (
        <div className="batch-preview-wrap">
          <table className="batch-preview-table">
            <thead><tr><th>#</th><th>Mã ca</th><th>Tên ca</th><th>Bắt đầu</th><th>Kết thúc</th><th>Khung đợt</th></tr></thead>
            <tbody>
              {usable.map((slot, index) => (
                <tr key={`${slot.startsAt}-${index}`}>
                  <td>{pad2(index + 1)}</td>
                  <td><span className="session-preview-code">{codePrefix.trim() || 'TIEN-TO'}-{pad3(codeStart + index)}</span></td>
                  <td>{namePrefix.trim() || 'Đợt thi'} · Ca {pad2(index + 1)}</td>
                  <td>{dayLabel(slot.startsAt)} {timeLabel(slot.startsAt)}</td>
                  <td>{timeLabel(slot.endsAt)}</td>
                  <td><span className={`batch-window-pill${slot.outside ? ' outside' : ''}`}>{slot.outside ? 'Ngoài khung' : 'Trong khung'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="batch-preview-empty"><LuTriangleAlert aria-hidden="true" /><span>Thêm ít nhất một ngày tổ chức và chọn đợt thi để xem trước các ca sẽ tạo.</span></div>
      )}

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
