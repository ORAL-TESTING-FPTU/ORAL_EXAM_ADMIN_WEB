# Module A — Tổ chức thi

Người A phụ trách dữ liệu, API và màn hình quản lý từ kỳ thi đến danh sách thí sinh trong phiên. Bàn giao cho Module B qua `sessionCandidateId` và thông tin điều kiện dự thi.

[Kiến trúc dữ liệu](database-architecture.md) · [Task của người B](module-b-exam-submissions.md)

## Phase 0 — Hợp đồng và dữ liệu mẫu

- [x] **A01. Chốt giao diện tra cứu lượt dự thi với B.** Chốt hợp đồng ở mục “Hợp đồng A01” bên dưới; API mới dùng `sessionCandidateId`, các route `sessionId` cũ được giữ tương thích.
- [x] **A02. Bàn giao fixture B3W.** Fixture JSON cố định ID và khung giờ tại [`docs/fixtures/module-a-b3w.json`](fixtures/module-a-b3w.json); đợt có cửa sổ ba tuần với ca số 2 lặp lại theo ngày, hai phiên đồng thời ở P.301/P.302, hai sinh viên trong đợt và một sinh viên ngoài đợt. Mã B3W/B5W/B10W biểu thị cửa sổ 3/5/10 tuần.
- [x] **A03. Tạo điểm tích hợp.** Backend dùng `src/exam-sessions.mjs` và `src/exam-terms.mjs`, đăng ký ở `src/server.mjs`; UI tích hợp trong `app/page.tsx` và `components/WorkspaceSidebar.tsx`. Migration A thêm sau `031-daily-exam-codes.sql`; migration nền tạo slot/lượt của A phải chạy trước migration B tham chiếu lượt.

## Phase 1 — Lịch thi và phân công

- [x] **A04. Quản lý kỳ, đợt và ca.** Đã có bảng `exam_slots` với khóa `(wave_id, exam_date, slot_no)`, backfill ca từ phiên cũ và liên kết tùy chọn `exam_sessions.slot_id`. API và màn hình quản lý cho phép tạo/sửa/xóa ca theo ngày trong đợt; mặc định 2 giờ và chặn giờ ngoài đợt. Tạo hàng loạt cảnh báo và khóa tạo nếu ngày được chọn thiếu số slot yêu cầu. B3W có thể dùng lại ca 1–5 mỗi ngày; B3W/B5W/B10W có cửa sổ 3/5/10 tuần.
- [x] **A05. Quản lý danh sách theo đợt.** Migration `033-wave-rosters.sql` tạo danh mục môn/phòng và các liên kết theo đợt; migration `038-wave-subject-students.sql` gắn roster sinh viên vào từng môn. Modal quản lý đợt chỉ quản lý môn/phòng ở cấp đợt; sinh viên được chọn nhiều hoặc nhập Excel bên trong từng môn, còn `wave_students` được duy trì nội bộ cho khóa ngoại phiên và thí sinh. API chặn gỡ sinh viên/môn/phòng đã được dùng trong phiên.
- [x] **A06. Đăng ký ca và xếp phiên.** Migration `034-session-slot-assignments.sql` thêm tham chiếu slot/môn/phòng và ràng buộc ghép theo đợt; lượt dự thi mang `wave_id` và phải thuộc danh sách sinh viên của đợt. API `POST /api/v1/exam-sessions/allocation-plan` gửi roster môn, slot, phòng khả dụng và xung đột sang service Python riêng dùng OR-Tools CP-SAT. Solver tối đa hóa số SV xếp được, sau đó tối thiểu hóa số khung, số phiên và độ lệch tải phòng. API `POST /api/v1/exam-sessions/allocate` nhận đúng phương án preview, kiểm tra fingerprint dưới khóa giao dịch Serializable rồi tạo phiên Nháp và lượt dự thi nguyên tử.
- [x] **A07. Làm màn hình tổ chức thi.** Modal tạo phiên có chế độ “Tự xếp phiên”: chọn kỳ, đợt, môn; xem trước số sinh viên, ca/phòng và roster theo phòng; xác nhận mới ghi dữ liệu. Cảnh báo phân biệt xung đột lịch, thiếu sức chứa và kết quả khả thi chưa chứng minh tối ưu; giám thị được phân công sau.

## Phase 2 — Vòng đời phiên và bàn giao thật

