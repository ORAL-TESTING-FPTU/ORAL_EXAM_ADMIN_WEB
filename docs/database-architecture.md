# Kiến trúc cơ sở dữ liệu hệ thống thi

Tài liệu mô tả mô hình dữ liệu đề xuất cho việc lập lịch thi, phân công giám thị, xếp thí sinh và lưu bài nộp cuối. Kết quả trong phạm vi thiết kế là lần nộp đã chốt, các tệp và thời điểm tiếp nhận. Chấm điểm nằm ngoài phạm vi.

[Schema DBML đầy đủ để mở bằng dbdiagram.io](exam-database.dbml)

[Kế hoạch triển khai theo phase và phân công cho hai người](database-implementation-plan.md)

## Sơ đồ quan hệ

```mermaid
erDiagram
    EXAM_TERM ||--o{ EXAM_WAVE : "có các đợt"
    EXAM_WAVE ||--o{ EXAM_SLOT : "có các ca"
    EXAM_WAVE ||--o{ WAVE_SUBJECT : "mở môn"
    SUBJECT ||--o{ WAVE_SUBJECT : "được mở trong đợt"
    EXAM_WAVE ||--o{ WAVE_STUDENT : "duy trì roster nội bộ"
    STUDENT ||--o{ WAVE_STUDENT : "tham gia đợt"
    EXAM_WAVE ||--o{ WAVE_ROOM : "đăng ký phòng"
    ROOM ||--o{ WAVE_ROOM : "được dùng trong đợt"
    EXAM_SLOT ||--o{ SLOT_PROCTOR : "nhận đăng ký"
    PROCTOR ||--o{ SLOT_PROCTOR : "đăng ký ca"
    EXAM_SLOT ||--o{ EXAM_SESSION : "chứa phiên"
    WAVE_SUBJECT ||--o{ EXAM_SESSION : "được tổ chức thi"
    WAVE_SUBJECT ||--o{ WAVE_SUBJECT_STUDENT : "có sinh viên dự thi"
    WAVE_STUDENT ||--o{ WAVE_SUBJECT_STUDENT : "được gán vào môn"
    WAVE_ROOM ||--o{ EXAM_SESSION : "cung cấp phòng"
    ROOM ||--o{ EXAM_SESSION : "là nơi tổ chức"
    EXAM_SESSION ||--o{ SESSION_PROCTOR : "phân công giám thị"
    SLOT_PROCTOR ||--o{ SESSION_PROCTOR : "được phân công"
    EXAM_SESSION ||--o{ SESSION_CANDIDATE : "xếp thí sinh"
    WAVE_STUDENT ||--o{ SESSION_CANDIDATE : "được xếp phiên"
    SESSION_CANDIDATE ||--o| EXAM_ATTEMPT : "có bài thi"
    SESSION_CANDIDATE ||--o{ CANDIDATE_ACTIVITY : "phát sinh hoạt động"
    EXAM_ATTEMPT ||--o{ SUBMISSION : "có các lần nộp"
    EXAM_ATTEMPT o|..o| SUBMISSION : "chốt lần nộp cuối"
    SUBMISSION ||--o{ SUBMISSION_FILE : "có các tệp"
```

## Trách nhiệm của từng bảng

| Bảng | Dữ liệu quản lý |
| --- | --- |
| `exam_term` | Kỳ thi, định danh bằng mã duy nhất. |
| `exam_wave` | Đợt trực thuộc kỳ thi, có mã duy nhất trong kỳ và khoảng ngày tổ chức. |
| `exam_slot` | Ca của một đợt, có số ca và khung giờ cụ thể. |
| `subject` | Danh mục môn theo mã môn. |
| `wave_subject` | Các môn được mở trong từng đợt. |
| `student` | Danh mục sinh viên theo mã sinh viên. |
| `wave_student` | Quan hệ nội bộ duy trì tập sinh viên có phân công môn trong đợt để khóa ngoại phiên và thí sinh tham chiếu; UI gán sinh viên trực tiếp vào `wave_subject_student`, không quản lý roster sinh viên riêng cấp đợt. |
| `wave_subject_student` | Danh sách sinh viên được gán vào từng môn trong đợt; mỗi dòng phải tham chiếu đồng thời tới môn và sinh viên đã có trong cùng đợt. |
| `room` | Danh mục phòng theo mã phòng và sức chứa. |
| `wave_room` | Các phòng được đăng ký sử dụng trong đợt. |
| `proctor` | Danh mục giám thị. |
| `slot_proctor` | Giám thị đã đăng ký một ca và thời điểm đăng ký. |
| `exam_session` | Một môn thi tại một phòng trong một ca. Lưu mã phiên, trạng thái và tham chiếu phiên bản đề. |
| `session_proctor` | Danh sách giám thị thực tế được phân công vào phiên. |
| `session_candidate` | Lượt dự thi của sinh viên trong một phiên, kèm trạng thái điểm danh và tham gia. |
| `exam_attempt` | Bài thi của một thí sinh trong phiên, thời điểm bắt đầu, thời điểm chốt và lần nộp cuối nếu có. |
| `submission` | Một lần nộp, có số thứ tự trong bài, thời điểm tiếp nhận và trạng thái. |
| `submission_file` | Khóa lưu trữ và tham chiếu câu hỏi của từng tệp trong lần nộp. |
| `candidate_activity` | Nhật ký có thời điểm, loại sự kiện và dữ liệu chi tiết theo thí sinh trong phiên. |

