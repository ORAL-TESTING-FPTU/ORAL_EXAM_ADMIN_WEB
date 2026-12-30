import { LuSearch, LuUserRoundPlus, LuUsers } from 'react-icons/lu';
import AccountExcelImport from '@/components/AccountExcelImport';
import DropdownSelect from '@/components/DropdownSelect';
import DataTable from '@/components/DataTable';
import { type User } from './models';
import { request } from './api';
import { type useStaff } from './useStaff';
import { type Dashboard } from './useDashboard';

export function StaffPage({ dashboard, staff }: { dashboard: Dashboard; staff: ReturnType<typeof useStaff> }) {
  const { staffAccounts, staffCreateOpen, setStaffCreateOpen, students, busy, load } = dashboard;
  const {
    staffSearch,
    setStaffSearch,
    savingStaffRoleId,
    setStaffPasswordVisible,
    updateStaffRole,
    filteredStaffAccounts,
  } = staff;
  return (
    <>
      <section className="page-heading submission-page-heading">
        <div>
          <p className="eyebrow">QUẢN TRỊ HỆ THỐNG</p>
          <h1>Tài khoản nhân sự</h1>
          <p className="muted">Quản lý tài khoản và phân quyền.</p>
        </div>
        <div className="heading-count">
          <strong>{staffAccounts.length}</strong>
          <span>tài khoản</span>
        </div>
      </section>
      <section className="panel directory-panel staff-directory-panel">
        <div className="student-directory-toolbar">
          <h2>Danh sách tài khoản</h2>
          <div className="student-directory-tools">
            <label className="student-search">
              <LuSearch aria-hidden="true" />
              <input
                type="search"
                aria-label="Tìm tài khoản nhân sự"
                placeholder="Tìm tên hoặc email"
                value={staffSearch}
                onChange={(event) => setStaffSearch(event.target.value)}
              />
            </label>
            <AccountExcelImport
              kind="staff"
              existing={[...staffAccounts.map(({ email }) => ({ email })), ...students.map(({ email }) => ({ email }))]}
              disabled={busy}
              onCreate={(payload) =>
                'role' in payload
                  ? request('/api/v1/admin/accounts', { method: 'POST', body: JSON.stringify(payload) })
                  : Promise.reject(new Error('Sai cấu trúc tài khoản nhân sự.'))
              }
              onComplete={load}
            />
            <button
              className="button primary staff-create-button"
              type="button"
              aria-haspopup="dialog"
              aria-expanded={staffCreateOpen}
              onClick={() => {
                setStaffPasswordVisible(false);
                setStaffCreateOpen(true);
              }}
            >
              <LuUserRoundPlus aria-hidden="true" />
              Tạo tài khoản
            </button>
          </div>
        </div>
        {filteredStaffAccounts.length ? (
          <DataTable
            wrapperClassName="staff-table-scroll"
            className="staff-directory-table"
            ariaLabel="Danh sách tài khoản nhân sự"
          >
            <thead>
              <tr>
                <th scope="col">Nhân sự</th>
                <th scope="col">Email</th>
                <th scope="col">Vai trò</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Ngày tạo</th>
              </tr>
            </thead>
            <tbody>
              {filteredStaffAccounts.map((account) => (
                <tr key={account.id}>
                  <td>
                    <div className="staff-person">
                      <span className="avatar" aria-hidden="true">
                        {account.fullName.slice(0, 1)}
                      </span>
                      <strong>{account.fullName}</strong>
                    </div>
                  </td>
                  <td className="staff-email" data-label="Email">
                    {account.email}
                  </td>
                  <td data-label="Vai trò">
                    {savingStaffRoleId === account.id ? (
                      <span className="staff-role-saving">Đang lưu…</span>
                    ) : (
                      <DropdownSelect
                        className="staff-role-cell-select"
                        portal
                        value={account.role}
                        onChange={(value) => void updateStaffRole(account, value as User['role'])}
                        options={[
                          { value: 'ADMIN', label: 'Quản trị viên' },
                          { value: 'COUNCIL', label: 'Hội đồng' },
                          { value: 'PROCTOR', label: 'Giám thị' },
                        ]}
                        placeholder="Chọn vai trò"
                        ariaLabel={`Vai trò của ${account.fullName}`}
                      />
                    )}
                  </td>
                  <td>
                    <span className={`staff-status ${account.isActive ? 'is-active' : 'is-inactive'}`}>
                      <i aria-hidden="true" />
                      {account.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                    </span>
                  </td>
                  <td className="staff-created" data-label="Ngày tạo">
                    {account.createdAt
                      ? new Date(account.createdAt).toLocaleDateString('vi-VN', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                        })
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        ) : (
          <div className="empty-state directory-empty">
            <LuUsers aria-hidden="true" />
            <strong>{staffAccounts.length ? 'Không tìm thấy tài khoản' : 'Chưa có tài khoản nhân sự'}</strong>
            <p>
              {staffAccounts.length
                ? 'Thử tìm theo tên hoặc email.'
                : 'Cấp tài khoản đầu tiên để phân quyền vận hành kỳ thi.'}
            </p>
            {staffAccounts.length ? (
              staffSearch ? (
                <button className="button secondary" type="button" onClick={() => setStaffSearch('')}>
                  Xóa tìm kiếm
                </button>
              ) : null
            ) : (
              <button
                className="button primary"
                type="button"
                onClick={() => {
                  setStaffPasswordVisible(false);
                  setStaffCreateOpen(true);
                }}
              >
                <LuUserRoundPlus aria-hidden="true" />
                Tạo tài khoản
              </button>
            )}
          </div>
        )}
      </section>
    </>
  );
}
