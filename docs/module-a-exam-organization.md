# Module A — Tổ chức thi

Người A phụ trách dữ liệu, API và màn hình quản lý từ kỳ thi đến danh sách thí sinh trong phiên. Bàn giao cho Module B qua `sessionCandidateId` và thông tin điều kiện dự thi.

[Kiến trúc dữ liệu](database-architecture.md) · [Task của người B](module-b-exam-submissions.md)

## Phase 0 — Hợp đồng và dữ liệu mẫu

- [ ] **A01. Chốt giao diện tra cứu lượt dự thi với B.** Thống nhất `sessionCandidateId`, `sessionId`, `studentId`, trạng thái phiên, thời gian mở/đóng, hạn nhận bài, phiên bản đề và cách kiểm tra quyền. Thống nhất cách xử lý hết giờ chưa chốt bài cùng B.
- [ ] **A02. Bàn giao fixture B3W.** Tạo đợt nhiều ngày, hai phiên cùng ca ở hai phòng, hai sinh viên trong đợt và một sinh viên ngoài đợt. Cố định ID và khung giờ để B dùng mock trước khi API thật sẵn sàng.
- [ ] **A03. Tạo điểm tích hợp.** Thống nhất cách tách route trong `src/exam-sessions.mjs`, nơi gắn UI trong `app/page.tsx` và thứ tự migration. A tích hợp các thay đổi dùng chung ở `src/server.mjs`, `prisma/schema.prisma` và file điều hướng.

## Phase 1 — Lịch thi và phân công

- [ ] **A04. Quản lý kỳ, đợt và ca.** Dùng `exam_term`, `exam_wave`, `exam_slot`. Chốt và kiểm tra quy tắc đánh số ca, nhất là khi B3W dùng lại ca 1–5 mỗi ngày.
- [ ] **A05. Quản lý danh sách theo đợt.** Dùng `subject`, `room`, `student`, `wave_subject`, `wave_room`, `wave_student`. Đối chiếu sinh viên với tài khoản hiện tại. Kiểm tra tính duy nhất trong đợt và khóa các thao tác làm mất quan hệ đã được dùng để xếp phiên.
- [ ] **A06. Đăng ký ca và xếp phiên.** Dùng `proctor`, `slot_proctor`, `exam_session`, `session_proctor`, `session_candidate`. Chỉ nhận môn, phòng và sinh viên thuộc cùng đợt, phân công giám thị đã đăng ký đúng ca. Kiểm tra trùng lịch phòng, sinh viên và giám thị, kể cả khi xếp đồng thời.
- [ ] **A07. Làm màn hình tổ chức thi.** Tạo và cập nhật đợt, ca, danh sách theo đợt, phiên, phân công và điểm danh. Hiển thị lỗi xếp sai đợt, sai ca hoặc trùng lịch tại nơi thao tác.

## Phase 2 — Vòng đời phiên và bàn giao thật

- [ ] **A08. Mở, kết thúc và hủy phiên theo luồng đã chốt.** Trước khi mở, kiểm tra lịch, đề và tối thiểu một giám thị. Chốt phiên bản đề và xuất trạng thái/khung giờ qua giao diện A01.
- [ ] **A09. Kết nối Module B.** Khởi tạo lượt ở `ASSIGNED` khi xếp phiên. A cập nhật `attendance_status` và `exam_session.status`. Sau khi khởi tạo, các lệnh chuyển `participation_status` đi qua service B, kể cả khi phát sinh từ thao tác kết thúc phiên.
- [ ] **A10. Tích hợp file dùng chung.** Merge migration nền của A trước migration B có khóa ngoại tham chiếu lượt dự thi. Gắn màn hình của B vào điều hướng bằng giao diện component đã thống nhất.

## Phase 3 — Nghiệm thu

- [ ] **A11. Đối soát dữ liệu cũ.** Kiểm tra ánh xạ kỳ, đợt, phiên, sinh viên và giám thị trên bản sao dữ liệu phù hợp. Chạy migration trên DB trống và DB có dữ liệu cũ.
- [ ] **A12. Kiểm tra luồng tổ chức.** Tạo B3W có nhiều ngày, nhập danh sách đợt, tổ chức hai phiên song song ở hai phòng, phân công nhiều giám thị cho một phiên và xếp một sinh viên thi hai ca khác nhau. Xác nhận hệ thống từ chối người ngoài đợt, giám thị sai ca và xếp lịch chồng lấn.

**Bàn giao cho B** gồm fixture A02, giao diện tra cứu A01, migration tạo lượt dự thi và một phiên đã mở để kiểm thử tích hợp.
