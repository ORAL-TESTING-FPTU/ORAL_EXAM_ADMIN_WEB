import { FormEvent, useState } from 'react';
import { type User, roleLabel } from './models';
import { request } from './api';
import { type DashboardState } from './useDashboard';

export function useStaff(dashboard: DashboardState) {
  const { setActiveTab, user, staffAccounts, setStaffAccounts, setStaffCreateOpen, perform } = dashboard;
  const [staffRole, setStaffRole] = useState<User['role']>('PROCTOR');
  const [staffSearch, setStaffSearch] = useState('');
  const [savingStaffRoleId, setSavingStaffRoleId] = useState('');
  const [staffPasswordVisible, setStaffPasswordVisible] = useState(false);
  async function createStaffAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const created = await perform(
      () =>
        request('/api/v1/admin/accounts', {
          method: 'POST',
          body: JSON.stringify({
            role: data.get('role'),
            fullName: data.get('fullName'),
            email: data.get('email'),
            password: data.get('password'),
          }),
        }),
      'Đã tạo tài khoản nhân sự.',
    );
    if (created) {
      form.reset();
      setStaffRole('PROCTOR');
      setStaffCreateOpen(false);
      setStaffPasswordVisible(false);
    }
  }

  async function updateStaffRole(account: User, role: User['role']) {
    if (role === account.role) return;
    setSavingStaffRoleId(account.id);
    const updated = await perform(
      () =>
        request<{ user: User }>(`/api/v1/admin/accounts/${account.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ role }),
        }),
      `Đã cập nhật vai trò của ${account.fullName}.`,
    );
    if (updated) {
      setStaffAccounts((current) => current.map((item) => (item.id === account.id ? { ...item, role } : item)));
      if (account.id === user?.id && role !== 'ADMIN') setActiveTab('overview');
    }
    setSavingStaffRoleId('');
  }

  const normalizedStaffSearch = staffSearch.trim().toLocaleLowerCase('vi');
  const filteredStaffAccounts = staffAccounts.filter((account) =>
    [account.fullName, account.email, roleLabel(account.role)].some((value) =>
      value.toLocaleLowerCase('vi').includes(normalizedStaffSearch),
    ),
  );

  return {
    staffRole,
    setStaffRole,
    staffSearch,
    setStaffSearch,
    savingStaffRoleId,
    staffPasswordVisible,
    setStaffPasswordVisible,
    createStaffAccount,
    updateStaffRole,
    filteredStaffAccounts,
  };
}
