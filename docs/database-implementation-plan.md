# Kế hoạch triển khai cơ sở dữ liệu cho hai người

Kế hoạch dựa trên [kiến trúc cơ sở dữ liệu](database-architecture.md) và [schema DBML](exam-database.dbml). Mỗi người phụ trách trọn một luồng từ dữ liệu, API đến màn hình. Điểm bàn giao là **phiên đã xếp thí sinh**, định danh bằng `sessionCandidateId`.

- [Checklist người A — Tổ chức thi](module-a-exam-organization.md)
- [Checklist người B — Bài thi, nộp bài và hoạt động](module-b-exam-submissions.md)

## 1. Phân công

| | Người A — Tổ chức thi | Người B — Làm bài và nộp bài |
| --- | --- | --- |
| Dữ liệu | Kỳ, đợt, ca, danh mục môn/phòng, danh sách môn/phòng/sinh viên trong đợt, đăng ký giám thị theo ca, phiên, phân công và xếp thí sinh. | `exam_attempt`, `submission`, `submission_file`, `candidate_activity`. Đối chiếu với luồng ghi âm, tải lên và xác minh hiện có. |
| Quyền ghi | `exam_session.status`, danh sách thí sinh và `attendance_status`. Tạo lượt dự thi ban đầu qua giao diện nghiệp vụ đã thống nhất. | Các chuyển trạng thái `participation_status`, bắt đầu bài, tiếp nhận lần nộp, chốt bài và ghi hoạt động. |
| Web Admin | Quản lý đợt, ca, phiên, danh sách và phân công. | Theo dõi bài thi, lịch sử nộp, xem tệp và nhật ký hoạt động. |
| Backend | API tổ chức thi và giao diện tra cứu phiên/thí sinh mà luồng làm bài sử dụng. | API vòng đời bài thi, tệp và hoạt động. B chỉ thay đổi Desktop nếu cần tích hợp theo hợp đồng đã chốt. |

## 2. Các phase

| Phase | Người A | Người B | Điều kiện hoàn thành |
| --- | --- | --- | --- |
| **0. Chốt giao diện giữa hai luồng** | Công bố hợp đồng phiên/thí sinh, tạo dữ liệu mẫu B3W và tách điểm đăng ký module nếu hai luồng đang dùng chung file. | Xác định cách ánh xạ lượt dự thi và dữ liệu ghi âm hiện có. Tạo mock từ hợp đồng và chuẩn bị ca kiểm tra nộp bài. | Hai bên chạy được fixture chung. Chốt cách đánh số ca theo ngày, thời hạn nhận bài, trường hợp hết giờ chưa chốt và quyền truy cập bài. |
| **1. Xây lõi song song** | **A1** Kỳ, đợt, ca, môn, phòng và danh sách sinh viên. **A2** Đăng ký giám thị theo ca, tạo phiên, xếp thí sinh và phân công. Làm API, màn hình và migration theo phạm vi A. | **B1** Tạo bài từ lượt dự thi mẫu, lưu nhiều lần nộp và tệp, chốt bài cuối. **B2** Ghi hoạt động, xây API đọc lịch sử và màn hình theo dõi bằng fixture. | A chứng minh được xếp phiên hợp lệ và chặn xếp sai đợt, sai ca hoặc trùng lịch. B chứng minh được tạo một bài mỗi lượt, lưu nhiều lần nộp và chặn chốt bài của lượt khác. |
| **2. Nối hệ thống thật** | **A3** Mở, kết thúc, hủy phiên trước khi thi, chốt phiên bản đề và cung cấp quyền/khung giờ cho luồng B. Tích hợp UI tổ chức thi vào màn hình chung. | **B3** Thay nguồn fixture bằng dữ liệu phiên thật, nối tải lên và xác minh tệp hiện có, tích hợp UI theo dõi bài và kết quả cuối. | Chạy được từ đợt → phiên → lượt dự thi → bài thi → bài cuối. Kiểm tra phân quyền, hết hạn, retry và cập nhật đồng thời. |
| **3. Đối soát và phát hành** | **A4** Đối soát định danh kỳ, đợt, phiên và thí sinh cũ. Điều phối thứ tự migration và kiểm tra dữ liệu lịch thi. | **B4** Đối soát lịch sử bài và liên kết tệp. Kiểm tra mở lại bài cũ, bài mới và quyền xem tệp trước khi chuyển luồng. | Chạy migration trên DB trống và bản sao dữ liệu phù hợp. Đối chiếu số lượng, định danh và mẫu bài cũ. Chạy kiểm thử hai repo trước khi phát hành. |

