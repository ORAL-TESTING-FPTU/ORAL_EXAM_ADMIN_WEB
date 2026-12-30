# Module B — Bài thi, nộp bài và hoạt động

## Trạng thái bài làm

Bài làm đi qua `OPEN` → `FINALIZING` → `RECEIPTED`. Đóng ca hoặc kỳ vẫn giữ nguyên biên nhận và thời điểm nộp. Giám thị có thể khóa quyền làm bài riêng, độc lập với biên nhận.

Sau migration 046, chạy 047 để chuyển các bài `LOCKED` có biên nhận về `RECEIPTED`. Hồ sơ cũ thiếu biên nhận được lưu trữ với `status = NULL` và `archived_without_receipt_at`. Hội đồng có thể tra cứu hồ sơ này trong thư viện. Hệ thống chỉ cho chấm và hoàn tất điểm khi bài ở `RECEIPTED`, có mã biên nhận và thí sinh ở `SUBMITTED`.

Khi xác minh âm thanh thất bại, hệ thống giữ phần trả lời hợp lệ, lưu dấu tệp lỗi để đối soát và báo cho thí sinh. Xác minh lại tệp sau khi cấp biên nhận không tự thay đổi nội dung đã chốt.

Người B phụ trách dữ liệu, API và màn hình từ lúc thí sinh bắt đầu làm bài đến khi chốt lần nộp cuối. Có thể làm với fixture của A trong khi A triển khai xếp phiên.

[Kiến trúc dữ liệu](database-architecture.md) · [Task của người A](module-a-exam-organization.md)

## Phase 0 — Chuẩn bị phát triển song song

- [x] **B01. Làm adapter giả lập từ hợp đồng A01.** Fixture dùng cùng định danh và lịch với [fixture B3W của A](fixtures/module-a-b3w.json). Kiểm thử quyền sở hữu lượt, phiên chưa mở, hạn nộp và thời điểm hết giờ.
- [x] **B02. Đối chiếu dữ liệu hiện có.** Ánh xạ bài thi, lần nộp, tệp và hoạt động ở phần bàn giao.

## Phase 1 — Bài thi, lần nộp và màn hình theo dõi

- [x] **B03. Tạo bài thi theo lượt dự thi.** Mỗi lượt có một `exam_attempt`, dùng lại định danh khi gửi lại yêu cầu bắt đầu. Migration B chạy sau migration nền của backend.
- [x] **B04. Tiếp nhận nhiều lần nộp.** Lưu thứ tự, thời điểm tiếp nhận, trạng thái, nội dung viết và khóa lưu trữ của từng lần nộp. Khóa trên bài thi và `requestId` bảo vệ retry và các yêu cầu đồng thời.
- [x] **B05. Chốt bài cuối và trạng thái dự thi.** Kiểm tra lần nộp thuộc đúng bài và cập nhật kết quả trong cùng giao dịch. Cung cấp service đóng lượt cho A.
- [x] **B06. Ghi hoạt động và làm màn hình đọc.** `CandidateAttemptMonitor` hiển thị lịch sử, bài cuối, tệp theo câu và hoạt động trước hoặc sau khi bắt đầu thi.

## Phase 2 — Tích hợp phiên và luồng tải thật

- [x] **B07. Nối với hợp đồng A01.** Dùng `exam_candidates.id`, phiên bản đề đã ghim và `deadlineAt` của lượt. Nhận bài và chốt bài giữ khóa phiên chung với thao tác đóng ca. Tác vụ máy chủ chốt các lượt đã bắt đầu khi hết giờ.
- [x] **B08. Nối tải lên, xác minh và cấp quyền xem tệp.** Dùng tuyến tải lên, worker xác minh và tuyến phát bản ghi hiện có. API theo dõi trả trạng thái, ID bài cuối và thời điểm tiếp nhận cho A.

## Phase 3 — Nghiệm thu

- [x] **B09. Đối soát lịch sử trên bản sao local.** Mở lại bài cũ và kiểm tra quyền phát tệp. Xem số liệu và trường hợp cần lưu ý ở phần bàn giao.
- [x] **B10. Kiểm tra luồng làm bài.** Kiểm thử API trên PostgreSQL với hai lần nộp, retry đồng thời, chốt khác lượt, mất kết nối, hết hạn, đóng lượt và chốt đồng thời với đóng ca. Kiểm thử cả luồng Module B và luồng cũ với kho staging, worker xác minh, biên nhận và quyền đọc tệp đã chốt.

## Bàn giao cho A

