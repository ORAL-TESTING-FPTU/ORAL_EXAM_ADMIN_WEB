import { type WorkspaceTab } from '@/components/WorkspaceSidebar';

export const tabMeta: Record<WorkspaceTab, { label: string; description: string }> = {
  overview: { label: 'Tổng quan', description: 'Tóm tắt tình hình các ca thi.' },
  sessions: { label: 'Phiên thi', description: 'Theo dõi lịch, phòng, thí sinh và tiến độ từng phiên thi.' },
  'create-session': { label: 'Tạo phiên thi', description: 'Tạo phiên thi theo kỳ học và đợt thi đã cấu hình.' },
  subjects: { label: 'Môn thi', description: 'Quản lý danh mục môn thi dùng chung cho các kỳ.' },
  rooms: { label: 'Phòng thi', description: 'Quản lý phòng và sức chứa dùng chung cho các đợt thi.' },
  'exam-terms': {
    label: 'Kỳ thi',
    description: 'Tổ chức kỳ học SP / SU / FA và các đợt B3W, B5W, B10W theo lịch FPTU.',
  },
  proctors: { label: 'Tài khoản nhân sự', description: 'Tạo tài khoản Admin, Hội đồng và Giám thị.' },
  students: { label: 'Tài khoản sinh viên', description: 'Quản lý tài khoản dự thi.' },
  activity: { label: 'Nhật ký sinh viên', description: 'Thao tác của sinh viên trong ca thi, theo dõi theo từng bài.' },
  'system-logs': {
    label: 'Nhật ký hệ thống',
    description: 'Thao tác quản trị và sự kiện hệ thống, tách biệt với nhật ký sinh viên.',
  },
  submissions: { label: 'Bài làm', description: 'Tra cứu câu trả lời và kết quả chấm của thí sinh.' },
  'recording-ops': { label: 'Vận hành audio', description: 'Theo dõi và xử lý queue xác minh bản ghi.' },
  'api-tokens': { label: 'Quản lý token API', description: 'Quản lý quyền truy cập của hệ thống tích hợp.' },
  'system-admin': { label: 'Quản trị hệ thống', description: 'Sức khỏe dịch vụ, lưu trữ MinIO và tra cứu CSDL.' },
};
