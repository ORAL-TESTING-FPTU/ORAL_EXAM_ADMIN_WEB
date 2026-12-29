'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { LuFileText, LuPlus, LuShuffle } from 'react-icons/lu';
import DropdownSelect from './DropdownSelect';
import FormSourceAutocomplete from './FormSourceAutocomplete';
import { calendarRequest } from './exam-calendar';
import { Button } from './ui/button';

type Component = 'MAIN' | 'FE' | 'PE';
type Subject = { id: string; code: string; name: string; feMinutes?: number | null; peMinutes?: number | null };
type ExamForm = {
  id: string; sourceId: string; title: string; component: Component; revisionNo: number;
  slotNo: number | null; slotRevisionNo?: number | null; examDate: string | null; reserved: boolean;
};

export default function WaveSubjectExamBank({ route, subject, subjects, onSubjectChange, onBusy }: {
  route: string; subject: Subject; subjects: Subject[]; onSubjectChange: (subject: Subject) => void; onBusy: (busy: boolean) => void;
}) {
  const components: Component[] = [];
  if (subject.feMinutes) components.push('FE');
  if (subject.peMinutes) components.push('PE');
  if (!components.length) components.push('MAIN');
  const [component, setComponent] = useState<Component>(components[0]);
  const [sourceId, setSourceId] = useState('');
  const [forms, setForms] = useState<ExamForm[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reload, setReload] = useState(0);
  const path = `${route}/subjects/${subject.id}/exam-bank`;

  useEffect(() => {
    const controller = new AbortController();
    void calendarRequest<{ forms: ExamForm[] }>(path, { signal: controller.signal }).then((result) => {
      if (!controller.signal.aborted) setForms(result.forms);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Không tải được kho đề.');
    });
    return () => controller.abort();
  }, [path, reload]);

  async function importForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sourceId.trim() || saving || planning || !forms) return;
    setError('');
    setNotice('');
    const issued = selected?.find(form => form.slotNo != null && !form.reserved &&
      form.sourceId.toLowerCase() === sourceId.trim().toLowerCase());
    if (issued) {
      setError(`Đề này đã cấp cho Ca ${issued.slotNo}. Hãy chọn mã đề khác.`);
      return;
    }
    setSaving(true);
    onBusy(true);
    try {
      await calendarRequest(path, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sourceId: sourceId.trim(), component }),
      });
      setSourceId('');
      setNotice('Đã lưu bản đề được duyệt vào kho.');
      setReload((n) => n + 1);
    } catch (cause) {
      setError(cause instanceof TypeError
        ? 'Không nhận được phản hồi khi nhập đề. Hãy tải lại kho để kiểm tra trước khi thử lại.'
        : cause instanceof Error ? cause.message : 'Không nhập được đề.');
    } finally {
      setSaving(false);
      onBusy(false);
    }
  }

  async function distribute() {
    if (planning || saving) return;
    setError('');
    setNotice('');
    setPlanning(true);
    onBusy(true);
    try {
      const result = await calendarRequest<{ slots: { formCount: number }[]; formCount: number }>(`${path}/plan`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ component }),
      });
      setNotice(`Đã chia ${result.formCount} đề cho ${result.slots.length} ca: ${result.slots.map((slot) => slot.formCount).join(' – ')} đề.`);
      setReload((n) => n + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không chia được đề theo ca.');
    } finally {
      setPlanning(false);
      onBusy(false);
    }
  }

  const selected = forms?.filter((form) => form.component === component);
  const visibleForms = selected?.filter((form) => `${form.sourceId} ${form.title}`.toLocaleLowerCase('vi').includes(sourceId.trim().toLocaleLowerCase('vi')));
  const busy = saving || planning;
  return <div className="wave-exam-bank">
    <aside className="wave-exam-bank-sidebar" aria-label="Ngữ cảnh môn thi">
      <span className="wave-exam-bank-side-label">Môn thi</span>
      <DropdownSelect disabled={busy} value={subject.id} ariaLabel="Chọn môn thi trong đợt" placeholder="Chọn môn thi" searchable
        searchPlaceholder="Tìm mã hoặc tên môn" className="exam-bank-subject-select"
        options={subjects.map((item) => ({ value: item.id, label: item.code, secondaryLabel: item.name, searchText: `${item.code} ${item.name}` }))}
        onChange={(id) => { const next = subjects.find((item) => item.id === id); if (next) onSubjectChange(next); }} />
      {components.length > 1 && <div className="wave-exam-bank-side-group">
        <span className="wave-exam-bank-side-label" id="wave-exam-bank-component-label">Loại bài thi</span>
        <div className="wave-exam-bank-segments" role="group" aria-labelledby="wave-exam-bank-component-label">
          {components.map((part) => <button key={part} type="button" aria-pressed={component === part} disabled={busy}
            onClick={() => { setComponent(part); setSourceId(''); setNotice(''); if (forms) setError(''); }}>{part}</button>)}
        </div>
      </div>}
      <div className="wave-exam-bank-side-count"><span>Đề trong kho</span><strong>{selected?.length ?? '—'}</strong></div>
    </aside>
    <section className="wave-exam-bank-content" aria-label="Quản lý đề thi">
      <header className="wave-exam-bank-toolbar">
        <h3>Kho đề thi <span>({selected?.length ?? 0})</span></h3>
        <Button type="button" variant="secondary" size="sm" disabled={busy || !selected?.length} onClick={() => void distribute()}>
          <LuShuffle aria-hidden="true" />{planning ? 'Đang chia…' : 'Chia theo ca'}
        </Button>
      </header>
      <form className="wave-exam-bank-form" onSubmit={(event) => void importForm(event)}>
        <label className="wave-exam-bank-code-label">Tìm hoặc nhập mã đề
          <FormSourceAutocomplete name="bankSourceId" disabled={busy} value={sourceId} onChange={(value) => { setSourceId(value); setNotice(''); if (forms) setError(''); }} placeholder="Mã đề hoặc tên đề" />
        </label>
        <Button type="submit" disabled={busy || !forms || !sourceId.trim()}><LuPlus aria-hidden="true" />{saving ? 'Đang thêm…' : 'Thêm đề'}</Button>
      </form>
      {error && <div><p className="flash error" role="alert">{error}</p>{!forms && <Button size="sm" type="button" variant="secondary" disabled={saving} onClick={() => { setError(''); setReload((n) => n + 1); }}>Thử lại</Button>}</div>}
      {notice && <p role="status">{notice}</p>}
    <section className="exam-roster-linked" aria-label="Đề trong kho">
      {visibleForms?.length ? <div className="wave-exam-bank-table-wrap"><table className="wave-exam-bank-table"><thead><tr><th scope="col">#</th><th scope="col">Mã đề</th><th scope="col">Loại</th><th scope="col">Phân bổ</th></tr></thead>
        <tbody>{visibleForms.map((form, index) => <tr key={form.id}><td>{index + 1}</td><td><strong>{form.sourceId}</strong><small>{form.title} · v{form.revisionNo}</small></td><td>{form.component}</td><td>{form.slotNo != null && form.examDate ? `${form.reserved ? 'Đã giữ' : 'Đã cấp'} · Ca ${form.slotNo}, ${new Date(form.examDate).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}` : 'Chưa chia'}
          {form.slotRevisionNo != null && form.slotRevisionNo !== form.revisionNo &&
            <small>Ca dùng v{form.slotRevisionNo}.{form.reserved ? ' Chia lại đề trước khi mở ca nếu muốn dùng bản mới.' : ''}</small>}
        </td></tr>)}</tbody></table></div>
      : <div className="wave-exam-bank-empty" role="status"><LuFileText aria-hidden="true"/><strong>{selected?.length ? 'Không tìm thấy đề phù hợp' : selected ? 'Chưa có đề thi' : error ? 'Không tải được kho đề' : 'Đang tải kho đề…'}</strong>{selected && !selected.length ? <span>Nhập mã đề để thêm đề thi cho phần đang chọn.</span> : null}{error && !forms ? <Button size="sm" type="button" variant="secondary" onClick={() => { setError(''); setReload((n) => n + 1); }}>Thử lại</Button> : null}</div>}
    </section></section>
  </div>;
}