- [x] **A08. Mở, kết thúc và hủy phiên theo luồng đã chốt.** Trước khi mở API khóa phiên và kiểm tra kỳ/đợt/thời gian, đề có nội dung hợp lệ, ít nhất một giám thị và các tài nguyên của slot. Phiên bản đề mới nhất được lưu cùng revision/checksum; A01 trả trạng thái và khung giờ.
- [x] **A09. Kết nối Module B.** Lượt mới mặc định `ASSIGNED`; service chuyển trạng thái dùng chung xử lý bắt đầu, nộp, vắng, hủy và Council đóng `NOT_SUBMITTED`. API tra cứu/bắt đầu/access theo `sessionCandidateId` giữ route `sessionId` cũ; Council có thể gia hạn có lý do hoặc khóa bài thủ công sau hạn.
- [x] **A10. Tích hợp file dùng chung.** Bảng nền `exam_candidates` đã được tạo trước các migration bài làm tham chiếu tại `002-admin-management.sql`/`003-student-access.sql`; migration A mở rộng theo thứ tự `032`–`035` sau migration nền hiện hữu. Màn hình Bài làm đã được gắn trong sidebar và render qua `SubmissionLibrary`.

## Phase 3 — Nghiệm thu

- [x] **A11. Đối soát dữ liệu cũ.** Đã chạy toàn bộ migration trên PostgreSQL mới và chạy lại lần hai; đã nâng snapshot schema tới `031` qua `032`–`035`. Kiểm tra backfill slot/roster và trạng thái `OPEN → IN_PROGRESS`, `LOCKED` không receipt → `NOT_SUBMITTED`, `LOCKED` có receipt → `SUBMITTED`, lượt vắng → `ABSENT`; chạy lại migration trên dữ liệu đã backfill vẫn giữ đúng trạng thái.
- [x] **A12. Kiểm tra luồng tổ chức.** HTTP acceptance (chạy trong repo backend: `node --test scripts/module-a-http-acceptance.mjs`) qua B3W nhiều ngày: hai phiên song song ở hai phòng, nhiều giám thị/phiên, một sinh viên ở hai ngày khác nhau; API từ chối sinh viên ngoài đợt, giám thị chưa đăng ký ca và lịch chồng lấn tuần tự/đồng thời của sinh viên/giám thị. Kiểm tra quyền sở hữu `sessionCandidateId`, route `sessionId` cũ, Council gia hạn qua `endsAt`, giữ quyền đọc/ghi trong hạn mới, rồi Council đóng `NOT_SUBMITTED`, giữ draft và chặn ghi/nộp tiếp. Test dùng ID ngẫu nhiên và dọn dữ liệu trong `finally`.

**Bàn giao cho B** gồm fixture A02, giao diện tra cứu A01, migration tạo lượt dự thi và một phiên đã mở để kiểm thử tích hợp.

## Hợp đồng A01 — lượt dự thi

- Định danh ổn định `sessionCandidateId` là UUID của bản ghi `exam_candidates.id`; `sessionId` và `studentId` được trả kèm. Một lượt gắn tối đa với một tài khoản sinh viên.
- API Module B nhận `sessionCandidateId`. API sinh viên xác thực phiên đăng nhập rồi kiểm tra lượt có `studentId` trùng tài khoản hiện tại; không tin `studentId` do client gửi. Các route đang dùng `sessionId` tiếp tục hoạt động trong giai đoạn chuyển đổi.
- Route sinh viên mới: `GET /api/v1/student/session-candidates/:sessionCandidateId`, `GET .../:sessionCandidateId/access`, và `POST .../:sessionCandidateId/start`. Danh sách route cũ vẫn trả `sessionCandidateId` mà giữ `id` phiên để không đổi cấu trúc cũ.
- Lượt trả `sessionStatus`, `startsAt`, `endsAt`, `deadlineAt`, `examRevisionNo`, `examChecksum`, `attendanceStatus` và `participationStatus`. Giờ thi dùng timestamp có múi giờ. Cửa sổ bắt đầu là `[startsAt, endsAt)`.
- `deadlineAt` là thời điểm sớm hơn giữa `endsAt` và thời điểm bắt đầu bài cộng thời lượng đề. Hạn này không được kéo dài bởi `lateUploadGraceSeconds`; grace chỉ cho phép tải lên bản ghi đã thu trong giờ thi.
- Khi hết `deadlineAt` mà chưa có bài cuối, hệ thống khóa ghi/nộp và giữ nguyên lượt cùng lịch sử. Council có thể cấp một hạn chốt mới có lý do; nếu không gia hạn, Council yêu cầu B đóng lượt thành `NOT_SUBMITTED` sau khi hạn hiệu lực đã hết. API từ chối đóng sớm. Việc đóng lượt và mọi chuyển trạng thái dự thi sau khi xếp phiên do service B quản lý; A giữ quyền quản lý `attendanceStatus` và `exam_sessions.status`.
- Việc mở bài yêu cầu phiên `IN_PROGRESS`, lượt không vắng mặt, thời điểm hiện tại trong cửa sổ thi và đề đã chốt. Bản ghi đề được chốt tại thời điểm mở phiên; response cung cấp revision và checksum.
