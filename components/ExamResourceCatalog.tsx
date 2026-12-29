'use client';

import { type ReactNode, useEffect, useRef, useState, type FormEvent } from 'react';
import { Alert, AlertDescription } from './ui/alert';
import { Badge } from './ui/badge';
import { Checkbox } from './ui/checkbox';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/dialog';
import { Table, type TableColumn } from './ui/table';
import { Input } from './ui/input';
import { RadioGroup, RadioGroupItem } from './ui/radio-group';
import { LuBookOpen, LuBuilding2, LuCalendarDays, LuChevronLeft, LuChevronRight, LuPencil, LuPlus, LuTrash2, LuX } from 'react-icons/lu';
import { calendarRequest } from './exam-calendar';

export type ExamCatalogKind = 'subjects' | 'rooms';
type CatalogItem = CatalogResource & { isActive: boolean; createdAt: string };
export type CatalogResource = { id: string; code: string; name: string; partGapDays?: number; partSchedule?: string; feMinutes?: number | null; peMinutes?: number | null; capacity?: number | null };
type CatalogPage = { items: CatalogItem[]; total: number; pageSize: number };
type Editor = { id?: string; code: string; name: string; capacity: string; hasFE: boolean; hasPE: boolean; partGapDays: string; partSchedule: string; feMinutes: string; peMinutes: string };
const defaultPartGapDays = '1';
const emptyEditor: Editor = { code: '', name: '', capacity: '', hasFE: true, hasPE: false, partGapDays: defaultPartGapDays, partSchedule: 'DIFFERENT_DAYS', feMinutes: '', peMinutes: '' };
const createdAtLabel = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
};

function ExamPartSummary({ item }: { item: CatalogResource }) {
  const { feMinutes, peMinutes, partSchedule, partGapDays } = item;
  if (!feMinutes && !peMinutes) return <span className="exam-catalog-schedule-note">Theo ca</span>;

  return (
    <div className="exam-catalog-summary">
      <div className="exam-catalog-durations">
        {feMinutes ? <span><Badge>FE</Badge>{feMinutes} phút</span> : null}
        {peMinutes ? <span><Badge className="exam-catalog-pe">PE</Badge>{peMinutes} phút</span> : null}
      </div>
      {feMinutes && peMinutes && ('createdAt' in item || partSchedule || partGapDays != null) ? (
        <span className="exam-catalog-schedule-note">
          <LuCalendarDays aria-hidden="true" />
          {partSchedule === 'PE_THEN_FE' ? 'Cùng ngày, PE trước FE' : `Cách nhau ít nhất ${partGapDays ?? defaultPartGapDays} ngày`}
        </span>
      ) : null}
    </div>
  );
}

export function resourceColumns(isRoom: boolean): TableColumn<CatalogResource>[] {
  return [
    { label: 'Mã', render: item => item.code },
    { label: 'Tên', render: item => item.name },
    { label: isRoom ? 'Sức chứa' : 'Phần thi · Thời lượng', render: item => {
      if (!isRoom) return <ExamPartSummary item={item} />;
      return item.capacity == null ? '—' : item.capacity.toLocaleString('vi-VN') + ' chỗ';
    } },
  ];
}

