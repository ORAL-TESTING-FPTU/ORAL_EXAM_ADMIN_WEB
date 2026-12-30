export const API = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:8080';
export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isExamSourceRequest = path.endsWith('/exam-package/import');
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      ...init,
      credentials: 'include',
      cache: 'no-store',
      headers: { ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers },
    });
  } catch (cause) {
    if (path === '/api/v1/auth/me') window.location.replace('/login');
    if (isExamSourceRequest)
      throw new Error('Không nhận được phản hồi từ máy chủ quản lý thi. Hãy thử lại hoặc báo quản trị viên.', {
        cause,
      });
    throw cause;
  }
  if (response.status === 401) {
    window.location.assign('/login');
    throw new Error('Phiên đăng nhập đã hết hạn.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const code = typeof body?.error === 'string' ? body.error : '';
    const errors: Record<string, string> = {
      EMAIL_ALREADY_EXISTS: 'Email này đã có tài khoản.',
      SESSION_CODE_ALREADY_EXISTS: 'Mã ca thi đã tồn tại.',
      LAST_ACTIVE_ADMIN_REQUIRED: 'Phải giữ lại ít nhất một quản trị viên đang hoạt động.',
      CANDIDATE_ALREADY_IN_SESSION: 'Mã thí sinh đã có trong ca.',
      INVALID_STATUS_TRANSITION: 'Không thể chuyển trạng thái theo bước này.',
      SESSION_IS_LOCKED: 'Ca thi đã bắt đầu hoặc kết thúc, không thể sửa thông tin.',
      STUDENT_IDENTIFIER_ALREADY_EXISTS: 'Tài khoản trường hoặc email liên hệ đã tồn tại.',
      STUDENT_NOT_FOUND: 'Không tìm thấy tài khoản sinh viên phù hợp.',
      STUDENT_ALREADY_IN_SESSION: 'Tài khoản sinh viên đã được gắn với ca này.',
      STUDENT_NOT_IN_WAVE: 'Sinh viên chưa được thêm vào danh sách của đợt thi.',
      SESSION_REQUIRES_PROCTOR: 'Phân công ít nhất một giám thị trước khi mở phiên.',
      SESSION_REQUIRES_CANDIDATE: 'Thêm ít nhất một thí sinh vào ca trước khi bắt đầu.',
      EXAM_PACKAGE_NOT_IMPORTED: 'Nạp đề thi hợp lệ trước khi mở phiên.',
      TERM_CLOSED: 'Kỳ thi đã đóng.',
      EXAM_BANK_NO_UNUSED_FORM: 'Kho đề môn này đã hết đề chưa dùng cho phần thi này. Hãy nhập thêm đề đã duyệt.',
      EXAM_BANK_SLOT_NOT_PLANNED: 'Ca này chưa có nhóm đề. Mở kho đề của môn và chọn Chia đề theo ca.',
      EXAM_BANK_EMPTY_ROSTER: 'Phiên chưa có danh sách sinh viên để phát đề.',
      EXAM_BANK_MANAGED_SESSION: 'Phiên này tự lấy đề từ kho của môn khi mở.',
      EXAM_PACKAGE_INVALID: 'Gói đề không hợp lệ hoặc chưa có câu hỏi để thi.',
      PROCTOR_NOT_REGISTERED_FOR_SLOT: 'Giám thị chưa đăng ký ca này.',
      PROCTOR_HAS_OVERLAPPING_SESSION: 'Giám thị đã được xếp vào phiên khác bị trùng giờ.',
      SLOT_WAVE_MISMATCH: 'Khung ca không thuộc đợt đã chọn.',
      EXAM_PART_CONFLICT: 'Sinh viên đã được xếp phần thi này hoặc lịch PE và FE không đúng quy định của môn.',
      EXAM_COMPONENT_MISMATCH: 'Hãy chọn đúng phần thi và ca có thời lượng khớp với phần thi.',
      SUBJECT_NOT_IN_WAVE: 'Môn thi chưa được đăng ký trong đợt.',
      ROOM_NOT_IN_WAVE: 'Phòng thi chưa được đăng ký trong đợt.',
      SESSION_SLOT_TIME_MISMATCH: 'Thời gian phiên phải trùng khung ca đã chọn.',
      SESSION_RESOURCES_REQUIRED: 'Chọn ca, môn và phòng đã đăng ký trong đợt.',
      CANDIDATE_ALREADY_LINKED: 'Thí sinh đã có tài khoản được gắn.',
      INVALID_FULL_NAME: 'Họ và tên phải có ít nhất 2 ký tự.',
      INVALID_TIME_RANGE: 'Thời gian kết thúc phải sau thời gian bắt đầu.',
      SESSION_DURATION_OUT_OF_RANGE: 'Thời lượng ca phải từ 15 phút đến 8 giờ.',
      SESSION_OUTSIDE_TERM_WINDOW: 'Toàn bộ ca thi phải nằm trong khung thời gian của kỳ.',
      SESSION_OUTSIDE_WAVE_WINDOW: 'Toàn bộ ca thi phải nằm trong khung thời gian của đợt.',
      SESSION_START_TOO_EARLY: 'Chưa đến giờ bắt đầu ca thi đã lên lịch.',
      SESSION_WINDOW_ENDED: 'Đã qua giờ kết thúc; không thể bắt đầu ca thi.',
      EXAM_SESSION_NOT_STARTED: 'Chưa đến giờ sinh viên được vào ca thi.',
      EXAM_SESSION_ENDED: 'Đã qua giờ kết thúc ca thi.',
      EXAM_SESSION_NOT_OPEN: 'Ca thi chưa được hội đồng mở.',
      EXAM_SESSION_INVALID_SCHEDULE: 'Lịch ca thi không hợp lệ; liên hệ hội đồng điều chỉnh.',
      STUDENT_HAS_OVERLAPPING_SESSION: 'Sinh viên đã được gán vào ca khác bị trùng giờ.',
      ATTENDANCE_CHANGED: 'Điểm danh đã thay đổi. Hãy làm mới danh sách và kiểm tra lại.',
      ATTENDANCE_CANNOT_CHANGE_AFTER_START: 'Không thể sửa điểm danh khi lượt thi đã bắt đầu hoặc đã kết thúc.',
      SESSION_CHANGED: 'Trạng thái ca thi vừa thay đổi. Hãy làm mới dữ liệu.',
      SESSION_NOT_IN_PROGRESS: 'Ca thi hiện không còn diễn ra.',
      CANDIDATE_NOT_FOUND: 'Không tìm thấy thí sinh trong ca thi.',
      CANDIDATE_NOT_LINKED: 'Thí sinh chưa được gắn với tài khoản sinh viên.',
      EXAM_NOT_STARTED: 'Sinh viên chưa bắt đầu bài thi.',
      SUBMISSION_ALREADY_SUBMITTED: 'Bài thi đã có biên nhận và không thể vào lại.',
      REENTRY_REASON_REQUIRED: 'Vui lòng nhập lý do duyệt vào lại.',
      CANDIDATE_ALREADY_LOCKED: 'Máy thi của thí sinh này đã bị khóa.',
      CANDIDATE_NOT_LOCKED: 'Máy thi của thí sinh này chưa bị khóa.',
      EXAM_LOCK_NOT_ALLOWED: 'Không thể khóa/mở khóa máy thi ở trạng thái hiện tại của bài thi.',
      SESSION_NOT_FOUND: 'Không tìm thấy ca thi. Hãy làm mới dữ liệu.',
      FORM_SOURCE_ID_REQUIRED: 'Vui lòng nhập và lưu mã nguồn đề trước khi tải.',
      FORM_SOURCE_ID_CHANGED: 'Mã nguồn đề đã thay đổi trong lúc tải. Hãy làm mới dữ liệu và thử lại.',
      EXAM_SOURCE_NOT_AVAILABLE:
        'Kho đề không cung cấp đề theo mã này. Hãy kiểm tra mã nguồn, bản duyệt và quyền truy cập môn của API client.',
      EXAM_SOURCE_INVALID_TOKEN:
        'Kho đề từ chối thông tin xác thực của API client. Hãy báo quản trị viên kiểm tra cấu hình kết nối.',
      EXAM_SOURCE_INSUFFICIENT_SCOPE:
        'API client chưa có quyền xuất đề JSON (exam:export:json). Hãy liên hệ quản trị viên kho đề.',
      EXAM_SOURCE_RATE_LIMITED: 'Kho đề đang giới hạn số lượt tải. Hãy đợi rồi thử lại.',
      EXAM_SOURCE_INVALID_RESPONSE: 'Kho đề trả về phản hồi sai định dạng. Hãy báo quản trị viên kho đề.',
      EXAM_SOURCE_INVALID_PACKAGE: 'Kho đề trả về gói đề không hợp lệ. Hãy báo quản trị viên kho đề.',
      EXAM_SOURCE_INCLUDED_SENSITIVE_DATA: 'Gói đề bị chặn vì chứa dữ liệu nhạy cảm. Hãy báo quản trị viên kho đề.',
      EXAM_SOURCE_ID_MISMATCH: 'Mã nguồn trong gói đề không khớp với mã yêu cầu. Hãy báo quản trị viên kho đề.',
      EXAM_SOURCE_MANIFEST_MISMATCH:
        'Thông tin môn hoặc mã đề trong gói tải về không khớp. Hãy báo quản trị viên kho đề.',
      EXAM_SOURCE_UNAVAILABLE: 'Kho đề chưa thể xử lý yêu cầu. Hãy thử lại hoặc báo quản trị viên kho đề.',
      LATEST_EXAM_UNAVAILABLE:
        'Chưa xác nhận được bản đề mới nhất từ kho. Ca vẫn chưa bắt đầu; hãy kiểm tra kết nối rồi thử lại.',
      EXAM_SOURCE_UNREACHABLE: 'Không kết nối được đến kho đề.',
      EXAM_SOURCE_TIMEOUT: 'Kho đề phản hồi quá lâu.',
      EXAM_SOURCE_INVALID_REQUEST: 'Kho đề từ chối mã nguồn đề. Hãy kiểm tra lại mã.',
      EXAM_IMPORT_NOT_CONFIGURED: 'Máy chủ chưa được cấu hình kết nối kho đề. Hãy báo quản trị viên.',
      EXAM_IMPORT_REQUIRES_HTTPS: 'Kết nối đến kho đề yêu cầu HTTPS. Hãy báo quản trị viên kiểm tra cấu hình.',
      EXAM_PACKAGE_TOO_LARGE: 'Gói đề vượt quá dung lượng cho phép. Hãy báo quản trị viên kho đề.',
      EXAM_CHECKSUM_MISMATCH: 'Mã kiểm tra của gói đề không khớp. Hãy báo quản trị viên kho đề.',
      EXAM_REVISION_MISMATCH: 'Thông tin phiên bản của gói đề không khớp. Hãy báo quản trị viên kho đề.',
      EXAM_MATCHING_KEY_MISMATCH: 'Mã đối chiếu của API client không khớp với cấu hình kho đề. Hãy báo quản trị viên.',
      FORBIDDEN: 'Tài khoản không có quyền thực hiện thao tác này.',
    };
    if (Object.hasOwn(errors, code)) throw new Error(errors[code]);
    if (isExamSourceRequest && response.status >= 500) {
      throw new Error(
        `Máy chủ chưa xử lý được yêu cầu tải đề (HTTP ${response.status}). Hãy thử lại hoặc báo quản trị viên.`,
      );
    }
    throw new Error(code || `Yêu cầu thất bại (HTTP ${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}
