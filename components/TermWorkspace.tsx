'use client';

import { useState } from 'react';
import { LuArchive, LuArrowRight, LuCalendarDays, LuLayers, LuSearch } from 'react-icons/lu';
import { Button } from './ui/button';
import { Input } from './ui/input';
import DropdownSelect from './DropdownSelect';
import { type ExamTerm, termState, waveState, WAVE_STATE_LABELS, windowLabel } from './exam-calendar';
import { Table } from './ui/table';
import styles from './TermWorkspace.module.css';

export function TermDirectory({ terms, onOpen }: { terms: ExamTerm[]; onOpen: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [state, setState] = useState('');
  const results = terms.filter(term =>
    (state === 'archived' ? Boolean(term.archivedAt) : !term.archivedAt && (!state || termState(term) === state)) &&
    `${term.code} ${term.name} ${term.year}`.toLowerCase().includes(query.trim().toLowerCase())
  ).sort((a, b) => Number(termState(b) === 'open') - Number(termState(a) === 'open') || Date.parse(b.startsAt) - Date.parse(a.startsAt));

  return (
    <>
      <div className={styles.filters}>
        <label><LuSearch aria-hidden="true" /><Input type="search" aria-label="Tìm kỳ thi" placeholder="Tìm theo mã, tên kỳ hoặc năm" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <DropdownSelect ariaLabel="Trạng thái kỳ thi" placeholder="Tất cả trạng thái" value={state} onChange={setState}
          options={[{ value: '', label: 'Tất cả trạng thái' }, ...Object.entries(WAVE_STATE_LABELS).map(([value, label]) => ({ value, label })), { value: 'archived', label: 'Đã lưu trữ' }]} />
        <Button variant={state === 'archived' ? 'secondary' : 'outline'} aria-pressed={state === 'archived'} onClick={() => setState(state === 'archived' ? '' : 'archived')}>
          <LuArchive aria-hidden="true" />Kho lưu trữ ({terms.filter(term => term.archivedAt).length})
        </Button>
      </div>
      <div className={styles.cards}>
        {results.map(term => (
          <Button variant="outline" key={term.id} className={styles.card} data-season={term.season} onClick={() => onOpen(term.id)}>
            <span className={styles.cover}>
              <strong>{term.code}</strong>
              <span className={`wave-state-pill ${termState(term)}`}>{WAVE_STATE_LABELS[termState(term)]}</span>
            </span>
            <span className={styles.cardTitle}>{term.name}</span>
            <span className={styles.date}><LuCalendarDays />{windowLabel(term.startsAt, term.endsAt)}</span>
            <span className={styles.footer}><LuLayers />{term.waves.length} đợt thi <span>·</span> {term.sessionCount} phiên thi <LuArrowRight /></span>
          </Button>
        ))}
      </div>
      {!results.length && <p className="empty-state" role="status">Không tìm thấy kỳ thi phù hợp.</p>}
    </>
  );
}

export function WaveList({ term, onOpen }: { term: ExamTerm; onOpen: (id: string) => void }) {
  if (!term.waves.length) return <p className="empty-state">Kỳ này chưa có đợt thi.</p>;
  return <Table label="Đợt thi" items={term.waves} columns={[
    { label: 'Mã đợt', render: wave => wave.code },
    { label: 'Tên đợt', render: wave => wave.name },
    { label: 'Thời gian', render: wave => windowLabel(wave.startsAt, wave.endsAt) },
    { label: 'Môn', render: wave => wave.subjectCount ?? 0 },
    { label: 'Phòng', render: wave => wave.roomCount ?? 0 },
    { label: 'Khung giờ', render: wave => wave.slotCount ?? 0 },
    { label: 'Trạng thái', render: wave => <span className={`wave-state-pill ${waveState(wave)}`}>{WAVE_STATE_LABELS[waveState(wave)]}</span> },
    { label: 'Thao tác', render: wave => <Button size="sm" variant="secondary" aria-label={`Cấu hình ${wave.code}`} onClick={() => onOpen(wave.id)}>Cấu hình<LuArrowRight /></Button> },
  ]} />;
}
