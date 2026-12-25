import { Fragment, useState, type FormEvent, type KeyboardEvent } from 'react';
import { LuArrowDownAZ, LuArrowUpAZ, LuArrowUpDown, LuEye, LuEyeOff, LuPencil, LuPlus, LuSearch, LuShieldCheck, LuTriangleAlert, LuUserRoundPlus, LuUsers, LuX } from 'react-icons/lu';
import DataTable from '@/components/DataTable';
import DropdownSelect from '@/components/DropdownSelect';

const PAGE_SIZES = [10, 20, 50];

export type Student = {
  id: string;
  username: string | null;
  email: string | null;
  fullName: string;
  isActive: boolean;
};

export type StudentChanges = {
  username?: string;
  email?: string | null;
  fullName?: string;
  password?: string;
};

type Props = {
  students: Student[];
  busy: boolean;
  onSave: (id: string | null, changes: StudentChanges) => Promise<boolean>;
  onSetActive: (student: Student, isActive: boolean) => Promise<boolean>;
};

type StatusFilter = 'all' | 'active' | 'inactive';
type NameSort = 'none' | 'asc' | 'desc';

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Hoạt động' },
  { value: 'inactive', label: 'Vô hiệu hóa' },
];

export default function StudentDirectory({ students, busy, onSave, onSetActive }: Props) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [nameSort, setNameSort] = useState<NameSort>('none');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [createOpen, setCreateOpen] = useState(false);
  const [createPasswordVisible, setCreatePasswordVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPasswordVisible, setEditPasswordVisible] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const activeCount = students.filter((student) => student.isActive).length;
  const inactiveCount = students.length - activeCount;
  const filterCounts: Record<StatusFilter, number> = { all: students.length, active: activeCount, inactive: inactiveCount };
  const editingStudent = students.find((student) => student.id === editingId);
  const confirmingStudent = students.find((student) => student.id === confirmingId);

  const term = query.trim().toLocaleLowerCase('vi');
  const matched = students.filter((student) =>
    (statusFilter === 'all' || student.isActive === (statusFilter === 'active'))
    && [student.fullName, student.username, student.email].some((value) => value?.toLocaleLowerCase('vi').includes(term)),
  );
  const sorted = nameSort === 'none' ? matched : [...matched].sort((a, b) =>
    nameSort === 'asc' ? a.fullName.localeCompare(b.fullName, 'vi') : b.fullName.localeCompare(a.fullName, 'vi'),
  );
  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleStudents = sorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const filtersActive = Boolean(term) || statusFilter !== 'all';

  function openCreate() {
    setEditingId(null);
    setConfirmingId(null);
    setCreatePasswordVisible(false);
    setCreateOpen(true);
  }

  function closeCreate() {
    setCreateOpen(false);
    setCreatePasswordVisible(false);
  }

  function resetFilters() {
    setQuery('');
    setStatusFilter('all');
    setPage(1);
  }

  function cancelOnEscape(event: KeyboardEvent, cancel: () => void) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      cancel();
    }
  }

  async function saveCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const changes: StudentChanges = {
      username: String(data.get('username')).trim().toLowerCase(),
      fullName: String(data.get('fullName')).trim(),
      email: String(data.get('email')).trim().toLowerCase() || null,
      password: String(data.get('password')),
    };
    if (await onSave(null, changes)) {
      form.reset();
      closeCreate();
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingStudent) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const username = String(data.get('username')).trim().toLowerCase();
    const fullName = String(data.get('fullName')).trim();
    const email = String(data.get('email')).trim().toLowerCase() || null;
    const password = String(data.get('password'));
    const changes: StudentChanges = {};
    if (username !== editingStudent.username) changes.username = username;
    if (fullName !== editingStudent.fullName) changes.fullName = fullName;
    if (email !== (editingStudent.email ?? null)) changes.email = email;
    if (password) changes.password = password;
    if (!Object.keys(changes).length || await onSave(editingStudent.id, changes)) {
      form.reset();
      setEditingId(null);
    }
  }

  async function confirmDeactivate() {
    if (!confirmingStudent) return;
    if (await onSetActive(confirmingStudent, false)) setConfirmingId(null);
  }

  return (
    <>
      <section className="page-heading submission-page-heading student-page-heading">
        <div>
          <p className="eyebrow">QUẢN TRỊ TÀI KHOẢN</p>
          <h1>Sinh viên</h1>
          <p className="muted">Quản lý tài khoản dự thi.</p>
        </div>
        <div className="heading-actions">
          <button className="button primary" type="button" title="Cấp tài khoản sinh viên" aria-expanded={createOpen} onClick={openCreate}>
            <LuUserRoundPlus aria-hidden="true" />Cấp tài khoản
          </button>
        </div>
      </section>

      {createOpen ? (
        <section className="panel create-panel student-create-panel" aria-label="Cấp tài khoản sinh viên">
          <div className="panel-title student-create-title">
            <div>
              <h2>Cấp tài khoản sinh viên</h2>
              <p className="muted">Tài khoản dùng để đăng nhập và tham gia các ca thi nói.</p>
            </div>
            <button className="icon-button student-create-close" type="button" aria-label="Đóng biểu mẫu" disabled={busy} onClick={closeCreate}><LuX aria-hidden="true" /></button>
          </div>
          <form className="form-grid student-form" onSubmit={(event) => void saveCreate(event)} onKeyDown={(event) => cancelOnEscape(event, closeCreate)}>
            <label>Tài khoản trường<input name="username" required maxLength={100} pattern="[^\s]+" placeholder="VD: sv240123" autoComplete="off" autoFocus /></label>
            <label>Họ và tên<input name="fullName" required minLength={2} maxLength={160} placeholder="VD: Nguyễn Văn A" /></label>
            <label>Email liên hệ <span className="field-optional">(tùy chọn)</span><input name="email" type="email" maxLength={254} placeholder="VD: sv240123@fpt.edu.vn" /></label>
            <label>Mật khẩu
              <span className="student-password-field">
                <input name="password" type={createPasswordVisible ? 'text' : 'password'} required minLength={12} maxLength={256} autoComplete="new-password" placeholder="Ít nhất 12 ký tự" />
                <button className="student-password-toggle" type="button" aria-label={createPasswordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setCreatePasswordVisible((visible) => !visible)}>
                  {createPasswordVisible ? <LuEyeOff aria-hidden="true" /> : <LuEye aria-hidden="true" />}
                </button>
              </span>
            </label>
            <div className="student-form-footer">
              <p className="student-form-hint"><LuShieldCheck aria-hidden="true" />Mật khẩu cần ít nhất 12 ký tự. Sinh viên đăng nhập bằng tài khoản trường.</p>
              <div className="student-actions">
                <button className="button secondary" type="button" disabled={busy} onClick={closeCreate}>Hủy</button>
                <button className="button primary" disabled={busy}><LuPlus aria-hidden="true" />{busy ? 'Đang tạo…' : 'Tạo tài khoản'}</button>
              </div>
            </div>
          </form>
        </section>
      ) : null}

      <section className="panel directory-panel student-directory-panel">
        <div className="student-directory-toolbar student-toolbar">
          <div className="student-toolbar-main">
            <h2>Danh sách sinh viên</h2>
            <div className="student-filter" role="group" aria-label="Lọc theo trạng thái">
              {STATUS_FILTERS.map(({ value, label }) => (
                <button key={value} type="button" className={statusFilter === value ? 'active' : ''} aria-pressed={statusFilter === value} onClick={() => { setStatusFilter(value); setPage(1); }}>
                  {label}<span>{filterCounts[value].toLocaleString('vi-VN')}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="student-directory-tools">
            <label className="student-search"><LuSearch aria-hidden="true" /><input type="search" aria-label="Tìm sinh viên" placeholder="Tìm tên, tài khoản hoặc email" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></label>
          </div>
        </div>
        {sorted.length ? (
          <DataTable className="student-account-table" ariaLabel="Danh sách sinh viên">
            <thead>
              <tr>
                <th aria-sort={nameSort === 'asc' ? 'ascending' : nameSort === 'desc' ? 'descending' : 'none'}>
                  <button className="student-sort" type="button" aria-label="Sắp xếp theo tên" onClick={() => { setNameSort((sort) => sort === 'none' ? 'asc' : sort === 'asc' ? 'desc' : 'none'); setPage(1); }}>
                    Sinh viên
                    {nameSort === 'asc' ? <LuArrowUpAZ aria-hidden="true" /> : nameSort === 'desc' ? <LuArrowDownAZ aria-hidden="true" /> : <LuArrowUpDown aria-hidden="true" />}
                  </button>
                </th>
                <th>Email</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {visibleStudents.map((student) => (
                <Fragment key={student.id}>
                  <tr className={editingId === student.id || confirmingId === student.id ? 'is-expanded' : undefined}>
                    <td>
                      <div className="student-person">
                        <span className={`avatar${student.isActive ? '' : ' is-inactive'}`} aria-hidden="true">{student.fullName.slice(0, 1)}</span>
                        <span className="student-person-copy">
                          <strong>{student.fullName}</strong>
                          <small>{student.username || '—'}</small>
                        </span>
                      </div>
                    </td>
                    <td className="student-table-email">{student.email || '—'}</td>
                    <td><span className={`student-status ${student.isActive ? 'is-active' : 'is-inactive'}`}><i aria-hidden="true" />{student.isActive ? 'Hoạt động' : 'Đã vô hiệu hóa'}</span></td>
                    <td>
                      <div className="student-table-actions">
                        <button className="button secondary compact" type="button" title="Sửa tài khoản" aria-expanded={editingId === student.id} disabled={busy} onClick={() => { setConfirmingId(null); setEditPasswordVisible(false); setEditingId(editingId === student.id ? null : student.id); }}>
                          Sửa
                        </button>
                        {student.isActive ? (
                          <button className="button secondary compact" type="button" title="Vô hiệu hóa tài khoản" aria-expanded={confirmingId === student.id} disabled={busy} onClick={() => { setEditingId(null); setConfirmingId(confirmingId === student.id ? null : student.id); }}>
                            Vô hiệu
                          </button>
                        ) : (
                          <button className="button secondary compact" type="button" title="Kích hoạt lại tài khoản" disabled={busy} onClick={() => void onSetActive(student, true)}>
                            Kích hoạt
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {editingId === student.id && editingStudent ? (
                    <tr className="student-row-expansion">
                      <td colSpan={4}>
                        <form key={editingStudent.id} className="form-grid student-edit-form" aria-label={`Sửa tài khoản ${editingStudent.fullName}`} onSubmit={(event) => void saveEdit(event)} onKeyDown={(event) => cancelOnEscape(event, () => setEditingId(null))}>
                          <div className="student-edit-head"><LuPencil aria-hidden="true" /><strong>Sửa tài khoản · {editingStudent.fullName}</strong></div>
                          <label>Tài khoản trường<input name="username" required maxLength={100} pattern="[^\s]+" defaultValue={editingStudent.username ?? ''} placeholder="VD: sv240123" autoComplete="off" autoFocus /></label>
                          <label>Họ và tên<input name="fullName" required minLength={2} maxLength={160} defaultValue={editingStudent.fullName} placeholder="VD: Nguyễn Văn A" /></label>
                          <label>Email liên hệ <span className="field-optional">(tùy chọn)</span><input name="email" type="email" maxLength={254} defaultValue={editingStudent.email ?? ''} placeholder="VD: sv240123@fpt.edu.vn" /></label>
                          <label>Mật khẩu mới <span className="field-optional">(tùy chọn)</span>
                            <span className="student-password-field">
                              <input name="password" type={editPasswordVisible ? 'text' : 'password'} minLength={12} maxLength={256} autoComplete="new-password" placeholder="Để trống để giữ mật khẩu hiện tại" />
                              <button className="student-password-toggle" type="button" aria-label={editPasswordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setEditPasswordVisible((visible) => !visible)}>
                                {editPasswordVisible ? <LuEyeOff aria-hidden="true" /> : <LuEye aria-hidden="true" />}
                              </button>
                            </span>
                          </label>
                          <div className="student-form-footer">
                            <p className="student-form-hint"><LuShieldCheck aria-hidden="true" />Chỉ những trường thay đổi mới được gửi. Mật khẩu mới cần ít nhất 12 ký tự.</p>
                            <div className="student-actions">
                              <button className="button secondary" type="button" disabled={busy} onClick={() => setEditingId(null)}>Hủy</button>
                              <button className="button primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
                            </div>
                          </div>
                        </form>
                      </td>
                    </tr>
                  ) : null}
                  {confirmingId === student.id && confirmingStudent ? (
                    <tr className="student-row-expansion">
                      <td colSpan={4}>
                        <div className="student-confirm" aria-label={`Xác nhận vô hiệu hóa ${confirmingStudent.fullName}`} onKeyDown={(event) => cancelOnEscape(event, () => setConfirmingId(null))}>
                          <LuTriangleAlert aria-hidden="true" />
                          <p>
                            <strong>Vô hiệu hóa tài khoản {confirmingStudent.username ?? confirmingStudent.fullName}?</strong>
                            Sinh viên sẽ không thể đăng nhập hoặc tham gia ca thi cho đến khi được kích hoạt lại.
                          </p>
                          <div className="student-actions">
                            <button className="button secondary compact" type="button" disabled={busy} autoFocus onClick={() => setConfirmingId(null)}>Hủy</button>
                            <button className="button danger-quiet compact" type="button" disabled={busy} onClick={() => void confirmDeactivate()}>{busy ? 'Đang xử lý…' : 'Vô hiệu hóa'}</button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
            </tbody>
          </DataTable>
        ) : (
          <div className="empty-state directory-empty student-empty">
            <LuUsers aria-hidden="true" />
            <strong>{students.length ? 'Không tìm thấy sinh viên' : 'Chưa có tài khoản sinh viên'}</strong>
            <p>{students.length ? 'Thử tìm bằng tên, email hoặc tài khoản trường, hoặc đổi bộ lọc trạng thái.' : 'Cấp tài khoản đầu tiên để sinh viên có thể đăng nhập dự thi.'}</p>
            {students.length ? (
              filtersActive ? <button className="button secondary" type="button" onClick={resetFilters}>Xóa bộ lọc</button> : null
            ) : (
              <button className="button primary" type="button" onClick={openCreate}><LuUserRoundPlus aria-hidden="true" />Cấp tài khoản sinh viên</button>
            )}
          </div>
        )}
        {pageCount > 1 ? (
          <div className="session-table-pagination">
            <span className="session-pagination-summary">Hiển thị <strong>{(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, sorted.length)}</strong> trong <strong>{sorted.length.toLocaleString('vi-VN')}</strong> sinh viên</span>
            <div className="session-pagination-controls">
              <button type="button" disabled={currentPage <= 1} aria-label="Trang trước" onClick={() => setPage(currentPage - 1)}>Trước</button>
              <span>Trang <strong>{currentPage}</strong> / {pageCount}</span>
              <button type="button" disabled={currentPage >= pageCount} aria-label="Trang sau" onClick={() => setPage(currentPage + 1)}>Sau</button>
            </div>
            <label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số sinh viên mỗi trang" value={String(pageSize)} onChange={(value) => { setPageSize(Number(value)); setPage(1); }} options={PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }))} placeholder="10" /></label>
          </div>
        ) : null}
      </section>
    </>
  );
}