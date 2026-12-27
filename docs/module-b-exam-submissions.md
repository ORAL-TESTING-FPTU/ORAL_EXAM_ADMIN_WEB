# Module B — Bài thi, nộp bài và hoạt động

Người B phụ trách dữ liệu, API và màn hình từ lúc thí sinh bắt đầu làm bài đến khi chốt lần nộp cuối. Có thể làm với fixture của A trong khi A triển khai xếp phiên.

[Kiến trúc dữ liệu](database-architecture.md) · [Task của người A](module-a-exam-organization.md)

## Phase 0 — Chuẩn bị phát triển song song

- [ ] **B01. Làm adapter giả lập từ hợp đồng A01.** Tra cứu theo `sessionCandidateId` với fixture B3W. Tạo trường hợp đủ điều kiện, ngoài danh sách, phiên chưa mở và phiên hết hạn. Khi quá `deadlineAt` mà chưa chốt bài, khóa ghi và giữ nguyên lịch sử; Council có thể cấp hạn mới hoặc yêu cầu service B đóng lượt thành `NOT_SUBMITTED`.
- [ ] **B02. Đối chiếu dữ liệu hiện có.** Lập ánh xạ từ `submissions`, `recordings`, `selections` và nhật ký hiện tại sang bài thi, lần nộp, tệp và hoạt động. Xác định phần tải lên và xác minh tệp có thể dùng lại.

## Phase 1 — Bài thi, lần nộp và màn hình theo dõi

- [ ] **B03. Tạo bài thi theo lượt dự thi.** Dùng `exam_attempt`, mỗi `sessionCandidateId` có tối đa một bài. Gửi lại yêu cầu bắt đầu phải trả về cùng bài thi. Chuẩn bị migration riêng của B và phối hợp với A về thứ tự áp dụng.
- [ ] **B04. Tiếp nhận nhiều lần nộp.** Dùng `submission` và `submission_file`. Lưu thứ tự, giờ máy chủ nhận, trạng thái và bộ khóa tệp của từng lần nộp. Kiểm tra retry và các yêu cầu đồng thời để tránh trùng lần nộp.
- [ ] **B05. Chốt bài cuối và trạng thái dự thi.** Kiểm tra lần nộp hợp lệ và thuộc đúng bài. Cập nhật `final_submission_id`, thời điểm chốt và `participation_status` trong cùng giao dịch. Cung cấp service chuyển trạng thái để A gọi khi cần đóng lượt dự thi.
- [ ] **B06. Ghi hoạt động và làm màn hình đọc.** Dùng `candidate_activity` theo lượt dự thi, kể cả khi bài chưa được tạo. Hiển thị lịch sử nộp, bài cuối, tệp theo câu và sự kiện đăng nhập, đăng xuất hoặc nghi vấn gian lận. Đóng gói UI thành component và CSS riêng để A gắn vào màn hình chung.

## Phase 2 — Tích hợp phiên và luồng tải thật

- [ ] **B07. Thay mock bằng giao diện A01.** Xác nhận đúng người, đúng lượt, đúng khung giờ và phiên bản đề. Kiểm tra lại điều kiện ở backend khi ghi bài hoặc chốt bài đồng thời với thao tác đóng phiên.
- [ ] **B08. Nối tải lên, xác minh và cấp quyền xem tệp.** Chốt bài sau khi hệ thống đã tiếp nhận đủ dữ liệu theo quy tắc đã thống nhất. Cấp liên kết xem từ `storage_key` sau khi kiểm tra quyền. Cung cấp cho A trạng thái nộp, ID bài cuối và thời điểm tiếp nhận.

## Phase 3 — Nghiệm thu

- [ ] **B09. Đối soát lịch sử.** Kiểm tra ánh xạ bài, lần nộp và tệp trên bản sao dữ liệu phù hợp. Chạy thử mở bài cũ, bài mới và kiểm tra quyền xem tệp. Bàn giao các trường hợp thiếu hoặc mâu thuẫn dữ liệu cho A trước khi phát hành.
- [ ] **B10. Kiểm tra luồng làm bài.** Từ một phiên thật, tạo một bài có hai lần nộp và chốt đúng lần hợp lệ. Kiểm tra chốt bài thuộc lượt khác, retry, mất kết nối, hết hạn và chốt đồng thời với đóng phiên.

**Bàn giao cho A** gồm migration riêng của B, giao diện đọc trạng thái bài, service chuyển trạng thái dự thi và component theo dõi bài. A tích hợp các thay đổi ở file dùng chung.
