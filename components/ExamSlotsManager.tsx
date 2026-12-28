'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LuCalendarClock, LuPencil, LuPlus, LuTrash2, LuUsers, LuX } from 'react-icons/lu';
import DropdownSelect from './DropdownSelect';
import { type ExamSlot, type ExamWave, calendarRequest, windowLabel } from './exam-calendar';

type Proctor = { id: string; fullName: string; email: string | null };
type ProctorRoster = { proctors: Proctor[]; registered: Proctor[] };
type Editor = { id?: string; date: string; slotNo: string; start: string; end: string };

const vietnamZone = 'Asia/Ho_Chi_Minh';
const timeFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: vietnamZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dateFormat = new Intl.DateTimeFormat('vi-VN', { timeZone: vietnamZone, weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
const dateInputFormat = new Intl.DateTimeFormat('en-CA', { timeZone: vietnamZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const headers = { 'Content-Type': 'application/json' };

function nextSlotNo(slots: ExamSlot[], date: string) {
  const used = new Set(slots.filter((slot) => slot.examDate === date).map((slot) => slot.slotNo));
  for (let number = 1; number <= 99; number += 1) {
    if (!used.has(number)) return String(number);
  }
  return '';
}

function defaultEnd(start: string) {
  if (!start) return '';
  const [hours, minutes] = start.split(':');
  const endHour = Number(hours) + 2;
  return endHour < 24 ? `${String(endHour).padStart(2, '0')}:${minutes}` : '';
}

export default function ExamSlotsManager({ wave, onClose }: { wave: ExamWave; onClose: () => void }) {
  const [slots, setSlots] = useState<ExamSlot[] | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [proctorSlotId, setProctorSlotId] = useState('');
  const [proctorRoster, setProctorRoster] = useState<ProctorRoster | null>(null);
  const [proctorId, setProctorId] = useState('');
  const [error, setError] = useState('');
  const [proctorError, setProctorError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [reload, setReload] = useState(0);
  const [proctorReload, setProctorReload] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const slotsPath = `/api/v1/exam-waves/${wave.id}/slots`;
  const proctorPath = `/api/v1/exam-slots/${proctorSlotId}/proctors`;
  const minDate = dateInputFormat.format(new Date(wave.startsAt));
  const maxDate = dateInputFormat.format(new Date(wave.endsAt));

  useEffect(() => {
    const popup = dialog.current;
    popup?.showModal();
    heading.current?.focus();
    return () => { popup?.close(); };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void calendarRequest<{ slots: ExamSlot[] }>(slotsPath, { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setSlots(result.slots);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không tải được khung giờ ca.');
    });
    return () => controller.abort();
  }, [slotsPath, reload]);

  useEffect(() => {
    if (!proctorSlotId) return;
    const controller = new AbortController();
    void calendarRequest<ProctorRoster>(proctorPath, { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setProctorRoster(result);
    }).catch((cause) => {
      if (!controller.signal.aborted) setProctorError(cause instanceof Error ? cause.message : 'Không tải được danh sách giám thị.');
    });
    return () => controller.abort();
  }, [proctorSlotId, proctorPath, proctorReload]);

  async function mutate(action: () => Promise<void>, success: string, reportError = setError) {
    if (pending) return;
    setPending(true);
    reportError('');
    setNotice('');
    try {
      await action();
      setNotice(success);
    } catch (cause) {
      reportError(cause instanceof Error ? cause.message : 'Thao tác thất bại.');
    } finally {
      setPending(false);
    }
  }

  function openEditor(slot?: ExamSlot) {
    setError('');
    setNotice('');
    setConfirmation('');
    setProctorSlotId('');
    const lastDate = slots?.at(-1)?.examDate;
    const date = lastDate && lastDate >= minDate && lastDate <= maxDate ? lastDate : minDate;
    setEditor(slot
      ? { id: slot.id, date: slot.examDate, slotNo: String(slot.slotNo), start: timeFormat.format(new Date(slot.startsAt)), end: timeFormat.format(new Date(slot.endsAt)) }
      : { date, slotNo: nextSlotNo(slots ?? [], date), start: '09:00', end: '11:00' });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    if (!editor.date || !editor.start || !editor.end || editor.end <= editor.start) {
      setError('Giờ kết thúc phải sau giờ bắt đầu trong cùng ngày thi.');
      return;
    }
    const path = editor.id ? `/api/v1/exam-slots/${editor.id}` : slotsPath;
    void mutate(async () => {
      const { slot } = await calendarRequest<{ slot: ExamSlot }>(path, {
        method: editor.id ? 'PATCH' : 'POST', headers,
        body: JSON.stringify({
          examDate: editor.date, slotNo: Number(editor.slotNo),
          startsAt: `${editor.date}T${editor.start}:00+07:00`, endsAt: `${editor.date}T${editor.end}:00+07:00`,
        }),
      });
      setSlots((current) => [...(current ?? []).filter((item) => item.id !== slot.id), slot]
        .sort((a, b) => a.examDate.localeCompare(b.examDate) || a.slotNo - b.slotNo));
      setEditor(null);
      heading.current?.focus();
    }, editor.id ? 'Đã lưu khung giờ.' : 'Đã thêm khung giờ.');
  }

  function remove(slot: ExamSlot) {
    void mutate(async () => {
      await calendarRequest(`/api/v1/exam-slots/${slot.id}`, { method: 'DELETE' });
      setSlots((current) => current?.filter((item) => item.id !== slot.id) ?? null);
      setConfirmation('');
      heading.current?.focus();
    }, 'Đã xóa khung giờ.');
  }

  function openProctors(slot: ExamSlot) {
    setEditor(null);
    setConfirmation('');
    setError('');
    setNotice('');
    setProctorId('');
    setProctorRoster(null);
    setProctorError('');
    setProctorSlotId((current) => current === slot.id ? '' : slot.id);
  }

  function addProctor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const proctor = proctorRoster?.proctors.find((item) => item.id === proctorId);
    if (!proctor) return;
    void mutate(async () => {
      await calendarRequest(proctorPath, { method: 'POST', headers, body: JSON.stringify({ userId: proctor.id }) });
      setProctorRoster((current) => current ? { ...current, registered: [...current.registered, proctor] } : null);
      setProctorId('');
    }, 'Đã đăng ký giám thị.', setProctorError);
  }

  function removeProctor(userId: string) {
    void mutate(async () => {
      await calendarRequest(`${proctorPath}/${userId}`, { method: 'DELETE' });
      setProctorRoster((current) => current ? { ...current, registered: current.registered.filter((item) => item.id !== userId) } : null);
    }, 'Đã gỡ giám thị.', setProctorError);
  }

  const groups = new Map<string, ExamSlot[]>();
  for (const slot of slots ?? []) {
    const day = groups.get(slot.examDate);
    if (day) day.push(slot);
    else groups.set(slot.examDate, [slot]);
  }
  const availableProctors = proctorRoster?.proctors.filter((item) => !proctorRoster.registered.some((assigned) => assigned.id === item.id)) ?? [];

  return (
    <dialog ref={dialog} className="exam-wave-dialog exam-slots-dialog" id={`wave-slots-${wave.id}`} aria-labelledby="wave-slots-heading"
      onCancel={(event) => { event.preventDefault(); if (!pending) onClose(); }}>
      <div className="exam-wave-dialog-shell">
        <header className="exam-wave-dialog-header">
          <div><h2 id="wave-slots-heading" ref={heading} tabIndex={-1}>Khung giờ ca · Đợt {wave.code}</h2><p>{windowLabel(wave.startsAt, wave.endsAt)} · Giờ Việt Nam</p></div>
          <button className="icon-button" type="button" aria-label="Đóng quản lý khung giờ" onClick={onClose} disabled={pending}><LuX aria-hidden="true" /></button>
        </header>

        <div className="exam-slots-body">
          {error && !editor && !confirmation ? <p className="flash error" role="alert">{error}</p> : null}
          {!slots ? (
            error ? <button className="button secondary compact" type="button" onClick={() => { setError(''); setReload((value) => value + 1); }}>Thử lại</button>
              : <p className="exam-slot-empty" role="status">Đang tải khung giờ…</p>
          ) : (
            <>
              <div className="exam-slot-toolbar">
                <h3>Đã cấu hình <span>{slots.length} ca</span></h3>
                <button ref={addButton} className="button primary compact" type="button" aria-expanded={Boolean(editor && !editor.id)}
                  disabled={pending} onClick={() => openEditor()}><LuPlus aria-hidden="true" />Thêm khung giờ</button>
              </div>

              {editor ? (
                <form key={editor.id ?? 'new'} className="exam-slot-form" onSubmit={save}>
                  <h3>{editor.id ? 'Sửa khung giờ' : 'Khung giờ mới'}</h3>
                  {error ? <p className="flash error" role="alert">{error}</p> : null}
                  <fieldset disabled={pending}>
                    <label>Ngày thi<input autoFocus type="date" value={editor.date} min={minDate} max={maxDate} required onChange={(event) => {
                      const date = event.target.value;
                      setEditor({ ...editor, date, slotNo: editor.id ? editor.slotNo : nextSlotNo(slots, date) });
                    }} /></label>
                    <label>Số thứ tự ca<input type="number" value={editor.slotNo} min={1} max={99} required onChange={(event) => setEditor({ ...editor, slotNo: event.target.value })} /></label>
                    <label>Bắt đầu<input type="time" value={editor.start} required onChange={(event) => {
                      const start = event.target.value;
                      setEditor({ ...editor, start, end: editor.id ? editor.end : defaultEnd(start) });
                    }} /></label>
                    <label>Kết thúc<input type="time" value={editor.end} required onChange={(event) => setEditor({ ...editor, end: event.target.value })} /></label>
                  </fieldset>
                  <div className="exam-slot-actions">
                    <button className="button secondary compact" type="button" disabled={pending} onClick={() => { setEditor(null); setError(''); addButton.current?.focus(); }}>Hủy</button>
                    <button className="button primary compact" type="submit" disabled={pending}>{pending ? 'Đang lưu…' : 'Lưu khung giờ'}</button>
                  </div>
                </form>
              ) : null}

              {groups.size ? [...groups].map(([date, daySlots]) => (
                <section className="exam-slot-day" key={date} aria-labelledby={`slot-day-${date}`}>
                  <h4 id={`slot-day-${date}`}>{dateFormat.format(new Date(`${date}T12:00:00+07:00`))}</h4>
                  <ul>
                    {daySlots.map((slot) => (
                      <li key={slot.id}>
                        <div className="exam-slot-row">
                          <div className="exam-slot-time"><strong>Ca {slot.slotNo}</strong><span>{timeFormat.format(new Date(slot.startsAt))} – {timeFormat.format(new Date(slot.endsAt))}</span></div>
                          <div className="exam-slot-actions">
                            <button className="button secondary compact" type="button" aria-expanded={proctorSlotId === slot.id} disabled={pending} onClick={() => openProctors(slot)}><LuUsers aria-hidden="true" />Giám thị</button>
                            <button className="button secondary compact exam-slot-icon" type="button" title="Sửa khung giờ" aria-label={`Sửa ca ${slot.slotNo}`} disabled={pending} onClick={() => openEditor(slot)}><LuPencil aria-hidden="true" /></button>
                            <button className="button danger-quiet compact exam-slot-icon" type="button" title="Xóa khung giờ" aria-label={`Xóa ca ${slot.slotNo}`} disabled={pending} onClick={() => {
                              setEditor(null); setProctorSlotId(''); setError(''); setNotice(''); setConfirmation(slot.id);
                            }}><LuTrash2 aria-hidden="true" /></button>
                          </div>
                        </div>
                        {confirmation === slot.id ? (
                          <>
                            <div className="confirm-strip">
                              <span>Xóa khung giờ của <strong>Ca {slot.slotNo}</strong>?</span>
                              <div><button className="button secondary compact" type="button" disabled={pending} onClick={() => { setConfirmation(''); setError(''); }}>Hủy</button>
                                <button className="button danger-quiet compact" type="button" disabled={pending} onClick={() => remove(slot)}>Xóa khung giờ</button></div>
                            </div>
                            {error ? <p className="flash error" role="alert">{error}</p> : null}
                          </>
                        ) : null}
                        {proctorSlotId === slot.id ? (
                          <section className="slot-proctor-editor" aria-label={`Giám thị ca ${slot.slotNo}`}>
                            {proctorError ? <p className="flash error" role="alert">{proctorError}</p> : null}
                            {!proctorRoster ? (
                              proctorError ? <button className="button secondary compact" type="button" onClick={() => { setProctorError(''); setProctorReload((value) => value + 1); }}>Thử lại</button>
                                : <p role="status">Đang tải giám thị…</p>
                            ) : (
                              <>
                                {availableProctors.length ? (
                                  <form onSubmit={addProctor}>
                                    <DropdownSelect
                                      className="exam-slot-proctor-select"
                                      portal
                                      portalContainer={dialog.current}
                                      ariaLabel="Chọn giám thị"
                                      placeholder="Chọn giám thị"
                                      value={proctorId}
                                      onChange={setProctorId}
                                      disabled={pending}
                                      options={availableProctors.map((item) => ({ value: item.id, label: item.fullName, secondaryLabel: item.email ?? undefined }))}
                                    />
                                    <button className="button primary compact" type="submit" disabled={pending || !proctorId}>Đăng ký</button>
                                  </form>
                                ) : proctorRoster.registered.length ? <p>Tất cả giám thị đang hoạt động đã được đăng ký.</p> : null}
                                {proctorRoster.registered.length ? (
                                  <ul className="exam-slot-proctor-list">
                                    {proctorRoster.registered.map((item) => (
                                      <li key={item.id}><span>{item.fullName}</span><button className="button danger-quiet compact exam-slot-icon" type="button"
                                        aria-label={`Gỡ ${item.fullName}`} title="Gỡ giám thị" disabled={pending} onClick={() => removeProctor(item.id)}><LuX aria-hidden="true" /></button></li>
                                    ))}
                                  </ul>
                                ) : <p>{availableProctors.length ? 'Chưa đăng ký giám thị cho ca này.' : 'Không có giám thị đang hoạt động để đăng ký.'}</p>}
                              </>
                            )}
                          </section>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              )) : !editor ? (
                <div className="exam-slot-empty"><LuCalendarClock aria-hidden="true" /><div><strong>Chưa có khung giờ</strong><p>Thêm ngày và giờ thi để bắt đầu xếp ca trong đợt này.</p></div></div>
              ) : null}
            </>
          )}
        </div>

        <footer className="exam-wave-dialog-footer">
          <span role="status">{pending ? 'Đang cập nhật…' : notice}</span>
          <button className="button secondary compact" type="button" disabled={pending} onClick={onClose}>Đóng</button>
        </footer>
      </div>
    </dialog>
  );
}