Backend nằm trong repo `ORAL_EXAM_BACKEND`. Chạy `npm run db:migrate` trước khi khởi động API và worker. Runner áp dụng `db/036-module-b-exam-attempts.sql` sau migration `032`–`035` của A. Adapter dùng `exam_candidates.id` làm `sessionCandidateId`.

| Dữ liệu hiện tại | Ánh xạ Module B |
| --- | --- |
| `submissions` | `exam_attempt` giữ ID cũ để tương thích với luồng tải lên và chấm. Bản ghi đang xác minh hoặc có biên nhận sinh một lần nộp lịch sử trong `submission`. Với bài cũ chỉ còn biên nhận, dùng giờ cấp biên nhận khi xác định được. |
| `selections`, `recordings`, `written_responses` | Lưu tệp đã chọn theo câu trong `submission_file` và chụp nội dung viết vào lần nộp. Lần nộp mới nhận các tệp đã xác minh và khóa trong kho. Câu bỏ trống vẫn hợp lệ theo quy tắc hiện có. |
| `student_activity_logs`, `auth_sessions` | Sao chép sự kiện gắn được với đúng lượt. Sự kiện duyệt vào lại của giám thị nối qua bài thi, phiên và mã thí sinh. Đăng nhập và đăng xuất mới trong khung giờ dự thi được ghi theo roster, kể cả trước khi có bài. |

**Quy tắc theo A01.** Hết thời lượng đề hoặc đến giờ kết thúc ca, tùy mốc nào đến trước, máy chủ khóa nội dung và tự chốt phần đã nhận. App chỉ đọc trạng thái sau hạn. Audio đã khai báo trong giờ được tiếp tục tải theo giới hạn của ca và chờ xác minh. Xem [hợp đồng A01](module-a-exam-organization.md#hợp-đồng-a01--lượt-dự-thi).

| Giao diện | Cách dùng |
| --- | --- |
| `POST /api/v1/student/session-candidates/:sessionCandidateId/attempt` | Bắt đầu với `{ requestId }`. Dùng `attempt.attemptId` cho tuyến ghi âm hiện có. |
| `POST …/attempt/submissions` | Gửi `{ requestId, recordingIds }`. Gửi lại cùng danh sách và `requestId` trả đúng lần nộp. Lần nộp mới dùng `requestId` mới. |
| `POST …/attempt/finalize` | Chốt với `{ submissionId }` thuộc bài của lượt. |
| `GET /api/v1/exam-sessions/:sessionId/candidates/:sessionCandidateId/attempt` | Đọc lịch sử và hoạt động, kể cả khi lượt chưa tạo bài. Dùng `before` để tải các sự kiện cũ hơn. Hội đồng, quản trị viên và giám thị được phân công có quyền xem. URL tệp kiểm tra quyền khi mở. |
| `GET /api/v1/exam-sessions/:sessionId/progress` | Trả thêm trạng thái dự thi, ID lần nộp cuối và thời điểm tiếp nhận cho Module A. |
| `POST …/candidates/:candidateId/not-submitted` | Chỉ dùng cho lượt cũ chưa có lịch tự chốt. API dùng service `transitionParticipationInPrisma` khi đóng lượt. |
| `<CandidateAttemptMonitor sessionId={…} sessionCandidateId={…} />` | Panel được gắn vào danh sách thí sinh và chi tiết bài làm. Hiển thị trạng thái đang chốt và cảnh báo bản ghi cần đối soát. |

Đối soát trên bản sao local cho thấy 25 bài thi, 18 lần nộp lịch sử, 188 tệp và 1.036 sự kiện gắn được theo lượt. Kiểm tra mở ba bài cũ, tải thành công bản ghi có sẵn trong mẫu và từ chối yêu cầu chưa đăng nhập. Có 189 sự kiện cũ thiếu ID phiên. Các sự kiện đó vẫn có trong nhật ký gốc. Ba phiên cũ có giờ ngoài phạm vi slot giữ lịch sử và lịch gốc để đối soát. Chạy `db/module-b-history-audit.sql` trên bản sao dữ liệu đích trước khi phát hành.

Chạy `npm test` cho fixture B3W và `node scripts/module-b-runtime.mjs` trên DB kiểm tra đã migrate và Redis test. Sau khi bật API, Redis, kho tệp, relay và worker xác minh trên môi trường kiểm tra, đặt `RUNTIME_E2E_MODULE_B=true` rồi chạy `npm run test:runtime` để kiểm tra luồng tải thật. Đặt `RUNTIME_E2E_COUNCIL_EMAIL` và `RUNTIME_E2E_COUNCIL_PASSWORD` của tài khoản kiểm tra để đối chiếu nội dung tệp đọc qua URL được cấp. Kiểm tra Admin Web bằng `npm run typecheck` và `npm run build`.