Mốc bắt buộc duy nhất trước khi nối thật là A công bố API hoặc service tra cứu phiên/thí sinh và migration tạo quan hệ mà B tham chiếu. Trước mốc đó, B dùng adapter giả lập cùng fixture để hoàn thành nghiệp vụ và UI. Migration B có khóa ngoại tới bảng A được áp dụng sau migration A.

## 3. Hợp đồng bàn giao

| Dữ liệu hoặc thao tác | Quy tắc |
| --- | --- |
| `sessionCandidateId`, `sessionId`, `studentId` | A cung cấp định danh ổn định và xác nhận quyền truy cập theo phiên. B dùng `sessionCandidateId` làm khóa nghiệp vụ cho bài và hoạt động. |
| `sessionStatus`, giờ bắt đầu/kết thúc, hạn nhận bài, đề đã chốt | A cung cấp qua service tra cứu hoặc DTO đã thống nhất. B dùng thông tin đó để quyết định có thể bắt đầu hay chốt bài. Khi thao tác có thể chạy đồng thời với đóng phiên, kiểm tra lại ở backend trong giao dịch ghi theo cơ chế hai bên thống nhất ở Phase 0. |
| `attendanceStatus` và `participationStatus` | A cập nhật điểm danh. Khi xếp phiên, khởi tạo lượt ở `ASSIGNED`. Các chuyển trạng thái sau khởi tạo đi qua service B, kể cả khi được kích hoạt từ lệnh kết thúc phiên của A. |
| Trạng thái nộp và bài cuối | B trả trạng thái, ID lần nộp đã chốt và thời điểm tiếp nhận để A hiển thị trong phiên. B cập nhật con trỏ bài cuối và trạng thái dự thi trong cùng giao dịch. |
| Dữ liệu mẫu | Có hai phiên cùng ca ở hai phòng, hai sinh viên thuộc đợt, một sinh viên ngoài đợt và một bài có hai lần nộp. Hai bên dùng chung ID và khung giờ của fixture. |

## 4. Quyền sửa file và thứ tự merge

| Điểm dễ xung đột | Cách chia |
| --- | --- |
| Backend `src/exam-sessions.mjs` | A phụ trách phiên và roster. Ở Phase 0, A tạo điểm tích hợp hoặc tách route làm bài/đọc bài ra module riêng trước khi hai bên sửa các luồng liên quan. B sửa module bài thi, tệp và hoạt động. |
| Backend `src/server.mjs`, `prisma/schema.prisma`, thứ tự migration trong `db/` | A là người tích hợp các file dùng chung. B chuẩn bị thay đổi schema thuộc module bài thi và migration riêng. A cấp thứ tự migration và đưa phần khai báo dùng chung vào nhánh tích hợp. |
| Admin Web `app/page.tsx`, `app/globals.css` và điều hướng | A tích hợp màn hình và menu chung. B xuất component và CSS riêng của phần bài nộp. Hai bên thống nhất props trước khi gắn component vào màn hình chung. Giữ phần đang chỉnh sửa sẵn có trong `components/exam-calendar.ts`. |
| Môi trường phát triển | Mỗi người dùng nhánh, checkout và DB local riêng. Dùng DB tích hợp khi thử hai module cùng nhau. Trên mỗi repo, merge hợp đồng và điểm tách module trước, sau đó merge phần nền dữ liệu A, phần B và phần kết nối. |

Các thay đổi ở file dùng chung đi qua một người tích hợp. Nếu cần sửa hợp đồng sau Phase 0, cập nhật fixture và thống nhất thay đổi trước khi sửa cả hai phía.

## 5. Kiểm tra bàn giao

- **A** kiểm tra B3W có ca lặp qua nhiều ngày, phòng và giám thị thuộc đúng phạm vi, sinh viên ngoài đợt bị từ chối, và xếp lịch đồng thời không tạo lịch trùng.
- **B** kiểm tra gửi lại yêu cầu không sinh thêm bài hoặc lần nộp ngoài ý muốn, bài cuối thuộc đúng lượt và chỉ được chốt khi dữ liệu hợp lệ. Kiểm tra sự kiện trước khi bắt đầu thi, mất kết nối và quyền đọc tệp.
- **Cả hai** chạy tình huống một sinh viên thi hai phiên trong đợt, một phiên có nhiều giám thị và một bài có hai lần nộp. Kiểm tra thao tác chốt đồng thời với đóng phiên theo quy tắc thời hạn đã thống nhất.
- **Backend** dùng `npm test`, `npm run db:migrate` trên DB kiểm tra và `npm run test:runtime` khi môi trường dịch vụ đã sẵn sàng. **Admin Web** dùng `npm run typecheck` và `npm run build`. Đây là các mốc kiểm tra khi triển khai kế hoạch.
