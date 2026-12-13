import { useState, type FormEvent } from 'react';
import { LuPlus, LuSearch, LuUserRoundPlus, LuUsers } from 'react-icons/lu';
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

export default function StudentDirectory({ students, busy, onSave, onSetActive }: Props) {
  const [editedId, setEditedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const editedStudent = students.find((student) => student.id === editedId);
  const term = query.trim().toLocaleLowerCase('vi');
  const matched = students.filter((student) =>
    [student.fullName, student.username, student.email].some((value) => value?.toLocaleLowerCase('vi').includes(term)),
  );
  const pageCount = Math.max(1, Math.ceil(matched.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleStudents = matched.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const username = String(data.get('username')).trim().toLowerCase();
    const fullName = String(data.get('fullName')).trim();
    const email = String(data.get('email')).trim().toLowerCase() || null;
    const password = String(data.get('password'));
    const changes: StudentChanges = {};

    if (username !== editedStudent?.username) changes.username = username;
    if (fullName !== editedStudent?.fullName) changes.fullName = fullName;
    if (email !== (editedStudent?.email ?? null)) changes.email = email;
    if (password) changes.password = password;

    if (!Object.keys(changes).length || await onSave(editedStudent?.id ?? null, changes)) {
      form.reset();
      setEditedId(null);
    }
  }

  return (
    <>
      <section className="page-heading submission-page-heading">
        <div><p className="eyebrow">QUẢN TRỊ TÀI KHOẢN</p><h1>Sinh viên</h1><p className="muted">Quản lý tài khoản dự thi.</p></div>
        <div className="heading-count"><strong>{students.length}</strong><span>sinh viên</span></div>
      </section>
      <section className="panel create-panel student-create-panel">
        <div className="panel-title">
          <div className="section-icon blue"><LuUserRoundPlus aria-hidden="true" /></div>
          <div><h2>{editedStudent ? 'Sửa tài khoản sinh viên' : 'Cấp tài khoản sinh viên'}</h2></div>
        </div>
        <form key={editedStudent?.id ?? 'new'} className="form-grid student-form" onSubmit={(event) => void save(event)}>
          <label>Tài khoản trường<input name="username" required maxLength={100} pattern="[^\s]+" defaultValue={editedStudent?.username ?? ''} placeholder="VD: sv240123" autoComplete="off" /></label>
          <label>Họ và tên<input name="fullName" required minLength={2} maxLength={160} defaultValue={editedStudent?.fullName ?? ''} placeholder="VD: Nguyễn Văn A" /></label>
          <label>Email liên hệ (tùy chọn)<input name="email" type="email" maxLength={254} defaultValue={editedStudent?.email ?? ''} placeholder="VD: sv240123@fpt.edu.vn" /></label>
          <label>{editedStudent ? 'Mật khẩu mới (tùy chọn)' : 'Mật khẩu'}<input name="password" type="password" required={!editedStudent} minLength={12} maxLength={256} autoComplete="new-password" placeholder={editedStudent ? 'Để trống để giữ mật khẩu hiện tại' : 'Ít nhất 12 ký tự'} /></label>
          <div className="form-end student-actions">
            {editedStudent ? <button className="button secondary" type="button" disabled={busy} onClick={() => setEditedId(null)}>Hủy sửa</button> : null}
            <button className="button primary" disabled={busy}>
              {editedStudent ? 'Lưu tài khoản' : <><LuPlus aria-hidden="true" />Tạo tài khoản sinh viên</>}
            </button>
          </div>
        </form>
      </section>
      <section className="panel directory-panel student-directory-panel">
        <div className="student-directory-toolbar">
          <h2>Danh sách sinh viên</h2>
          <div className="student-directory-tools">
            <label className="student-search"><LuSearch aria-hidden="true" /><input type="search" aria-label="Tìm sinh viên" placeholder="Tìm tên hoặc tài khoản" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /></label>
          </div>
        </div>
        {matched.length ? (
          <DataTable className="student-account-table" ariaLabel="Danh sách sinh viên">
              <thead><tr><th>Tài khoản</th><th>Họ và tên</th><th>Email</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
              <tbody>{visibleStudents.map((student) => (
                <tr key={student.id}>
                  <td className="student-table-username">{student.username || '—'}</td>
                  <td className="student-table-name">{student.fullName}</td>
                  <td className="student-table-email">{student.email || '—'}</td>
                  <td><span className={`badge ${student.isActive ? 'scheduled' : 'cancelled'}`}>{student.isActive ? 'Hoạt động' : 'Đã vô hiệu hóa'}</span></td>
                  <td><div className="student-table-actions">
                    <button className="button secondary compact" type="button" aria-label={`Sửa tài khoản ${student.fullName}`} disabled={busy} onClick={() => setEditedId(student.id)}>Sửa</button>
                    <button className={`button compact ${student.isActive ? 'danger-quiet' : 'secondary'}`} type="button" disabled={busy} onClick={() => void onSetActive(student, !student.isActive)}>
                      {student.isActive ? 'Vô hiệu hóa' : 'Kích hoạt lại'}
                    </button>
                  </div></td>
                </tr>
              ))}</tbody>
          </DataTable>
        ) : (
          <div className="empty-state directory-empty student-empty"><LuUsers aria-hidden="true" /><strong>{students.length ? 'Không tìm thấy sinh viên' : 'Chưa có tài khoản sinh viên'}</strong><p>{students.length ? 'Thử tìm bằng tên, email hoặc tài khoản trường.' : 'Tạo tài khoản đầu tiên bằng biểu mẫu phía trên.'}</p></div>
        )}
        {matched.length ? <div className="session-table-pagination"><span className="session-pagination-summary">Hiển thị <strong>{(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, matched.length)}</strong> trong <strong>{matched.length}</strong> sinh viên</span><div className="session-pagination-controls"><button type="button" disabled={currentPage <= 1} aria-label="Trang trước" onClick={() => setPage(currentPage - 1)}>Trước</button><span>Trang <strong>{currentPage}</strong> / {pageCount}</span><button type="button" disabled={currentPage >= pageCount} aria-label="Trang sau" onClick={() => setPage(currentPage + 1)}>Sau</button></div><label className="session-page-size">Số dòng<DropdownSelect className="dropdown-select-compact" ariaLabel="Số sinh viên mỗi trang" value={String(pageSize)} onChange={(value) => { setPageSize(Number(value)); setPage(1); }} options={PAGE_SIZES.map((size) => ({ value: String(size), label: String(size) }))} placeholder="10" /></label></div> : null}
      </section>
    </>
  );
}