Ví dụ, đợt **B3W** có 5 ca mỗi ngày. Trong ca 2, PEN401 có thể tổ chức ở P.301 và P.302 thành hai phiên riêng. Sinh viên đã có tên trong B3W có thể được xếp thi ở P.301 lúc ca 2 và thi môn khác vào ca 5.

Mã đợt `B3W`, `B5W`, `B10W` biểu thị cửa sổ lần lượt 3, 5 và 10 tuần. Các cửa sổ mặc định cùng kết thúc vào ngày cuối kỳ và bắt đầu lùi theo đúng số tuần. Kỳ có thể chứa các đợt này hoặc các đợt tùy chỉnh; không có trường loại thi riêng.

## Toàn vẹn dữ liệu

Kho đề gắn với từng môn trong đợt. Migration `041-wave-subject-exam-bank.sql` lưu các bản đề được duyệt từ OralBank trong `wave_subject_exam_forms`. `wave_subject_slot_exam_forms` giữ bản đã cấp cho từng ca và ràng buộc duy nhất theo nguồn đề và cặp mã môn–số đề trong cùng đợt, môn và phần thi.

Migration `042-candidate-exam-variants.sql` hỗ trợ nhiều đề trong một ca. Hội đồng chia kho theo phần thi để các ca sắp tới có số đề cân bằng, ví dụ 8 đề cho 3 ca thành 3–3–2. Các phòng cùng ca dùng chung nhóm đề. Khi mở phiên, hệ thống phát ngẫu nhiên và cân bằng trong từng phòng rồi lưu một đề cho mỗi sinh viên trong `exam_candidate_form_assignments`. Đề đã cấp được giữ nguyên cho các lần truy cập và đối soát bài. Chia lại chỉ thay đổi các nhóm chưa mở. Các ca dùng cách cấp một đề chung vẫn chạy theo cấu hình hiện có.

| Quy tắc | Cách thể hiện hoặc thực thi |
| --- | --- |
| Không trùng môn, phòng hoặc sinh viên trong danh sách của đợt. | Các khóa duy nhất trên cặp đợt và mã định danh tương ứng trong `wave_subject`, `wave_room` và `wave_student`. |
| Một phòng có tối đa một phiên trong cùng ca. | `UNIQUE (slot_id, room_id)` trên `exam_session`. Khóa ngoại ghép với `wave_room` bảo đảm `room_id` khớp phòng đã đăng ký. |
| Ca, môn và phòng của phiên phải cùng đợt. | DBML hiện kiểm tra sự tồn tại của từng tham chiếu. Khi triển khai, đề xuất thêm `wave_id` vào phiên và dùng khóa ngoại ghép với `exam_slot`, `wave_subject` và `wave_room`, kèm các khóa duy nhất tương ứng ở bảng đích. |
| Sinh viên phải có tên trong đúng đợt trước khi xếp phiên. | Thêm `wave_id` vào `session_candidate` và dùng khóa ngoại ghép tới phiên và danh sách sinh viên của đợt. Khóa duy nhất hiện có ngăn xếp trùng một sinh viên trong cùng phiên. |
| Sinh viên chỉ được xếp vào môn đã đăng ký trong đợt. | `wave_subject_student` có khóa ngoại ghép `(wave_id, subject_id)` tới `wave_subject` và `(wave_id, student_id)` tới `wave_student`. API từ chối xếp sinh viên vào phiên môn nếu chưa có liên kết này. |
| Giám thị phải đăng ký đúng ca trước khi được phân công. | Thêm `slot_id` vào `session_proctor` và dùng khóa ngoại ghép tới phiên và bản đăng ký ca. Kiểm tra có ít nhất một phân công khi mở phiên. |
| Một thí sinh có tối đa một bài trong phiên. | `UNIQUE (session_candidate_id)` trên `exam_attempt`. |
| Bài cuối phải là lần nộp của chính bài thi. | Khóa ngoại ghép từ `exam_attempt.(id, final_submission_id)` tới `submission.(attempt_id, id)`. Tạo bài với con trỏ rỗng, tiếp nhận lần nộp rồi cập nhật con trỏ khi chốt. Kiểm tra lần nộp hợp lệ trong cùng giao dịch chốt bài. |
| Không trùng lịch giữa các ca giao nhau. | Kiểm tra phòng, sinh viên và giám thị theo giao nhau của khoảng giờ, kể cả qua các đợt. Khi triển khai cần bảo vệ kiểm tra này trước thao tác xếp lịch đồng thời. |

