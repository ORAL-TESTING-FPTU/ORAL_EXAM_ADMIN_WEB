'use client';

import { LuUserRound } from 'react-icons/lu';
import DropdownSelect from './DropdownSelect';
import type { Student } from './StudentDirectory';

type StudentComboboxProps = {
  students: Student[];
  value: string;
  onChange: (studentId: string) => void;
};

export default function StudentCombobox({ students, value, onChange }: StudentComboboxProps) {
  return <DropdownSelect
    name="studentId"
    value={value}
    onChange={onChange}
    options={students.map((student) => ({
      value: student.id,
      label: student.username ?? student.fullName,
      secondaryLabel: student.username ? student.fullName : undefined,
      optionTitle: student.fullName,
      optionDescription: student.username ?? undefined,
      searchText: `${student.username ?? ''} ${student.fullName}`,
      leading: <LuUserRound aria-hidden="true" />,
    }))}
    placeholder="Chọn tài khoản sinh viên"
    ariaLabel="Chọn sinh viên"
    required
    searchable
    portal
    searchPlaceholder="Tìm theo tên hoặc MSSV..."
    emptyMessage={students.length ? 'Không tìm thấy sinh viên phù hợp.' : 'Không còn sinh viên có thể thêm vào ca này.'}
  />;
}
