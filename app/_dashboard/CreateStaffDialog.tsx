import { LuEye, LuEyeOff, LuPlus, LuShieldCheck, LuX } from 'react-icons/lu';
import DropdownSelect from '@/components/DropdownSelect';
import { type User } from './models';
import { type useStaff } from './useStaff';
import { type Dashboard } from './useDashboard';

export function CreateStaffDialog({ dashboard, staff }: { dashboard: Dashboard; staff: ReturnType<typeof useStaff> }) {
  const { setStaffCreateOpen, busy } = dashboard;
  const { staffRole, setStaffRole, staffPasswordVisible, setStaffPasswordVisible, createStaffAccount } = staff;
  return (
    <div
      className="create-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) setStaffCreateOpen(false);
      }}
    >
      <section
        className="create-modal is-staff"
        role="dialog"
        aria-modal="true"
        aria-labelledby="staff-create-modal-title"
      >
        <header className="create-modal-head">
          <div className="create-modal-heading">
            <p className="eyebrow">QUẢN TRỊ HỆ THỐNG</p>
            <h2 id="staff-create-modal-title">Cấp tài khoản nhân sự</h2>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Đóng hộp thoại cấp tài khoản"
            disabled={busy}
            onClick={() => setStaffCreateOpen(false)}
          >
            <LuX aria-hidden="true" />
          </button>
        </header>
        <div className="create-modal-body">
          <form className="form-grid staff-modal-form" onSubmit={(event) => void createStaffAccount(event)}>
            <label>
              Vai trò
              <DropdownSelect
                portal
                className="staff-role-select"
                name="role"
                value={staffRole}
                onChange={(value) => setStaffRole(value as User['role'])}
                options={[
                  { value: 'ADMIN', label: 'Quản trị viên' },
                  { value: 'COUNCIL', label: 'Hội đồng' },
                  { value: 'PROCTOR', label: 'Giám thị' },
                ]}
                placeholder="Chọn vai trò"
                ariaLabel="Vai trò tài khoản"
                required
              />
            </label>
            <label>
              Họ và tên
              <input name="fullName" required minLength={2} maxLength={160} placeholder="Nguyễn Văn A" autoFocus />
            </label>
            <label>
              Email
              <input name="email" type="email" required maxLength={254} placeholder="ten@donvi.edu.vn" />
            </label>
            <label>
              Mật khẩu tạm
              <span className="student-password-field">
                <input
                  name="password"
                  type={staffPasswordVisible ? 'text' : 'password'}
                  required
                  minLength={12}
                  maxLength={256}
                  autoComplete="new-password"
                  placeholder="Ít nhất 12 ký tự"
                />
                <button
                  className="student-password-toggle"
                  type="button"
                  aria-label={staffPasswordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  onClick={() => setStaffPasswordVisible((visible) => !visible)}
                >
                  {staffPasswordVisible ? <LuEyeOff aria-hidden="true" /> : <LuEye aria-hidden="true" />}
                </button>
              </span>
            </label>
            <div className="student-form-footer">
              <p className="student-form-hint">
                <LuShieldCheck aria-hidden="true" />
                Mật khẩu tạm ≥ 12 ký tự · nhân sự đăng nhập bằng email.
              </p>
              <div className="student-actions">
                <button
                  className="button secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => setStaffCreateOpen(false)}
                >
                  Hủy
                </button>
                <button className="button primary" disabled={busy}>
                  <LuPlus aria-hidden="true" />
                  {busy ? 'Đang tạo…' : 'Tạo tài khoản'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
