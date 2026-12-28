'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import { LuArrowLeft, LuArrowRight, LuBookOpen, LuCheck, LuChevronDown, LuDownload, LuDoorOpen, LuList, LuPlus, LuSearch, LuUpload, LuUsers, LuX } from 'react-icons/lu';
import * as XLSX from '@e965/xlsx';
import writeExcelFile from 'write-excel-file/browser';
import DropdownSelect, { type DropdownOption } from './DropdownSelect';
import WaveSubjectExamBank from './WaveSubjectExamBank';
import type { ExamCatalogKind } from './ExamResourceCatalog';
import { type ExamWave, calendarRequest } from './exam-calendar';

type Resource = { id: string; code: string; name: string; capacity?: number | null; feMinutes?: number | null; peMinutes?: number | null };
type Student = { id: string; username: string | null; email: string | null; fullName: string; isActive?: boolean };
type SubjectStudentAssignment = { subjectId: string; studentId: string; addedAt: string; student: Student };
type Roster = {
  subjects: Resource[];
  rooms: Resource[];
  students: Student[];
  waveSubjects: Resource[];
  waveRooms: Resource[];
  waveSubjectStudents?: SubjectStudentAssignment[];
};
type RosterKind = ExamCatalogKind;

const tabs = [
  { key: 'subjects', label: 'Môn thi', icon: LuBookOpen },
  { key: 'rooms', label: 'Phòng thi', icon: LuDoorOpen },
] as const;
const headers = { 'Content-Type': 'application/json' };
const normalizeSearch = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLocaleLowerCase('vi');