export default function ExamResourceCatalog({ kind, scope, pageTitle }: { kind: ExamCatalogKind; scope: ReactNode; pageTitle?: string }) {
  const isRoom = kind === 'rooms';
  const label = isRoom ? 'phòng thi' : 'môn thi';
  const route = `/api/v1/${kind}`;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: CatalogPage; error?: string } | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [confirmation, setConfirmation] = useState<CatalogItem | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [toolbarStuck, setToolbarStuck] = useState(false);
  const toolbarRef = useRef<HTMLElement | null>(null);
  const request = `${route}?page=${page}&q=${encodeURIComponent(filter)}`;
  const requestKey = `${request}:${version}`;
  const current = result?.key === requestKey ? result : null;
  const data = current?.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const partGapDays = editor?.partGapDays ?? defaultPartGapDays;

  useEffect(() => {
    const controller = new AbortController();
    void calendarRequest<CatalogPage>(request, { signal: controller.signal }).then((next) => {
      if (controller.signal.aborted) return;
      const last = Math.max(1, Math.ceil(next.total / next.pageSize));
      if (page > last) setPage(last);
      else setResult({ key: requestKey, data: next });
    }).catch((cause) => {
      if (!controller.signal.aborted) setResult({ key: requestKey, error: cause instanceof Error ? cause.message : 'Không tải được danh mục.' });
    });
    return () => controller.abort();
  }, [request, requestKey, page]);

  useEffect(() => {
    const updateStickyState = () => {
      const toolbar = toolbarRef.current;
      const topbar = document.querySelector('.topbar');
      const stuck = window.matchMedia('(max-width: 760px)').matches
        && toolbar !== null
        && topbar !== null
        && toolbar.getBoundingClientRect().top <= topbar.getBoundingClientRect().bottom + 1;
      setToolbarStuck((current) => current === stuck ? current : stuck);
    };

    window.addEventListener('scroll', updateStickyState, { passive: true });
    window.addEventListener('resize', updateStickyState);
    updateStickyState();
    return () => {
      window.removeEventListener('scroll', updateStickyState);
      window.removeEventListener('resize', updateStickyState);
    };
  }, []);

  function openEditor(item?: CatalogItem) {
    setConfirmation(null);
    setError('');
    setNotice('');
    setEditor(item ? {
      partGapDays: String(item.partGapDays ?? defaultPartGapDays),
      hasFE: Boolean(item.feMinutes), hasPE: Boolean(item.peMinutes),
      id: item.id, code: item.code, name: item.name, partSchedule: item.partSchedule === 'PE_THEN_FE' ? 'PE_THEN_FE' : 'DIFFERENT_DAYS', feMinutes: item.feMinutes?.toString() ?? '', peMinutes: item.peMinutes?.toString() ?? '', capacity: item.capacity?.toString() ?? '' } : emptyEditor);
  }

  async function mutate(init: RequestInit, message: string, id?: string) {
    if (pending) return;
    setPending(true);
    setError('');
    setNotice('');
    try {
      await calendarRequest(id ? `${route}/${id}` : route, init);
      setEditor(null);
      setConfirmation(null);
      setNotice(message);
      setVersion((value) => value + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Thao tác thất bại.');
    } finally {
      setPending(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const code = editor.code.trim().toUpperCase();
    const name = editor.name.trim();
    if (!/^[A-Z0-9][A-Z0-9._-]{1,31}$/.test(code) || name.length < (isRoom ? 1 : 2)) {
      setError('Kiểm tra lại mã và tên trước khi lưu.');
      return;
    }
    const capacity = editor.capacity ? Number(editor.capacity) : null;
    void mutate({
      method: editor.id ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, name, ...(isRoom ? (capacity !== null || editor.id ? { capacity } : {}) : {
        ...(editor.hasFE && editor.hasPE && editor.partSchedule === 'DIFFERENT_DAYS' && {
          partGapDays: Number(partGapDays),
        }),
        partSchedule: editor.hasFE && editor.hasPE ? editor.partSchedule : 'FLEXIBLE',
        feMinutes: editor.hasFE ? Number(editor.feMinutes) : null,
        peMinutes: editor.hasPE ? Number(editor.peMinutes) : null,
      }) }),
    }, editor.id ? `Đã lưu ${code}.` : `Đã thêm ${code} vào danh mục.`, editor.id);
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setConfirmation(null);
    setError('');
    setPage(1);
    setFilter(query.trim());
  }

  const columns: TableColumn<CatalogItem>[] = [
    ...resourceColumns(isRoom),
    { label: 'Ngày tạo', render: item => <time className="exam-catalog-created" dateTime={item.createdAt}>{createdAtLabel(item.createdAt)}</time> },
    { label: 'Trạng thái', render: item => (
      <span className={`exam-catalog-status ${item.isActive ? 'is-active' : 'is-inactive'}`}>
        {item.isActive ? 'Hoạt động' : 'Không hoạt động'}
      </span>
    ) },
    { label: 'Thao tác', render: item => (
      <div className="exam-catalog-actions">
        <Button variant="ghost" size="icon" className="exam-catalog-icon-action" title={`Sửa ${item.code}`} aria-label={`Sửa ${item.code}`} disabled={pending} onClick={() => openEditor(item)}><LuPencil /></Button>
        <Button variant="ghost" size="icon" className="exam-catalog-icon-action is-danger" title={`Xóa ${item.code}`} aria-label={`Xóa ${item.code}`} disabled={pending}
          onClick={() => { setEditor(null); setError(''); setNotice(''); setConfirmation(item); }}><LuTrash2 /></Button>
      </div>
    ) },
  ];

  return (
    <>
      {pageTitle ? <section className="page-heading exam-organization-heading">
        <div><p className="eyebrow">Danh mục tổ chức thi</p><h1>{pageTitle}</h1></div>
        <div className="heading-actions"><Button variant={editor ? 'secondary' : 'default'} type="button" disabled={pending} onClick={() => editor ? (setEditor(null), setError('')) : openEditor()}>
          {editor ? <LuX aria-hidden="true" /> : <LuPlus aria-hidden="true" />}{editor ? 'Đóng biểu mẫu' : isRoom ? 'Thêm phòng' : 'Thêm môn'}
        </Button></div>
      </section> : null}
      <section className={`exam-catalog${pageTitle ? ' panel term-board' : ''}`} aria-label={`Danh mục ${label}`}>
        <header ref={toolbarRef} className={`exam-catalog-toolbar${toolbarStuck ? ' is-stuck' : ''}`}>
          <div className="exam-catalog-heading">
            {scope}
            {data ? <span className="exam-catalog-toolbar-count">{data.total.toLocaleString('vi-VN')} {label}</span> : null}
          </div>
          <form className="exam-catalog-search" role="search" onSubmit={search}>
            <Input aria-label={`Tìm ${label}`} type="search" placeholder="Tìm theo mã hoặc tên" maxLength={160} value={query}
              disabled={pending} onChange={(event) => setQuery(event.target.value)} />
          </form>
          {!pageTitle ? <div className="exam-catalog-toolbar-actions">
            <Button variant={editor ? 'secondary' : 'default'} type="button" disabled={pending} onClick={() => editor ? (setEditor(null), setError('')) : openEditor()}>
              {editor ? <LuX aria-hidden="true" /> : <LuPlus aria-hidden="true" />}{editor ? 'Đóng biểu mẫu' : isRoom ? 'Thêm phòng' : 'Thêm môn'}
            </Button>
          </div> : null}
        </header>

        {notice ? <div className="flash success" role="status">{notice}</div> : null}
        {current?.error ? (
          <div className="exam-catalog-state"><p role="alert">{current.error}</p><Button variant="secondary" size="sm" type="button" onClick={() => setVersion((value) => value + 1)}>Thử lại</Button></div>
        ) : !data ? (
          <p className="exam-catalog-state" role="status">Đang tải danh mục…</p>
        ) : !data.items.length ? (
          <div className="exam-catalog-empty" role="status">
            <span className="exam-catalog-empty-icon">{isRoom ? <LuBuilding2 aria-hidden="true" /> : <LuBookOpen aria-hidden="true" />}</span>
            <strong>{filter ? 'Không tìm thấy kết quả' : `Chưa có ${label} nào`}</strong>
            <p>{filter ? 'Thử từ khóa khác hoặc xóa bộ lọc tìm kiếm.' : isRoom ? 'Thêm phòng và sức chứa để có thể đăng ký phòng vào đợt thi.' : 'Thêm môn thi để có thể mở môn trong các đợt thi.'}</p>
            {filter ? <Button variant="secondary" size="sm" type="button" onClick={() => { setQuery(''); setFilter(''); setPage(1); }}>Xóa tìm kiếm</Button> : <Button size="sm" type="button" onClick={() => openEditor()}><LuPlus aria-hidden="true" />{isRoom ? 'Thêm phòng đầu tiên' : 'Thêm môn đầu tiên'}</Button>}
          </div>
        ) : (
          <>
            <Table label={label} items={data.items} columns={columns} detail={item => confirmation?.id === item.id && <>
                <div className="confirm-strip">
                  <span>Xóa <strong>{item.code} · {item.name}</strong> khỏi danh mục?</span>
                  <div>
                    <Button variant="secondary" size="sm" type="button" disabled={pending} onClick={() => { setConfirmation(null); setError(''); }}>Hủy</Button>
                    <Button variant="destructive" size="sm" type="button" disabled={pending}
                      onClick={() => void mutate({ method: 'DELETE' }, `Đã xóa ${item.code}.`, item.id)}>{pending ? 'Đang xóa…' : 'Xóa khỏi danh mục'}</Button>
                  </div>
                </div>
                {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
            </>} />
            {pages > 1 ? <footer className="exam-catalog-footer">
              <div className="exam-catalog-actions">
                <Button variant="secondary" size="sm" aria-label="Trang trước" type="button" disabled={pending || page === 1} onClick={() => { setConfirmation(null); setPage(page - 1); }}><LuChevronLeft aria-hidden="true" /></Button>
                <span>{page} / {pages}</span>
                <Button variant="secondary" size="sm" aria-label="Trang sau" type="button" disabled={pending || page >= pages} onClick={() => { setConfirmation(null); setPage(page + 1); }}><LuChevronRight aria-hidden="true" /></Button>
              </div>
            </footer> : null}
          </>
        )}
      </section>
      {editor && <Dialog open onOpenChange={(open) => {
        if (!open && !pending) { setEditor(null); setError(''); }
      }}>
        <DialogContent className="is-catalog-resource">
          <header className="create-modal-head">
            <div className="create-modal-heading"><p className="eyebrow">DANH MỤC TỔ CHỨC THI</p><DialogTitle>{editor.id ? `Sửa ${label}` : isRoom ? 'Thêm phòng thi' : 'Thêm môn thi'}</DialogTitle></div>
            <Button variant="ghost" size="icon" type="button" aria-label="Đóng biểu mẫu" disabled={pending} onClick={() => { setEditor(null); setError(''); }}><LuX aria-hidden="true" /></Button>
          </header>
          <form className="create-modal-body exam-catalog-modal-form" onSubmit={save}>
            <div className="exam-catalog-modal-intro"><span>{isRoom ? <LuBuilding2 aria-hidden="true" /> : <LuBookOpen aria-hidden="true" />}</span><DialogDescription>{isRoom ? 'Nhập mã, tên phòng và sức chứa để đưa phòng vào danh mục.' : 'Chọn phần thi và nhập thời lượng từ 15 đến 240 phút cho mỗi phần.'}</DialogDescription></div>
            <div className="exam-catalog-modal-fields">
              <label>Mã<Input autoFocus value={editor.code} placeholder={isRoom ? 'VD: P.301' : 'VD: PEN401'} required minLength={2} maxLength={32} disabled={pending} onChange={(event) => setEditor({ ...editor, code: event.target.value })} /></label>
              <label>Tên<Input value={editor.name} placeholder={isRoom ? 'Tên hoặc vị trí phòng' : 'Tên môn học'} required minLength={isRoom ? 1 : 2} maxLength={isRoom ? 120 : 160} disabled={pending} onChange={(event) => setEditor({ ...editor, name: event.target.value })} /></label>
              {!isRoom && (['FE', 'PE'] as const).map((part) => {
                const enabled = part === 'FE' ? 'hasFE' : 'hasPE';
                const minutes = part === 'FE' ? 'feMinutes' : 'peMinutes';
                return (
                  <div key={part} className="exam-catalog-part">
                    <label>
                      <Checkbox checked={editor[enabled]} disabled={pending}
                        onCheckedChange={(checked) => setEditor({ ...editor, [enabled]: checked === true })} />
                      {part}
                    </label>
                    {editor[enabled] && (
                      <Input type="number" required min={15} max={240} step={1} disabled={pending}
                        aria-label={`Thời lượng ${part} (phút)`} placeholder="Thời lượng (phút)"
                        value={editor[minutes]} onChange={(event) => setEditor({ ...editor, [minutes]: event.target.value })} />
                    )}
                  </div>
                );
              })}
              {!isRoom && !editor.hasFE && !editor.hasPE && <small className="exam-catalog-default">Dùng thời lượng theo ca.</small>}
              {!isRoom && editor.hasFE && editor.hasPE && (
                <fieldset className="exam-catalog-schedule">
                  <legend id="part-schedule-label">Lịch thi của mỗi sinh viên</legend>
                  <RadioGroup aria-labelledby="part-schedule-label" value={editor.partSchedule} disabled={pending}
                    onValueChange={(partSchedule) => setEditor({ ...editor, partSchedule })}>
                    <label><RadioGroupItem value="DIFFERENT_DAYS" />Khác ngày</label>
                    <label><RadioGroupItem value="PE_THEN_FE" />Cùng ngày</label>
                  </RadioGroup>
                  {editor.partSchedule === 'DIFFERENT_DAYS' && (
                    <label className="exam-catalog-gap">Khoảng cách tối thiểu (ngày)
                      <Input type="number" min={1} max={32767} step={1} required disabled={pending}
                        value={partGapDays} onChange={(event) => setEditor({ ...editor, partGapDays: event.target.value })} />
                    </label>
                  )}
                </fieldset>
              )}
              {isRoom ? <label>Sức chứa<Input type="number" value={editor.capacity} placeholder="Số chỗ" min={1} max={32767} disabled={pending} onChange={(event) => setEditor({ ...editor, capacity: event.target.value })} /></label> : null}
            </div>
            {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
            <footer className="exam-catalog-modal-actions">
              <Button variant="secondary" type="button" disabled={pending} onClick={() => { setEditor(null); setError(''); }}>Hủy</Button>
              <Button type="submit" disabled={pending}>{pending ? 'Đang lưu…' : editor.id ? 'Lưu thay đổi' : isRoom ? 'Thêm phòng' : 'Thêm môn'}</Button>
            </footer>
          </form>
        </DialogContent>
      </Dialog>}
    </>
  );
}
