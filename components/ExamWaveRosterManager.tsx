'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LuArrowRight, LuBookOpen, LuDoorOpen, LuList, LuPlus, LuUsers, LuX } from 'react-icons/lu';
import DropdownSelect, { type DropdownOption } from './DropdownSelect';
import type { ExamCatalogKind } from './ExamResourceCatalog';
import { type ExamWave, calendarRequest } from './exam-calendar';

type Resource = { id: string; code: string; name: string; capacity?: number | null };
type Student = { id: string; username: string | null; email: string | null; fullName: string };
type Roster = {
  subjects: Resource[];
  rooms: Resource[];
  students: Student[];
  waveSubjects: Resource[];
  waveRooms: Resource[];
  waveStudents: Student[];
};
type RosterKind = ExamCatalogKind | 'students';

const tabs = [
  { key: 'subjects', label: 'Môn thi', icon: LuBookOpen },
  { key: 'rooms', label: 'Phòng thi', icon: LuDoorOpen },
  { key: 'students', label: 'Sinh viên', icon: LuUsers },
] as const;
const headers = { 'Content-Type': 'application/json' };

export default function ExamWaveRosterManager({ wave, onClose, onOpenCatalog, onChanged }: {
  wave: ExamWave;
  onClose: () => void;
  onOpenCatalog: (kind: ExamCatalogKind) => void;
  onChanged: () => Promise<void>;
}) {
  const [roster, setRoster] = useState<Roster | null>(null);
  const [active, setActive] = useState<RosterKind>('subjects');
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [reload, setReload] = useState(0);
  const route = `/api/v1/exam-waves/${wave.id}`;
  const heading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    heading.current?.focus();
    return () => { modal?.close(); };
  }, []);

  useEffect(() => {
    let live = true;
    void calendarRequest<Roster>(`${route}/roster`).then((result) => {
      if (live) setRoster(result);
    }).catch((cause) => {
      if (live) setError(cause instanceof Error ? cause.message : 'Không tải được danh sách đợt.');
    });
    return () => { live = false; };
  }, [route, reload]);

  async function mutate(action: () => Promise<unknown>) {
    if (pending) return false;
    setPending(true);
    setError('');
    setNotice('');
    try {
      await action();
      setRoster(await calendarRequest<Roster>(`${route}/roster`));
      await onChanged();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Thao tác thất bại.');
      return false;
    } finally {
      setPending(false);
    }
  }

  async function link(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId) return;
    const field = active === 'subjects' ? 'subjectId' : active === 'rooms' ? 'roomId' : 'studentId';
    const ok = await mutate(() => calendarRequest(`${route}/${active}`, {
      method: 'POST', headers, body: JSON.stringify({ [field]: selectedId }),
    }));
    if (ok) {
      setSelectedId('');
      setNotice('Đã thêm vào đợt.');
    }
  }

  const label = tabs.find((item) => item.key === active)!.label.toLowerCase();
  const mappedItems = (items: Resource[]): DropdownOption[] => items.map((item) => ({
    value: item.id,
    label: item.name,
    secondaryLabel: item.capacity == null ? item.code : `${item.code} · ${item.capacity} chỗ`,
  }));
  const mappedStudents = (items: Student[]): DropdownOption[] => items.map((student) => ({
    value: student.id,
    label: student.fullName,
    secondaryLabel: student.username ?? student.email ?? undefined,
  }));
  const linked = !roster ? [] : active === 'subjects' ? mappedItems(roster.waveSubjects) : active === 'rooms' ? mappedItems(roster.waveRooms) : mappedStudents(roster.waveStudents);
  const ids = new Set(linked.map((item) => item.value));
  const candidates = !roster ? [] : active === 'students' ? mappedStudents(roster.students) : mappedItems(roster[active]);
  const options = candidates.filter((item) => !ids.has(item.value));
  const counts = { subjects: roster?.waveSubjects.length, rooms: roster?.waveRooms.length, students: roster?.waveStudents.length };

  return (
    <dialog className="exam-wave-dialog" ref={dialog} id={`wave-roster-${wave.id}`} aria-labelledby={`wave-roster-heading-${wave.id}`}
      onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }}>
      <div className="exam-wave-dialog-shell">
        <header className="exam-wave-dialog-header">
          <div><h2 ref={heading} tabIndex={-1} id={`wave-roster-heading-${wave.id}`}>Danh sách đợt {wave.code}</h2><p>{wave.name}</p></div>
          <button className="icon-button" type="button" aria-label="Đóng danh sách đợt" onClick={onClose} disabled={pending}><LuX aria-hidden="true" /></button>
        </header>
        {!roster ? (
          <div className="exam-roster-load">
            {error ? <><p className="flash error" role="alert">{error}</p><button className="button secondary compact" type="button" onClick={() => { setError(''); setReload(reload + 1); }}>Thử lại</button></>
              : <p role="status">Đang tải danh sách…</p>}
          </div>
        ) : (
          <>
            <div className="exam-roster-tabs" role="group" aria-label="Danh sách theo loại">
              {tabs.map(({ key, label: title, icon: Icon }) => (
                <button key={key} type="button" aria-pressed={key === active} disabled={pending} onClick={() => {
                  if (active === key) return;
                  setActive(key);
                  setSelectedId('');
                  setError('');
                  setNotice('');
                }}>
                  <Icon aria-hidden="true" />{title}<span className="exam-roster-count">{counts[key]}</span>
                </button>
              ))}
            </div>
            <div className="exam-roster-body">
              {error ? <p className="flash error" role="alert">{error}</p> : null}
              <div className="exam-roster-workspace">
                <section className="exam-roster-picker" aria-label={`Thêm ${label}`}>
                  <h3>Thêm {label}</h3>
                  {options.length ? (
                    <form onSubmit={(event) => void link(event)}>
                      <fieldset className="exam-roster-add" disabled={pending}>
                        <DropdownSelect portal portalContainer={dialog.current} searchable value={selectedId} onChange={setSelectedId} options={options}
                          ariaLabel={`Chọn ${label}`} placeholder={`Chọn ${label}`} emptyMessage="Không tìm thấy kết quả phù hợp." />
                        <button className="button primary compact" disabled={!selectedId}><LuPlus aria-hidden="true" />Thêm</button>
                      </fieldset>
                    </form>
                  ) : (
                    <p>{candidates.length ? `Tất cả ${label} hiện có đã được thêm.` : active === 'students' ? 'Chưa có sinh viên đang hoạt động để thêm.' : `Danh mục chưa có ${label}.`}</p>
                  )}
                  {active !== 'students' ? (
                    <button className="exam-roster-catalog-link" type="button" disabled={pending} onClick={() => onOpenCatalog(active)}>
                      {options.length ? `Quản lý ${label}` : `Mở danh mục ${label}`}<LuArrowRight aria-hidden="true" />
                    </button>
                  ) : null}
                </section>
                <section className="exam-roster-linked" aria-label={`${label} đã thêm`}>
                  <h3>Đã thêm vào đợt</h3>
                  {linked.length ? (
                    <ul className="exam-roster-list">
                      {linked.map((item) => (
                        <li key={item.value}>
                          <div><strong>{item.label}</strong>{item.secondaryLabel ? <span>{item.secondaryLabel}</span> : null}</div>
                          <button className="button danger-quiet compact" type="button" disabled={pending} aria-label={`Gỡ ${item.label} khỏi đợt`}
                            onClick={async () => {
                              const ok = await mutate(() => calendarRequest(`${route}/${active}/${item.value}`, { method: 'DELETE' }));
                              if (ok) {
                                setNotice('Đã gỡ khỏi đợt.');
                                heading.current?.focus();
                              }
                            }}>Gỡ</button>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="exam-roster-empty"><LuList aria-hidden="true" />Chưa có {label} trong đợt này.</p>}
                </section>
              </div>
            </div>
          </>
        )}
        <footer className="exam-wave-dialog-footer">
          <span role="status">{pending ? 'Đang cập nhật…' : notice}</span>
          <button className="button secondary compact" type="button" disabled={pending} onClick={onClose}>Đóng</button>
        </footer>
      </div>
    </dialog>
  );
}
