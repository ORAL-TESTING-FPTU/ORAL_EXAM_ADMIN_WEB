export type ExamWave = {
  id: string; termId: string; code: string; name: string;
  startsAt: string; endsAt: string; sortOrder: number; sessionCount: number; slotCount?: number;
  studentCount?: number; roomCount?: number; subjectCount?: number;
  closedAt?: string | null;
};

export type ExamSlot = {
  id: string; waveId: string; examDate: string; slotNo: number; startsAt: string; endsAt: string;
};

export type ExamTerm = {
  id: string; code: string; season: 'SP' | 'SU' | 'FA' | null; year: number; name: string;
  startsAt: string; endsAt: string; sessionCount: number; waves: ExamWave[];
  closedAt?: string | null;
  archivedAt?: string | null;
};

export const TERM_CODE_MAX_LENGTH = 24;
export const TERM_CODE_PATTERN = '[A-Z0-9]+(?:\\x2D[A-Z0-9]+)*';
export const TERM_CODE_HINT = '2–24 ký tự. Dùng chữ in hoa, số và dấu gạch ngang giữa các nhóm, ví dụ SP28 hoặc DEMO-2028.';
export type WaveState = 'open' | 'upcoming' | 'closed';
export function waveState(wave: { startsAt: string; endsAt: string; closedAt?: string | null }, now = Date.now()): WaveState {
  if (wave.closedAt) return 'closed';
  if (now < new Date(wave.startsAt).getTime()) return 'upcoming';
  if (now >= new Date(wave.endsAt).getTime()) return 'closed';
  return 'open';
}
export const termState = waveState;
export const WAVE_STATE_LABELS: Record<WaveState, string> = { open: 'Đang mở', upcoming: 'Sắp diễn ra', closed: 'Đã đóng' };

export function currentTerm(terms: ExamTerm[], now = Date.now()): ExamTerm | null {
  return terms.find((term) => termState(term, now) === 'open') ?? null;
}
export function nextTerm(terms: ExamTerm[], now = Date.now()): ExamTerm | null {
  return terms.filter((term) => termState(term, now) === 'upcoming').sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())[0] ?? null;
}

const dayFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });
const dayYearFmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
export function windowLabel(startsAt: string, endsAt: string) {
  return `${dayFmt.format(new Date(startsAt))} – ${dayYearFmt.format(new Date(endsAt))}`;
}

export function defaultTermDates(season: string, year: number): { startsAt: string; endsAt: string } {
  const ranges: Record<string, [string, string]> = {
    SP: [`${year}-01-05`, `${year}-04-25`],
    SU: [`${year}-05-04`, `${year}-08-22`],
    FA: [`${year}-09-07`, `${year}-12-26`],
  };
  const [start, end] = ranges[season] ?? ranges.FA;
  return { startsAt: start, endsAt: end };
}

const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';

