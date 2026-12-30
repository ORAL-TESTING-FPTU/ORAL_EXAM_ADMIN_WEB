export const activityActionLabels: Record<string, string> = {
  STUDENT_LOGIN: 'Đăng nhập',
  EXAM_LIST_VIEWED: 'Mở danh sách ca',
  EXAM_STARTED: 'Bắt đầu bài thi',
  EXAM_PACKAGE_LOADED: 'Tải đề thi',
  EXAM_OPENED: 'Mở bài thi',
  MIC_CHECK_PASSED: 'Kiểm tra micro',
  SECTION_STARTED: 'Bắt đầu phần thi',
  QUESTION_STARTED: 'Mở câu hỏi',
  ANSWER_STARTED: 'Bắt đầu trả lời',
  RECORDING_STARTED: 'Bắt đầu ghi âm',
  RECORDING_SAVED_LOCAL: 'Lưu bản ghi trên máy',
  RECORDING_FAILED: 'Ghi âm thất bại',
  CLOCK_CHANGE_DETECTED: 'Thay đổi giờ máy · cần đối chiếu audio',
  EXAM_FINISHED_CLIENT: 'Kết thúc trên máy sinh viên',
  EXAM_REENTRY_APPROVED: 'Duyệt cho vào lại bài thi',
  EXAMINER_FLAG: 'Giám khảo tự động yêu cầu kiểm tra',
  WINDOW_FOCUS_LOST: 'Thoát màn hình thi (mất focus)',
  WINDOW_FOCUS_RESTORED: 'Quay lại màn hình thi',
  BLOCKED_KEY_COMBINATION: 'Phím/tổ hợp phím bị chặn',
  EXAM_CLOSE_ATTEMPTED: 'Cố gắng đóng ứng dụng thi',
  CONCURRENT_LOGIN_BLOCKED: 'Cố đăng nhập trên thiết bị thứ 2 khi đang thi',
  EXAM_LOCKED_BY_PROCTOR: 'Giám thị khóa bài thi',
  EXAM_UNLOCKED_BY_PROCTOR: 'Giám thị mở khóa bài thi',
};
export const blockedKeyLabels: Record<string, string> = {
  ALT_TAB: 'Alt+Tab',
  WIN_KEY: 'Phím Windows',
  ALT_F4: 'Alt+F4',
  ALT_ESC: 'Alt+Esc',
  CTRL_ESC: 'Ctrl+Esc',
  CTRL_SHIFT_ESC: 'Ctrl+Shift+Esc',
  F11: 'F11',
  F12: 'F12',
  PRINT_SCREEN: 'Print Screen',
  ALT_SPACE: 'Alt+Space',
};
export const securityWarningActions = new Set([
  'WINDOW_FOCUS_LOST',
  'BLOCKED_KEY_COMBINATION',
  'EXAM_CLOSE_ATTEMPTED',
  'CONCURRENT_LOGIN_BLOCKED',
]);
export const ACTIVITY_FEED_PAGE_SIZE = 20;
export const violationLogActions = new Set([...securityWarningActions, 'CLOCK_CHANGE_DETECTED', 'EXAMINER_FLAG']);
export const activityDetailLabel = (detail: string) => blockedKeyLabels[detail] ?? detail;
