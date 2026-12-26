'use client';

import { useEffect, useRef, useState } from 'react';
import { LuCalendarRange, LuPlus } from 'react-icons/lu';
import { type ExamTerm, currentTerm, nextTerm, termState, waveState, WAVE_STATE_LABELS, WAVE_KIND_LABELS, windowLabel } from './exam-calendar';

type BoardSession = { termId?: string | null; waveId?: string | null };

type ExamWaveBoardProps = {
  terms: ExamTerm[];
  sessions: BoardSession[];
  onCreate: (termId: string, waveId: string) => void;
  onManage: () => void;
};

export default function ExamWaveBoard({ terms, sessions, onCreate, onManage }: ExamWaveBoardProps) {
  const [pickedTermId, setPickedTermId] = useState('');
  const railRef = useRef<HTMLDivElement>(null);
  const active = currentTerm(terms);
  const term = terms.find((item) => item.id === pickedTermId) ?? active ?? nextTerm(terms) ?? terms[terms.length - 1] ?? null;

  useEffect(() => {
    const rail = railRef.current;
    if (!rail || rail.scrollWidth <= rail.clientWidth) return;
    const chip = rail.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!chip) return;
    const left = chip.getBoundingClientRect().left - rail.getBoundingClientRect().left + rail.scrollLeft;
    rail.scrollTo({ left: Math.max(0, left - (rail.clientWidth - chip.offsetWidth) / 2) });
  }, [term?.id]);

  if (!term) {
    return (
      <section className="panel wave-board" aria-label="Kỳ thi và đợt thi">
        <div className="wave-board-empty">
          <LuCalendarRange aria-hidden="true" />
          <div><strong>Chưa có kỳ học nào</strong><span>Tạo kỳ SP / SU / FA để tổ chức ca thi theo đợt PE, FE, RE.</span></div>
          <button className="button primary compact" type="button" onClick={onManage}><LuPlus aria-hidden="true" />Tạo kỳ đầu tiên</button>
        </div>
      </section>
    );
  }

  return (
    <section className="panel wave-board" aria-label="Kỳ thi và đợt thi">
      <div className="wave-board-head">
        <div>
          <h2>{active?.id === term.id ? 'Kỳ hiện tại' : 'Kỳ đang xem'} <span className="term-code-chip">{term.code}</span></h2>
          <p className="muted">{term.name} · {windowLabel(term.startsAt, term.endsAt)} · {term.sessionCount.toLocaleString('vi-VN')} ca thi</p>
        </div>
        <button className="button secondary compact" type="button" onClick={onManage}><LuCalendarRange aria-hidden="true" />Quản lý kỳ & đợt</button>
      </div>
      <div className="wave-board-terms" aria-label="Chọn kỳ học" ref={railRef}>
        {terms.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={item.id === term.id}
            className={`wave-term-chip${item.id === term.id ? ' active' : ''}${active?.id === item.id ? ' is-current' : ''}`}
            onClick={() => setPickedTermId(item.id)}
          >
            <strong>{item.code}</strong>
            <small>{WAVE_STATE_LABELS[termState(item)]} · {item.waves.length} đợt · {item.sessionCount} ca</small>
          </button>
        ))}
      </div>
      <div className="wave-board-rows">
        {term.waves.map((wave) => {
          const state = waveState(wave);
          const count = sessions.filter((session) => session.waveId === wave.id).length;
          return (
            <div className="wave-row" key={wave.id}>
              <span className={`wave-code-chip kind-${wave.kind.toLowerCase()}`}>{wave.code}</span>
              <span className="wave-row-copy">
                <strong>{wave.name}</strong>
                <small><span className="wave-row-kind">{WAVE_KIND_LABELS[wave.kind] ?? wave.kind}</span><span className="wave-row-window">{windowLabel(wave.startsAt, wave.endsAt)}</span></small>
              </span>
              <span className={`wave-state-pill ${state}`}>{WAVE_STATE_LABELS[state]}</span>
              <span className="wave-row-count"><strong>{count.toLocaleString('vi-VN')}</strong> ca</span>
              <button className="button secondary compact" type="button" onClick={() => onCreate(term.id, wave.id)}><LuPlus aria-hidden="true" />Tạo ca</button>
            </div>
          );
        })}
        {!term.waves.length ? (
          <div className="wave-board-empty compact-empty">
            <div><strong>Kỳ này chưa có đợt thi</strong><span>Thêm đợt PE, FE, RE hoặc đợt tùy chỉnh để bắt đầu xếp ca.</span></div>
            <button className="button secondary compact" type="button" onClick={onManage}>Thêm đợt</button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