export async function calendarRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, { credentials: 'include', cache: 'no-store', ...init });
  if (response.status === 401) {
    window.location.assign('/login');
    throw new Error('Phiên đăng nhập đã hết hạn.');
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = typeof body?.error === 'string' ? body.error : '';
    const messages: Record<string, string> = {
      TERM_ALREADY_EXISTS: 'Mã kỳ thi đã tồn tại.',
      INVALID_TERM_CODE: TERM_CODE_HINT,
      TERM_CLOSED: 'Kỳ thi đã đóng.',
      TERM_ARCHIVED: 'Kỳ thi đã lưu trữ.',
      TERM_WINDOW_CONFLICTS_WITH_WAVES: 'Khoảng ngày mới phải bao trọn các đợt thi trong kỳ.',
      WAVE_OUTSIDE_TERM_WINDOW: 'Thời gian đợt thi phải nằm trong kỳ.',
      PARTICIPATION_CHANGED: 'Trạng thái lượt thi vừa thay đổi. Hãy thử lại.',
      WAVE_CODE_ALREADY_EXISTS: 'Mã đợt đã tồn tại trong kỳ.',
      WAVE_DURATION_MISMATCH: 'Mã B3W, B5W hoặc B10W phải có khung ngày đúng 3, 5 hoặc 10 tuần.',
      TERM_IN_USE: 'Kỳ đang có ca thi.',
      WAVE_IN_USE: 'Đợt đang có ca thi nên không thể xóa.',
      TERM_WINDOW_CONFLICTS_WITH_SESSIONS: 'Khung kỳ mới sẽ làm phiên chưa kết thúc nằm ngoài kỳ.',
      WAVE_WINDOW_CONFLICTS_WITH_SESSIONS: 'Khung đợt mới sẽ làm ca nháp, đã lên lịch hoặc đang thi nằm ngoài đợt.',
      TERM_NOT_FOUND: 'Không tìm thấy kỳ học.',
      WAVE_NOT_FOUND: 'Không tìm thấy đợt thi.',
      SLOT_NOT_FOUND: 'Không tìm thấy ca thi.',
      SLOT_ALREADY_EXISTS: 'Số ca này đã được dùng trong ngày ở đợt thi.',
      SLOT_IN_USE: 'Ca đã được dùng để xếp phiên nên không thể sửa hoặc xóa.',
      SLOT_OUTSIDE_WAVE_WINDOW: 'Khung ca phải nằm trong thời gian của đợt thi.',
      SLOT_TIME_MUST_MATCH_EXAM_DATE: 'Giờ bắt đầu và kết thúc phải thuộc đúng ngày thi đã chọn.',
      SUBJECT_CODE_ALREADY_EXISTS: 'Mã môn đã tồn tại.',
      EXAM_BANK_COMPONENT_INVALID: 'Phần thi không khớp cấu hình môn.',
      EXAM_BANK_NO_PLANNABLE_SLOTS: 'Chưa có ca nháp hoặc đã lên lịch để chia thêm đề.',
      EXAM_BANK_NOT_ENOUGH_FOR_SLOTS: `Còn ${body.available ?? 0} đề, cần ít nhất ${body.required ?? 0} đề khác nhau để chia cho các ca.`,
      EXAM_BANK_SUBJECT_MISMATCH: 'Mã môn của đề OralBank không khớp môn đã chọn.',
      EXAM_BANK_ALREADY_ISSUED: 'Đề này đã cấp cho ca thi. Hãy tải lại kho và chọn mã đề khác.',
      EXAM_BANK_REVISION_OUTDATED: 'Kho đã có phiên bản mới hơn của đề này.',
      EXAM_PACKAGE_INVALID: 'Đề chưa có đầy đủ phần thi, mục hoặc câu hỏi.',
      EXAM_SOURCE_UNAVAILABLE: 'OralBank chưa thể xử lý yêu cầu. Vui lòng thử lại sau.',
      EXAM_SOURCE_INVALID_REQUEST: 'Mã nguồn đề không hợp lệ. Hãy sao chép Source ID từ OralBank.',
      EXAM_SOURCE_ID_MISMATCH: 'Mã trong gói đề không khớp. Kiểm tra Source ID từ OralBank.',
      EXAM_SOURCE_NOT_AVAILABLE: 'Không tìm thấy đề đã duyệt theo mã nguồn này trong OralBank.',
      EXAM_SOURCE_INSUFFICIENT_SCOPE: 'Kết nối OralBank chưa có quyền đọc đề của môn này.',
      EXAM_SOURCE_UNREACHABLE: 'Chưa kết nối được OralBank. Hãy thử lại.',
      EXAM_SOURCE_TIMEOUT: 'OralBank phản hồi quá lâu. Hãy thử lại.',
      SUBJECT_NAME_INVALID: 'Tên môn thi cần ít nhất 2 ký tự.',
      SUBJECT_IN_USE: 'Môn đang được sử dụng trong kỳ hoặc đợt thi nên không thể xóa.',
      TERM_SUBJECT_IN_USE: 'Hãy gỡ môn khỏi các đợt trong kỳ trước.',
      SUBJECT_NOT_IN_TERM: 'Hãy thêm môn vào kỳ thi trước khi gán vào đợt.',
      SUBJECT_COMPONENTS_IN_USE: 'Môn đang có phiên nháp, đã lên lịch hoặc đang thi. Hãy xử lý các phiên này trước khi đổi phần thi hoặc thời lượng.',
      SUBJECT_LEGACY_IN_USE: 'Mã hoặc tên môn đang được dùng trong ca thi cũ nên không thể đổi.',
      SUBJECT_NOT_FOUND: 'Không tìm thấy môn đang hoạt động.',
      SUBJECT_ALREADY_IN_WAVE: 'Môn đã có trong đợt này.',
      WAVE_SUBJECT_IN_USE: 'Môn đã được dùng trong ca thi, không thể gỡ khỏi đợt.',
      ROOM_CODE_ALREADY_EXISTS: 'Mã phòng đã tồn tại.',
      ROOM_NAME_INVALID: 'Nhập tên phòng thi.',
      ROOM_IN_USE: 'Phòng thi đang được gắn vào đợt nên không thể xóa.',
      ROOM_LEGACY_IN_USE: 'Mã hoặc tên phòng đang được dùng trong ca thi cũ nên không thể đổi.',
      ROOM_NOT_FOUND: 'Không tìm thấy phòng đang hoạt động.',
      ROOM_ALREADY_IN_WAVE: 'Phòng đã có trong đợt này.',
      WAVE_ROOM_IN_USE: 'Phòng đã được dùng trong ca thi, không thể gỡ khỏi đợt.',
      ACTIVE_STUDENT_NOT_FOUND: 'Không tìm thấy tài khoản sinh viên đang hoạt động.',
      STUDENT_ALREADY_IN_WAVE: 'Sinh viên đã có trong đợt này.',
      WAVE_STUDENT_IN_USE: 'Sinh viên đã được xếp vào phiên trong đợt, không thể gỡ khỏi danh sách.',
      STUDENTS_NOT_IN_WAVE: 'Một số sinh viên chưa được thêm vào danh sách chung của đợt.',
      ACTIVE_STUDENTS_NOT_FOUND: 'Một số mã sinh viên không tồn tại hoặc tài khoản đã ngừng hoạt động.',
      WAVE_SUBJECT_STUDENT_IN_USE: 'Sinh viên đã được xếp vào phiên của môn này, không thể gỡ khỏi môn.',
      WAVE_SUBJECT_STUDENT_NOT_FOUND: 'Không tìm thấy sinh viên trong danh sách môn của đợt.',
      STUDENT_NOT_ASSIGNED_TO_SUBJECT: 'Sinh viên chưa được gán vào môn thi này.',
      SUBJECT_HAS_EXISTING_SESSIONS: 'Môn này đã có phiên thi. Hãy kiểm tra phiên hiện có trước khi tạo thêm.',
      ALLOCATION_PLAN_STALE: 'Lịch hoặc danh sách sinh viên đã thay đổi. Hãy tính lại phương án rồi xác nhận lại.',
      NO_ALLOCATABLE_STUDENTS: 'Không có sinh viên nào có thể xếp trong phương án hiện tại.',
      SESSION_ALLOCATOR_UNAVAILABLE: 'Dịch vụ tối ưu lịch thi đang không khả dụng. Hãy thử lại sau.',
      SESSION_ALLOCATOR_NO_SOLUTION: 'Solver chưa tìm được phương án khả thi trong thời gian cho phép.',
      SESSION_ALLOCATOR_INVALID_RESPONSE: 'Dịch vụ tối ưu trả về phương án không hợp lệ. Hãy tính lại hoặc báo quản trị hệ thống.',
      WAVE_ALLOCATION_INPUT_TOO_LARGE: 'Đợt thi vượt giới hạn dữ liệu. Hãy thu hẹp phạm vi xếp thi.',
      WAVE_ALLOCATION_INPUT_REJECTED: 'Kiểm tra số lượng đăng ký, phòng và khung ca của đợt thi.',
      INVALID_WAVE_ALLOCATION: 'Phương án chưa qua kiểm tra lịch phòng và sinh viên. Hãy tính lại.',
      INVALID_ALLOCATION_PLACEMENTS: 'Phương án gửi lên không hợp lệ. Hãy tính lại trước khi tạo phiên.',
      TERM_WAVE_MISMATCH: 'Đợt thi không thuộc kỳ đã chọn.',
      SESSION_OR_EXAM_CODE_ALREADY_EXISTS: 'Session code or exam code is already in use.',
      INVALID_EXAM_CODE_FORMAT: 'Use TERM_WAVE_YYYYDDMM, with _001 for another session on the same day.',
      EXAM_CODE_PLACEMENT_MISMATCH: 'Exam code must start with the selected term and wave codes.',
      EXAM_CODE_DATE_MISMATCH: 'The date in the exam code must match the session date.',
      SESSION_CODE_ALREADY_EXISTS: 'Mã ca bị trùng với ca hiện có.',
      INVALID_TIME_RANGE: 'Khoảng thời gian không hợp lệ.',
      FORBIDDEN: 'Chỉ Hội đồng thi hoặc Quản trị viên được thao tác.',
    };
    const base = messages[code] ?? `Thao tác thất bại (HTTP ${response.status}).`;
    const conflicts = Array.isArray(body?.codes) ? ` (${body.codes.join(', ')})` : Array.isArray(body?.sessions) ? ` (${body.sessions.map((session: { code?: string }) => session.code).filter(Boolean).join(', ')})` : '';
    throw new Error(base + conflicts);
  }
  return body as T;
}