export default function ExamWaveRosterManager({ wave, initialTab = 'subjects', onClose, onOpenCatalog, onChanged }: {
  initialTab?: RosterKind;
  wave: ExamWave;
  onClose: () => void;
  onOpenCatalog: (kind: ExamCatalogKind) => void;
  onChanged: () => Promise<void>;
}) {
  const [roster, setRoster] = useState<Roster | null>(null);
  const [active, setActive] = useState<RosterKind>(initialTab);
  const [selectedId, setSelectedId] = useState('');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [managingSubjectId, setManagingSubjectId] = useState('');
  const [examBankSubject, setExamBankSubject] = useState<Resource | null>(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentPickerOpen, setStudentPickerOpen] = useState(false);
  const [subjectSearch, setSubjectSearch] = useState('');
  const [subjectPickerOpen, setSubjectPickerOpen] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const [reload, setReload] = useState(0);
  const route = `/api/v1/exam-waves/${wave.id}`;
  const heading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const subjectPickerTrigger = useRef<HTMLButtonElement>(null);
  const subjectPickerMenu = useRef<HTMLDivElement>(null);
  const studentPickerTrigger = useRef<HTMLButtonElement>(null);
  const studentPickerMenu = useRef<HTMLDivElement>(null);
  const studentPickerRoot = useRef<HTMLDivElement>(null);
  const [subjectPickerStyle, setSubjectPickerStyle] = useState<CSSProperties>();
  const [studentPickerStyle, setStudentPickerStyle] = useState<CSSProperties>();
  const studentImportInput = useRef<HTMLInputElement>(null);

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

  useLayoutEffect(() => {
    if (!subjectPickerOpen) return;
    const positionMenu = () => {
      const trigger = subjectPickerTrigger.current;
      const modal = dialog.current;
      if (!trigger || !modal) return;
      const rect = trigger.getBoundingClientRect();
      const below = Math.max(0, window.innerHeight - rect.bottom - 12);
      const above = Math.max(0, rect.top - 12);
      const placeAbove = below < 150 && above > below;
      const maxHeight = Math.max(120, Math.min(340, placeAbove ? above : below));
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8));
      setSubjectPickerStyle({ position: 'fixed', top: placeAbove ? Math.max(8, rect.top - maxHeight - 6) : rect.bottom + 6, left, width: rect.width, maxHeight, zIndex: 1001 });
    };
    positionMenu();
    window.addEventListener('resize', positionMenu);
    dialog.current?.addEventListener('scroll', positionMenu, true);
    return () => {
      window.removeEventListener('resize', positionMenu);
      dialog.current?.removeEventListener('scroll', positionMenu, true);
    };
  }, [subjectPickerOpen]);

  useLayoutEffect(() => {
    if (!studentPickerOpen) return;
    const positionMenu = () => {
      const trigger = studentPickerTrigger.current;
      const modal = dialog.current;
      if (!trigger || !modal) return;
      const rect = trigger.getBoundingClientRect();
      const below = Math.max(0, window.innerHeight - rect.bottom - 8);
      const above = Math.max(0, rect.top - 8);
      const placeAbove = below < 170 && above > below;
      const maxHeight = Math.max(100, Math.min(320, placeAbove ? above : below));
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - rect.width - 8));
      setStudentPickerStyle({ position: 'fixed', top: placeAbove ? Math.max(8, rect.top - maxHeight - 6) : rect.bottom + 6, left, width: rect.width, maxHeight, zIndex: 1001 });
    };
    positionMenu();
    window.addEventListener('resize', positionMenu);
    dialog.current?.addEventListener('scroll', positionMenu, true);
    return () => {
      window.removeEventListener('resize', positionMenu);
      dialog.current?.removeEventListener('scroll', positionMenu, true);
    };
  }, [studentPickerOpen]);

  useEffect(() => {
    if (!subjectPickerOpen) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!subjectPickerTrigger.current?.contains(target) && !subjectPickerMenu.current?.contains(target)) setSubjectPickerOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSubjectPickerOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [subjectPickerOpen]);

  useEffect(() => {
    if (!studentPickerOpen) return;
    const closeOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!studentPickerRoot.current?.contains(target) && !studentPickerMenu.current?.contains(target)) setStudentPickerOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setStudentPickerOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [studentPickerOpen]);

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
    const field = active === 'subjects' ? 'subjectId' : 'roomId';
    const ok = await mutate(() => calendarRequest(`${route}/${active}`, {
      method: 'POST', headers, body: JSON.stringify({ [field]: selectedId }),
    }));
    if (ok) {
      setSelectedId('');
      setNotice('Đã thêm vào đợt.');
    }
  }

  async function linkSubjects(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSubjectIds.length || pending) return;
    setPending(true);
    setError('');
    setNotice('');
    const addedIds: string[] = [];
    try {
      for (const subjectId of selectedSubjectIds) {
        await calendarRequest(`${route}/subjects`, {
          method: 'POST', headers, body: JSON.stringify({ subjectId }),
        });
        addedIds.push(subjectId);
      }
      setSelectedSubjectIds([]);
      setNotice(`Đã thêm ${addedIds.length} môn vào đợt.`);
      setRoster(await calendarRequest<Roster>(`${route}/roster`));
      await onChanged();
    } catch (cause) {
      setRoster(await calendarRequest<Roster>(`${route}/roster`).catch(() => roster));
      setSelectedSubjectIds((current) => current.filter((id) => !addedIds.includes(id)));
      setError(addedIds.length
        ? `Đã thêm ${addedIds.length}/${selectedSubjectIds.length} môn. ${cause instanceof Error ? cause.message : 'Có lỗi khi thêm môn.'}`
        : cause instanceof Error ? cause.message : 'Không thể thêm môn đã chọn.');
    } finally {
      setPending(false);
    }
  }

  async function linkSubjectStudents(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!managingSubjectId || !selectedStudentIds.length || pending) return;
    setPending(true);
    setError('');
    setNotice('');
    try {
      const result = await calendarRequest<{ added: number; alreadyAssigned: number }>(`${route}/subjects/${managingSubjectId}/students`, {
        method: 'POST', headers, body: JSON.stringify({ studentIds: selectedStudentIds }),
      });
      setSelectedStudentIds([]);
      setStudentPickerOpen(false);
      setStudentSearch('');
      setRoster(await calendarRequest<Roster>(`${route}/roster`));
      await onChanged();
      setNotice(result.added ? `Đã gán ${result.added} sinh viên vào môn.` : 'Các sinh viên đã có trong danh sách môn này.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể gán sinh viên vào môn.');
    } finally {
      setPending(false);
    }
  }

  async function downloadStudentTemplate() {
    try {
      const guide = { fontFamily: 'Aptos', fontSize: 10, textColor: '#51665b', backgroundColor: '#f4f8f5', wrap: true, indent: 1 };
      const header = { ...guide, fontWeight: 'bold' as const, textColor: '#ffffff', backgroundColor: '#176b5d' };
      const result = await writeExcelFile([
        [{ value: 'DANH SÁCH SINH VIÊN THEO MÔN', ...header, columnSpan: 1, fontSize: 15, height: 34 }],
        [{ value: 'Nhập một mã sinh viên hoặc email mỗi dòng. Giữ nguyên tên cột.', ...guide, columnSpan: 1, height: 28 }],
        [{ value: 'Mã sinh viên (username/email)', ...header, height: 26 }],
        [{ value: 'se192494', ...guide }],
      ], { sheet: 'Sinh viên', showGridLines: false, stickyRowsCount: 3, columns: [{ width: 38 }] }, { worker: false });
      const url = URL.createObjectURL(await result.toBlob());
      const link = document.createElement('a');
      link.href = url;
      link.download = 'danh-sach-sinh-vien-theo-mon.xlsx';
      link.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setError(cause instanceof Error ? `Không tạo được mẫu Excel: ${cause.message}` : 'Không tạo được mẫu Excel. Vui lòng thử lại.');
    }
  }

  async function readSubjectStudentsFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !roster) return;
    setError('');
    setNotice('');
    if (file.size > 5 * 1024 * 1024) {
      setError('File Excel vượt quá 5 MB.');
      return;
    }
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false });
      const sheetName = workbook.SheetNames[0];
      if (!sheetName) throw new Error('File Excel không có sheet dữ liệu.');
      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], { header: 1, defval: '', raw: false }) as unknown[][];
      const normalizeHeader = (value: unknown) => normalizeSearch(String(value ?? '')).replace(/[^a-z0-9]/g, '');
      const aliases = new Set(['masinhvien', 'mssv', 'username', 'usernameemail', 'masinhvienusernameemail', 'studentid', 'email']);
      const headerIndex = rows.slice(0, 12).findIndex((row) => row.some((value) => aliases.has(normalizeHeader(value))));
      if (headerIndex < 0) throw new Error('Không tìm thấy cột “Mã sinh viên (username/email)”. Hãy tải mẫu Excel để xem định dạng.');
      const headers = rows[headerIndex].map(normalizeHeader);
      const columnIndex = headers.findIndex((value) => aliases.has(value));
      if (columnIndex < 0) throw new Error('Không đọc được cột mã sinh viên trong file.');
      const dataRows = rows.slice(headerIndex + 1).map((row) => String(row[columnIndex] ?? '').trim()).filter(Boolean);
      if (!dataRows.length) throw new Error('File chưa có mã sinh viên nào để nhập.');
      if (dataRows.length > 1000) throw new Error('Mỗi lần nhập tối đa 1.000 dòng.');

      const byIdentifier = new Map<string, Student>();
      for (const student of roster.students) {
        if (student.username) byIdentifier.set(normalizeSearch(student.username), student);
        if (student.email) byIdentifier.set(normalizeSearch(student.email), student);
      }
      const assignedIds = new Set((roster.waveSubjectStudents ?? []).filter((item) => item.subjectId === managingSubjectId).map((item) => item.studentId));
      const selected = new Set<string>();
      let unknown = 0;
      let alreadyAssigned = 0;
      let duplicates = 0;
      for (const identifier of dataRows) {
        const student = byIdentifier.get(normalizeSearch(identifier));
        if (!student) { unknown += 1; continue; }
        if (assignedIds.has(student.id)) { alreadyAssigned += 1; continue; }
        if (selected.has(student.id)) { duplicates += 1; continue; }
        selected.add(student.id);
      }
      setSelectedStudentIds((current) => Array.from(new Set([...current, ...selected])));
      setStudentPickerOpen(true);
      setNotice(`Excel: đã chọn ${selected.size} sinh viên${alreadyAssigned ? `, ${alreadyAssigned} đã có trong môn` : ''}${duplicates ? `, ${duplicates} dòng trùng` : ''}${unknown ? `, ${unknown} mã không khớp` : ''}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không đọc được file Excel. Hãy kiểm tra định dạng rồi thử lại.');
    }
  }

  const label = tabs.find((item) => item.key === active)!.label.toLowerCase();
  const mappedItems = (items: Resource[]): DropdownOption[] => items.map((item) => ({
    value: item.id,
    label: item.name,
    secondaryLabel: item.capacity == null ? item.code : `${item.code} · ${item.capacity} chỗ`,
  }));
  const subjectAssignments = roster?.waveSubjectStudents ?? [];
  const managedSubject = roster?.waveSubjects.find((item) => item.id === managingSubjectId);
  const assignedToManagedSubject = subjectAssignments.filter((item) => item.subjectId === managingSubjectId);
  const assignedStudentIds = new Set(assignedToManagedSubject.map((item) => item.studentId));
  const unassignedSubjectStudents = (roster?.students ?? []).filter((student) => student.isActive !== false && !assignedStudentIds.has(student.id));
  const subjectStudentOptions = unassignedSubjectStudents
    .filter((student) => normalizeSearch(`${student.fullName} ${student.username ?? ''} ${student.email ?? ''}`).includes(normalizeSearch(studentSearch.trim())));
  const subjectAssignmentCounts = new Map<string, number>();
  for (const assignment of subjectAssignments) subjectAssignmentCounts.set(assignment.subjectId, (subjectAssignmentCounts.get(assignment.subjectId) ?? 0) + 1);
  const linked = !roster ? [] : managingSubjectId
    ? assignedToManagedSubject.map((assignment) => ({ value: assignment.studentId, label: assignment.student.fullName, secondaryLabel: assignment.student.username ?? assignment.student.email ?? undefined }))
    : active === 'subjects' ? mappedItems(roster.waveSubjects) : mappedItems(roster.waveRooms);
  const ids = new Set(linked.map((item) => item.value));
  const candidates = !roster ? [] : mappedItems(roster[active]);
  const options = candidates.filter((item) => !ids.has(item.value));
  const visibleSubjectOptions = options.filter((item) => normalizeSearch(`${item.label} ${item.secondaryLabel ?? ''}`).includes(normalizeSearch(subjectSearch.trim())));
  const counts = { subjects: roster?.waveSubjects.length, rooms: roster?.waveRooms.length };

  return (
    <dialog className="exam-wave-dialog exam-roster-dialog" ref={dialog} id={`wave-roster-${wave.id}`} aria-labelledby={`wave-roster-heading-${wave.id}`}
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
                  setExamBankSubject(null);
                  setManagingSubjectId('');
                  setSelectedStudentIds([]);
                  setStudentSearch('');
                  setStudentPickerOpen(false);
                  setSelectedId('');
                  setSelectedSubjectIds([]);
                  setSubjectSearch('');
                  setSubjectPickerOpen(false);
                  setError('');
                  setNotice('');
                }}>
                  <Icon aria-hidden="true" />{title}<span className="exam-roster-count">{counts[key]}</span>
                </button>
              ))}
            </div>
            <div className="exam-roster-body">
              {error ? <p className="flash error" role="alert">{error}</p> : null}
              {examBankSubject && active === 'subjects' && !managedSubject ? <div className="exam-roster-workspace exam-bank-management-layout">
                <WaveSubjectExamBank key={examBankSubject.id} route={route} subject={examBankSubject} subjects={roster.waveSubjects}
                  onSubjectChange={setExamBankSubject} onBusy={setPending} />
              </div> : <div className="exam-roster-workspace">
                <section className="exam-roster-picker" aria-label={managedSubject ? `Gán sinh viên cho ${managedSubject.name}` : `Thêm ${label}`}>
                  {managedSubject ? <>
                    <button className="exam-roster-back" type="button" disabled={pending} onClick={() => { setManagingSubjectId(''); setSelectedStudentIds([]); setStudentSearch(''); setStudentPickerOpen(false); }}><LuArrowLeft aria-hidden="true" />Môn thi</button>
                    <h3>Gán sinh viên · {managedSubject.name}</h3>
                    <p className="exam-roster-subject-hint">Chọn nhiều sinh viên hoặc nhập nhanh từ file Excel.</p>
                    <form className="exam-roster-student-form" onSubmit={(event) => void linkSubjectStudents(event)}>
                      <div ref={studentPickerRoot} className={`exam-roster-student-picker${studentPickerOpen ? ' is-open' : ''}`}>
                        <button ref={studentPickerTrigger} className="exam-roster-multiselect-trigger" type="button" aria-expanded={studentPickerOpen} aria-haspopup="listbox" disabled={pending || !unassignedSubjectStudents.length}
                          onClick={() => setStudentPickerOpen((open) => !open)}>
                          <span>{selectedStudentIds.length ? `Đã chọn ${selectedStudentIds.length} sinh viên` : 'Chọn sinh viên'}</span><small>{unassignedSubjectStudents.length} chưa gán</small><LuChevronDown aria-hidden="true" />
                        </button>
                        {studentPickerOpen && dialog.current ? createPortal(<div ref={studentPickerMenu} className="exam-roster-student-menu" style={studentPickerStyle}>
                          <label className="exam-roster-bulk-search"><LuSearch aria-hidden="true" /><input type="search" value={studentSearch} placeholder="Tìm tên, mã sinh viên hoặc email" aria-label="Tìm sinh viên" disabled={pending} onChange={(event) => setStudentSearch(event.target.value)} /></label>
                          <div className="exam-roster-bulk-tools"><span>{subjectStudentOptions.length} kết quả</span><div>
                            {selectedStudentIds.length ? <button type="button" disabled={pending} onClick={() => setSelectedStudentIds([])}>Bỏ chọn</button> : null}
                            <button type="button" disabled={pending || !subjectStudentOptions.length} onClick={() => setSelectedStudentIds((current) => Array.from(new Set([...current, ...subjectStudentOptions.map((student) => student.id)])))}>Chọn tất cả</button>
                          </div></div>
                          <div className="exam-roster-bulk-list" role="group" aria-label="Chọn nhiều sinh viên">
                            {subjectStudentOptions.map((student) => <label className="exam-roster-bulk-option" key={student.id}>
                              <input type="checkbox" checked={selectedStudentIds.includes(student.id)} disabled={pending} onChange={(event) => setSelectedStudentIds((current) => event.target.checked ? [...current, student.id] : current.filter((id) => id !== student.id))} />
                              <span><strong>{student.fullName}</strong><small>{student.username ?? student.email ?? '—'}</small></span><LuCheck aria-hidden="true" />
                            </label>)}
                            {!subjectStudentOptions.length ? <p className="exam-roster-bulk-empty">Không tìm thấy sinh viên phù hợp.</p> : null}
                          </div>
                        </div>, dialog.current) : null}
                      </div>
                      <div className="exam-roster-student-tools">
                        <div>
                          <button className="exam-roster-import-button" type="button" disabled={pending} onClick={() => studentImportInput.current?.click()}><LuUpload aria-hidden="true" />Nhập Excel</button>
                          <button className="exam-roster-template-link" type="button" disabled={pending} onClick={() => void downloadStudentTemplate()}><LuDownload aria-hidden="true" />Tải mẫu</button>
                          <input ref={studentImportInput} className="account-import-hidden-input" type="file" accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" disabled={pending} onChange={(event) => void readSubjectStudentsFile(event)} />
                        </div>
                        <button className="button primary compact exam-roster-bulk-submit" type="submit" disabled={pending || !selectedStudentIds.length}><LuPlus aria-hidden="true" />Gán {selectedStudentIds.length || ''}</button>
                      </div>
                    </form>
                  </> : <>
                  <h3>Thêm {label}</h3>
                  {options.length ? (
                    active === 'subjects' ? (
                      <form className="exam-roster-bulk-form" onSubmit={(event) => void linkSubjects(event)}>
                        <div className={`exam-roster-multiselect${subjectPickerOpen ? ' is-open' : ''}`}>
                          <button ref={subjectPickerTrigger} className="exam-roster-multiselect-trigger" type="button" aria-expanded={subjectPickerOpen} aria-haspopup="listbox" disabled={pending}
                            onClick={() => setSubjectPickerOpen((open) => !open)}>
                            <span>{selectedSubjectIds.length ? `Đã chọn ${selectedSubjectIds.length} môn` : 'Chọn một hoặc nhiều môn thi'}</span><LuChevronDown aria-hidden="true" />
                          </button>
                          {subjectPickerOpen && dialog.current ? createPortal(<div ref={subjectPickerMenu} className="exam-roster-multiselect-menu" style={subjectPickerStyle}>
                            <label className="exam-roster-bulk-search"><LuSearch aria-hidden="true" /><input type="search" value={subjectSearch} placeholder="Tìm theo mã hoặc tên môn" aria-label="Tìm môn thi"
                              disabled={pending} onChange={(event) => setSubjectSearch(event.target.value)} /></label>
                            <div className="exam-roster-bulk-tools">
                              <span>{visibleSubjectOptions.length} môn phù hợp</span>
                              <button type="button" disabled={pending || !visibleSubjectOptions.length} onClick={() => {
                                const visibleIds = visibleSubjectOptions.map((item) => item.value);
                                setSelectedSubjectIds((current) => Array.from(new Set([...current, ...visibleIds])));
                              }}>Chọn tất cả</button>
                            </div>
                            <div className="exam-roster-bulk-list" aria-label="Chọn nhiều môn thi">
                              {visibleSubjectOptions.map((item) => (
                                <label className="exam-roster-bulk-option" key={item.value}>
                                  <input type="checkbox" checked={selectedSubjectIds.includes(item.value)} disabled={pending} onChange={(event) => setSelectedSubjectIds((current) => event.target.checked ? [...current, item.value] : current.filter((id) => id !== item.value))} />
                                  <span><strong>{item.label}</strong><small>{item.secondaryLabel}</small></span>
                                  <LuCheck aria-hidden="true" />
                                </label>
                              ))}
                              {!visibleSubjectOptions.length ? <p className="exam-roster-bulk-empty">Không tìm thấy môn phù hợp.</p> : null}
                            </div>
                          </div>, dialog.current) : null}
                        </div>
                        <div className="exam-roster-bulk-footer">
                          <button className="exam-roster-catalog-link" type="button" disabled={pending} onClick={() => onOpenCatalog('subjects')}>
                            Môn trong kỳ<LuArrowRight aria-hidden="true" />
                          </button>
                          <button className="button primary compact exam-roster-bulk-submit" disabled={pending || !selectedSubjectIds.length}><LuPlus aria-hidden="true" />{selectedSubjectIds.length ? `Thêm ${selectedSubjectIds.length} môn` : 'Thêm môn'}</button>
                        </div>
                      </form>
                    ) : (
                      <form onSubmit={(event) => void link(event)}>
                        <fieldset className="exam-roster-add" disabled={pending}>
                          <DropdownSelect portal portalContainer={dialog.current} searchable value={selectedId} onChange={setSelectedId} options={options}
                            ariaLabel={`Chọn ${label}`} placeholder={`Chọn ${label}`} emptyMessage="Không tìm thấy kết quả phù hợp." />
                          <button className="button primary compact" disabled={!selectedId}><LuPlus aria-hidden="true" />Thêm</button>
                        </fieldset>
                      </form>
                    )
                  ) : (
                    <p>{candidates.length ? `Tất cả ${label} hiện có đã được thêm.` : `${active === 'subjects' ? 'Kỳ này' : 'Danh mục'} chưa có ${label}.`}</p>
                  )}
                  {active !== 'subjects' || !options.length ? (
                    <button className="exam-roster-catalog-link" type="button" disabled={pending} onClick={() => onOpenCatalog(active)}>
                      {active === 'subjects' ? 'Mở môn trong kỳ' : options.length ? `Quản lý ${label}` : `Mở danh mục ${label}`}<LuArrowRight aria-hidden="true" />
                    </button>
                  ) : null}
                  </>}
                </section>
                <section className="exam-roster-linked" aria-label={`${label} đã thêm`}>
                  <h3>{managedSubject ? `Sinh viên môn ${managedSubject.name}` : 'Đã thêm vào đợt'}</h3>
                  {linked.length ? (
                    <ul className="exam-roster-list">
                      {linked.map((item) => (
                        <li key={item.value}>
                          <div><strong>{item.label}</strong>{item.secondaryLabel ? <span>{item.secondaryLabel}</span> : null}</div>
                          <div className="exam-roster-row-actions">
                          {active === 'subjects' && !managedSubject ? <button className="exam-roster-subject-manage exam-roster-bank-action" type="button" disabled={pending}
                            onClick={() => setExamBankSubject(roster.waveSubjects.find((subject) => subject.id === item.value) ?? null)}>
                            <LuBookOpen aria-hidden="true" /><span>Kho đề</span>
                          </button> : null}
                          {active === 'subjects' && !managedSubject ? <button className="exam-roster-subject-manage" type="button" disabled={pending}
                            aria-label={`Quản lý sinh viên môn ${item.label}`} onClick={() => { setManagingSubjectId(item.value); setSelectedStudentIds([]); setStudentSearch(''); setStudentPickerOpen(false); setError(''); setNotice(''); }}>
                            <LuUsers aria-hidden="true" /><span>Sinh viên</span><strong>{subjectAssignmentCounts.get(item.value) ?? 0}</strong>
                          </button> : null}
                          <button className="button danger-quiet compact" type="button" disabled={pending} aria-label={`Gỡ ${item.label} ${managedSubject ? 'khỏi môn' : 'khỏi đợt'}`}
                            onClick={async () => {
                              const path = managedSubject
                                ? `${route}/subjects/${managedSubject.id}/students/${item.value}`
                                : `${route}/${active}/${item.value}`;
                              const ok = await mutate(() => calendarRequest(path, { method: 'DELETE' }));
                              if (ok) {
                                setNotice(managedSubject ? 'Đã gỡ sinh viên khỏi môn.' : 'Đã gỡ khỏi đợt.');
                                heading.current?.focus({ preventScroll: true });
                              }
                            }}>Gỡ</button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="exam-roster-empty"><LuList aria-hidden="true" />{managedSubject ? 'Chưa gán sinh viên vào môn này.' : `Chưa có ${label} trong đợt này.`}</p>}
                </section>
              </div>}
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
