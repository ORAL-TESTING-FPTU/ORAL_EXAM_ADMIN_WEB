'use client';

import { Fragment, useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { LuBookOpen, LuBuilding2, LuChevronLeft, LuChevronRight, LuPencil, LuPlus, LuSearch, LuTrash2, LuX } from 'react-icons/lu';
import { calendarRequest } from './exam-calendar';

export type ExamCatalogKind = 'subjects' | 'rooms';
type CatalogItem = { id: string; code: string; name: string; isActive: boolean; createdAt: string; capacity?: number | null };
type CatalogPage = { items: CatalogItem[]; total: number; pageSize: number };
type Editor = { id?: string; code: string; name: string; capacity: string };
const emptyEditor: Editor = { code: '', name: '', capacity: '' };
const createdAtLabel = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
};

export default function ExamResourceCatalog({ kind }: { kind: ExamCatalogKind }) {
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
  const request = `${route}?page=${page}&q=${encodeURIComponent(filter)}`;
  const requestKey = `${request}:${version}`;
  const current = result?.key === requestKey ? result : null;
  const data = current?.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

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

  function openEditor(item?: CatalogItem) {
    setConfirmation(null);
    setError('');
    setNotice('');
    setEditor(item ? { id: item.id, code: item.code, name: item.name, capacity: item.capacity?.toString() ?? '' } : emptyEditor);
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
      body: JSON.stringify({ code, name, ...(isRoom && (capacity !== null || editor.id) ? { capacity } : {}) }),
    }, editor.id ? `Đã lưu ${code}.` : `Đã thêm ${code} vào danh mục.`, editor.id);
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setConfirmation(null);
    setError('');
    setPage(1);
    setFilter(query.trim());
  }

  return (
    <>
      <section className="page-heading exam-organization-heading">
        <div className="exam-catalog-page-title"><p className="eyebrow">DANH MỤC TỔ CHỨC THI</p><h1>{isRoom ? 'Phòng thi' : 'Môn thi'}</h1><p className="muted">{isRoom ? 'Quản lý phòng và sức chứa để đăng ký vào từng đợt thi.' : 'Quản lý các môn học có thể mở trong từng đợt thi.'}</p></div>
        <div className="exam-catalog-heading-actions">
          {data ? <span className="exam-catalog-count"><strong>{data.total.toLocaleString('vi-VN')}</strong>{isRoom ? 'phòng' : 'môn'}</span> : null}
          <button className={`button ${editor ? 'secondary' : 'primary'}`} type="button" disabled={pending} onClick={() => editor ? (setEditor(null), setError('')) : openEditor()}>
            {editor ? <LuX aria-hidden="true" /> : <LuPlus aria-hidden="true" />}{editor ? 'Đóng biểu mẫu' : isRoom ? 'Thêm phòng' : 'Thêm môn'}
          </button>
        </div>
      </section>
      <section className="panel exam-catalog" aria-labelledby="exam-catalog-heading">
        <header className="exam-catalog-toolbar">
          <div><h2 id="exam-catalog-heading">{isRoom ? 'Danh mục phòng thi' : 'Danh mục môn thi'}</h2><p>{isRoom ? 'Danh sách phòng có thể đăng ký vào các đợt thi.' : 'Danh sách môn có thể mở trong các đợt thi.'}</p></div>
          <form className="exam-catalog-search" role="search" onSubmit={search}>
            <input aria-label={`Tìm ${label}`} type="search" placeholder="Tìm theo mã hoặc tên" maxLength={160} value={query}
              disabled={pending} onChange={(event) => setQuery(event.target.value)} />
            <button className="button secondary compact" aria-label={`Tìm ${label}`} disabled={pending}><LuSearch aria-hidden="true" /></button>
          </form>
        </header>

        {notice ? <div className="flash success" role="status">{notice}</div> : null}
        {current?.error ? (
          <div className="exam-catalog-state"><p role="alert">{current.error}</p><button className="button secondary compact" type="button" onClick={() => setVersion((value) => value + 1)}>Thử lại</button></div>
        ) : !data ? (
          <p className="exam-catalog-state" role="status">Đang tải danh mục…</p>
        ) : !data.items.length ? (
          <div className="exam-catalog-empty" role="status">
            <span className="exam-catalog-empty-icon">{isRoom ? <LuBuilding2 aria-hidden="true" /> : <LuBookOpen aria-hidden="true" />}</span>
            <strong>{filter ? 'Không tìm thấy kết quả' : `Chưa có ${label} nào`}</strong>
            <p>{filter ? 'Thử từ khóa khác hoặc xóa bộ lọc tìm kiếm.' : isRoom ? 'Thêm phòng và sức chứa để có thể đăng ký phòng vào đợt thi.' : 'Thêm môn thi để có thể mở môn trong các đợt thi.'}</p>
            {filter ? <button className="button secondary compact" type="button" onClick={() => { setQuery(''); setFilter(''); setPage(1); }}>Xóa tìm kiếm</button> : <button className="button primary compact" type="button" onClick={() => openEditor()}><LuPlus aria-hidden="true" />{isRoom ? 'Thêm phòng đầu tiên' : 'Thêm môn đầu tiên'}</button>}
          </div>
        ) : (
          <>
            <div className="exam-catalog-table-wrap">
              <table className="exam-catalog-table">
                <thead><tr><th scope="col">Mã</th><th scope="col">Tên</th>{isRoom ? <th scope="col">Sức chứa</th> : null}<th scope="col">Ngày tạo</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
                <tbody>
                  {data.items.map((item) => (
                    <Fragment key={item.id}>
                      <tr>
                        <td><strong className="exam-catalog-code">{item.code}</strong></td>
                        <td>{item.name}</td>
                        {isRoom ? <td>{item.capacity?.toLocaleString('vi-VN') ?? '—'}</td> : null}
                        <td><time className="exam-catalog-created" dateTime={item.createdAt}>{createdAtLabel(item.createdAt)}</time></td>
                        <td><span className={`exam-catalog-status${item.isActive ? ' is-active' : ' is-inactive'}`}>{item.isActive ? 'Hoạt động' : 'Không hoạt động'}</span></td>
                        <td><div className="exam-catalog-actions">
                          <button className="exam-catalog-icon-action" type="button" title={`Sửa ${item.code}`} aria-label={`Sửa ${item.code}`} disabled={pending} onClick={() => openEditor(item)}><LuPencil aria-hidden="true" /></button>
                          <button className="exam-catalog-icon-action is-danger" type="button" title={`Xóa ${item.code}`} aria-label={`Xóa ${item.code}`} disabled={pending} onClick={() => {
                            setEditor(null); setError(''); setNotice(''); setConfirmation(item);
                          }}><LuTrash2 aria-hidden="true" /></button>
                        </div></td>
                      </tr>
                      {confirmation?.id === item.id ? (
                        <tr><td colSpan={isRoom ? 6 : 5}>
                          <div className="confirm-strip">
                            <span>Xóa <strong>{item.code} · {item.name}</strong> khỏi danh mục?</span>
                            <div>
                              <button className="button secondary compact" type="button" disabled={pending} onClick={() => { setConfirmation(null); setError(''); }}>Hủy</button>
                              <button className="button danger-quiet compact" type="button" disabled={pending}
                                onClick={() => void mutate({ method: 'DELETE' }, `Đã xóa ${item.code}.`, item.id)}>{pending ? 'Đang xóa…' : 'Xóa khỏi danh mục'}</button>
                            </div>
                          </div>
                          {error ? <p className="flash error" role="alert">{error}</p> : null}
                        </td></tr>
                      ) : null}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="exam-catalog-footer">
              <span>{data.total.toLocaleString('vi-VN')} {label}</span>
              {pages > 1 ? <div className="exam-catalog-actions">
                <button className="button secondary compact" aria-label="Trang trước" type="button" disabled={pending || page === 1} onClick={() => { setConfirmation(null); setPage(page - 1); }}><LuChevronLeft aria-hidden="true" /></button>
                <span>{page} / {pages}</span>
                <button className="button secondary compact" aria-label="Trang sau" type="button" disabled={pending || page >= pages} onClick={() => { setConfirmation(null); setPage(page + 1); }}><LuChevronRight aria-hidden="true" /></button>
              </div> : null}
            </footer>
          </>
        )}
      </section>
      {editor && typeof document !== 'undefined' ? createPortal(<div className="create-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !pending) { setEditor(null); setError(''); } }}>
        <section className="create-modal is-catalog-resource" role="dialog" aria-modal="true" aria-labelledby="exam-catalog-modal-title">
          <header className="create-modal-head">
            <div className="create-modal-heading"><p className="eyebrow">DANH MỤC TỔ CHỨC THI</p><h2 id="exam-catalog-modal-title">{editor.id ? `Sửa ${label}` : isRoom ? 'Thêm phòng thi' : 'Thêm môn thi'}</h2></div>
            <button className="icon-button" type="button" aria-label="Đóng biểu mẫu" disabled={pending} onClick={() => { setEditor(null); setError(''); }}><LuX aria-hidden="true" /></button>
          </header>
          <form className="create-modal-body exam-catalog-modal-form" onSubmit={save}>
            <div className="exam-catalog-modal-intro"><span>{isRoom ? <LuBuilding2 aria-hidden="true" /> : <LuBookOpen aria-hidden="true" />}</span><p>{isRoom ? 'Nhập mã, tên phòng và sức chứa để đưa phòng vào danh mục.' : 'Nhập mã định danh và tên môn để mở môn trong các đợt thi.'}</p></div>
            <div className="exam-catalog-modal-fields">
              <label>Mã<input autoFocus value={editor.code} placeholder={isRoom ? 'VD: P.301' : 'VD: PEN401'} required minLength={2} maxLength={32} disabled={pending} onChange={(event) => setEditor({ ...editor, code: event.target.value })} /></label>
              <label>Tên<input value={editor.name} placeholder={isRoom ? 'Tên hoặc vị trí phòng' : 'Tên môn học'} required minLength={isRoom ? 1 : 2} maxLength={isRoom ? 120 : 160} disabled={pending} onChange={(event) => setEditor({ ...editor, name: event.target.value })} /></label>
              {isRoom ? <label>Sức chứa<input type="number" value={editor.capacity} placeholder="Số chỗ" min={1} max={32767} disabled={pending} onChange={(event) => setEditor({ ...editor, capacity: event.target.value })} /></label> : null}
            </div>
            {error ? <p className="flash error" role="alert">{error}</p> : null}
            <footer className="exam-catalog-modal-actions">
              <button className="button secondary" type="button" disabled={pending} onClick={() => { setEditor(null); setError(''); }}>Hủy</button>
              <button className="button primary" disabled={pending}>{pending ? 'Đang lưu…' : editor.id ? 'Lưu thay đổi' : isRoom ? 'Thêm phòng' : 'Thêm môn'}</button>
            </footer>
          </form>
        </section>
      </div>, document.body) : null}
    </>
  );
}