DBML giữ `UNIQUE (wave_id, slot_no)` theo schema đầu vào. Với B3W, ràng buộc này yêu cầu đánh số liên tục trong đợt. Nếu mỗi ngày đều dùng số **1–5**, cần bổ sung ngày thi theo giờ Việt Nam và đổi khóa duy nhất thành `(wave_id, exam_date, slot_no)`. Khi triển khai PostgreSQL, nên dùng `timestamptz` cho các thời điểm và kiểm tra ca nằm trong khoảng ngày tổ chức của đợt, với giờ kết thúc sau giờ bắt đầu.

## Vòng đời phiên và thí sinh

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> SCHEDULED: Xếp lịch
    SCHEDULED --> IN_PROGRESS: Mở phiên
    IN_PROGRESS --> COMPLETED: Kết thúc phiên
    DRAFT --> CANCELLED: Hủy phiên
    SCHEDULED --> CANCELLED: Hủy phiên
```

Các chuyển trạng thái trên khớp với luồng phiên hiện có. Hủy khi phiên đang diễn ra cần quyết định riêng về quyền thao tác và cách xử lý bài đã tiếp nhận. Khi mở phiên, kiểm tra lịch, phòng, môn, phiên bản đề và phân công giám thị. Khi kết thúc, ngừng nhận lượt bắt đầu mới. Thời gian gia hạn tải lên, nếu có, áp dụng cho bài đã bắt đầu.

```mermaid
stateDiagram-v2
    [*] --> ASSIGNED
    ASSIGNED --> IN_PROGRESS: Bắt đầu làm bài
    ASSIGNED --> ABSENT: Đóng điểm danh
    ASSIGNED --> CANCELLED: Hủy lượt dự thi
    IN_PROGRESS --> SUBMITTED: Chốt lần nộp hợp lệ
    IN_PROGRESS --> NOT_SUBMITTED: Hết hạn chưa có bài cuối
    IN_PROGRESS --> CANCELLED: Hủy lượt dự thi
```

Đây là vòng đời đề xuất cho `participation_status`. `attendance_status` theo dõi điểm danh riêng. `LOGIN`, `LOGOUT` và `CHEAT_FLAGGED` là sự kiện trong `candidate_activity`. Một nghi vấn gian lận chỉ làm thay đổi trạng thái dự thi sau khi có quyết định xử lý theo nghiệp vụ.

## Tiếp nhận và lưu bài

1. Khi thí sinh bắt đầu, tạo hoặc lấy bài thi duy nhất của lượt dự thi.
2. Mỗi lần tiếp nhận, lưu bản ghi `submission` với số thứ tự và thời điểm máy chủ nhận. Các tệp thuộc lần nộp đó được lưu qua `submission_file`.
3. Khi chốt, kiểm tra lần nộp đã được tiếp nhận hợp lệ và thuộc bài, rồi cập nhật `final_submission_id`, `finalized_at` và trạng thái thí sinh trong cùng giao dịch.
4. Khi người có quyền xem bài, cấp liên kết từ `storage_key`. Lịch sử các lần nộp vẫn truy xuất qua `attempt_id`.

Cần thống nhất cách xử lý khi hết giờ mà thí sinh chưa chốt bài, và có được xếp nhiều phiên cùng môn trong một đợt hay chỉ khi thi bù hoặc thi lại.

## Đối chiếu với hệ thống hiện tại

Đây là thiết kế đích, DBML đi kèm chưa phải migration. Backend hiện có kỳ, đợt, phiên, giám thị và danh sách thí sinh theo phiên. Ca dùng chung và các danh sách theo đợt là phần bổ sung. Khi lập kế hoạch chuyển đổi, cần đối chiếu `student` và `proctor` với tài khoản `User` hiện có, đồng thời xác định cách ánh xạ dữ liệu từ `submissions`, `recordings` và `selections` sang bài thi, lần nộp và tệp. Luồng chấm thủ công hiện có cần được xử lý trong kế hoạch chuyển đổi riêng để bảo toàn dữ liệu lịch sử.
