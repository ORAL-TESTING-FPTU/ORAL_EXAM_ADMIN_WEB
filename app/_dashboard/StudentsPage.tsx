import StudentDirectory, { type Student, type StudentChanges } from '@/components/StudentDirectory';
import { hasPermission } from '@/utils/permissions';
import { request } from './api';
import { type Dashboard } from './useDashboard';

export function StudentsPage({ dashboard }: { dashboard: Dashboard }) {
  const { user, staffAccounts, students, busy, load, perform } = dashboard;
  function saveStudent(id: string | null, changes: StudentChanges) {
    if (!hasPermission(user?.role, 'manageAccounts')) return Promise.resolve(false);
    return perform(
      () =>
        request(id ? `/api/v1/students/${id}` : '/api/v1/students', {
          method: id ? 'PATCH' : 'POST',
          body: JSON.stringify(changes),
        }),
      id ? 'Đã lưu tài khoản sinh viên.' : 'Đã tạo tài khoản sinh viên.',
    );
  }

  function setStudentActive(student: Student, isActive: boolean) {
    if (!hasPermission(user?.role, 'manageAccounts')) return Promise.resolve(false);
    return perform(
      () =>
        request(
          `/api/v1/students/${student.id}`,
          isActive ? { method: 'PATCH', body: JSON.stringify({ isActive }) } : { method: 'DELETE' },
        ),
      isActive ? 'Đã kích hoạt lại tài khoản sinh viên.' : 'Đã vô hiệu hóa tài khoản sinh viên.',
    );
  }

  return (
    <StudentDirectory
      students={students}
      existingEmails={staffAccounts.map(({ email }) => email)}
      busy={busy}
      onSave={saveStudent}
      onSetActive={setStudentActive}
      onImportCreate={(payload) => request('/api/v1/students', { method: 'POST', body: JSON.stringify(payload) })}
      onImportComplete={load}
    />
  );
}
