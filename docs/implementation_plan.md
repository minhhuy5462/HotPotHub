# HotpotHub — Kế hoạch hoàn thiện

Cập nhật: 2026-12-07. Phạm vi: một nhà hàng, bốn role CUSTOMER/STAFF/OWNER/ADMIN.
Nguồn quy tắc chính thức: [PROJECT_SPEC.md](PROJECT_SPEC.md). Tiến độ: [task.md](task.md). Bằng chứng: [walkthrough.md](walkthrough.md).

## 1. Nguyên tắc thực hiện

- Tiếp tục từ homepage, auth, schema và Dashboard hiện có.
- Mỗi module triển khai API/DTO/service/database, nối UI, rồi kiểm thử trước khi đánh dấu hoàn thành.
- Không coi UI mẫu là nghiệp vụ đã hoạt động.
- Không triển khai quản lý nhiều nhà hàng hoặc SUPER_ADMIN.
- Chính sách đã chốt ở mục 4 của đặc tả: ba gói buffet, giá đã gồm thuế, trẻ em trả 60%, buffet không cọc/không đặt món trước, lịch và hoàn cọc, quyền STAFF. Nhánh gọi món có đặt trước cọc 30% tiền món, không đặt trước không cọc, bỏ mức 50.000đ/người. R2 đã chốt ăn từ check-in và gia hạn tới giờ hẹn + 30 phút; một bàn cùng gói. Còn R3 (đồ uống/nước lẩu), R4 và R5.
- Quyền đích phải được kiểm tra ở backend và phản ánh ở UI. OWNER/STAFF không được gọi API quản trị admin.

## 2. Các bước và điều kiện nghiệm thu

| Bước | Công việc | Điều kiện hoàn thành |
|---|---|---|
| 1 | Thống nhất yêu cầu, ma trận quyền, giá/cọc/hủy/hoàn và cập nhật 4 tài liệu | Các chi tiết R3–R5 còn mở được giải quyết, có ví dụ nghiệp vụ và ghi rõ độ lệch code |
| 2 | Hoàn thiện database, migration, seed | Lưu được booking, phiên bàn, nhiều đợt gọi món, hóa đơn/giao dịch; bảo toàn dữ liệu cũ |
| 3 | Auth và phân quyền đã triển khai cho API hiện có | Đổi/quên/reset mật khẩu, email local, phiên và test quyền/ownership đã có; SMTP và quyền API nghiệp vụ tương lai phải kiểm chứng khi triển khai |
| 4 | Nhà hàng và homepage đã triển khai môi trường phát triển | API/UI, upload local, nội dung nháp/công bố, bản đồ và liên kết; giữ nhãn dữ liệu mẫu, chờ xác nhận thông tin chính thức và kiểm thử browser/production |
| 5 | Thực đơn/nước lẩu/nồi đã nối API/database | CRUD/còn–hết, menu công khai và lọc, quyền lợi ba gói, snapshot lịch sử giữ nguyên; chờ duyệt danh sách thực tế/chốt quyền lợi đồ uống và browser QA |
| 6 | Bàn và phiên phục vụ | Đã nối API/DB, mở vãng lai, số khách/nhân viên, chuyển bàn, dọn/bảo trì và guard đóng phiên. Chờ browser QA; không gộp bàn. Xem TABLE_MANAGEMENT.md |
| 7 | Booking và Pot Builder | Đã nối API/DB hai nhánh, khả dụng/chống trùng, Pot Builder chỉ lưu lựa chọn không cọc, lịch sử chính chủ và Dashboard. Cọc theo giỏ món chờ bước 8–10; browser QA còn lại. Xem BOOKING_FLOW.md |
| 8 | Đặt món trước nhánh gọi món, gọi thêm tại quán và bếp | Nhiều đợt gọi, số lượng, trạng thái, hủy có lý do và lưu lịch sử |
| 9 | Hóa đơn và đóng bàn | Backend tính theo Q2, ghi khoản thu, chống lặp, đóng bàn/dọn không mất hóa đơn |
| 10 | Thanh toán online | Một cổng sandbox; xác minh callback, retry, đến muộn, hoàn tiền và đối soát |
| 11 | Nhân viên/khách hàng/cấu hình | Giới hạn role, khóa/mở, hồ sơ, chính sách có phiên bản, nhật ký |
| 12 | Dashboard và báo cáo | Thay số liệu mẫu, đối chiếu hóa đơn/giao dịch, lọc kỳ và phân quyền tài chính |
| 13 | Realtime và thông báo | Bàn/bếp/booking đồng bộ; reconnect, phân quyền sự kiện; email/nhắc lịch không trùng |
| 14 | Đánh giá; voucher hoãn | Đánh giá có dịch vụ hoàn tất, kiểm duyệt; chỉ làm voucher khi có yêu cầu áp dụng mới |
| 15 | AI và chatbot | Dựa trên menu thật, kiểm tra kết quả, xác nhận booking, giới hạn chi phí/lỗi |
| 16 | Kiểm thử tổng thể và triển khai | Luồng E2E, responsive, production, giám sát, backup/restore và hướng dẫn vận hành |

Đây là lộ trình 16 bước thay cho checklist 10 bước cũ. Bước 1–3 cũ tương ứng nền tảng đã làm, không đồng nghĩa bước 1–3 mới đã hoàn tất.

## 3. Phụ thuộc kỹ thuật

Bước 3: xem [AUTH_SECURITY.md](AUTH_SECURITY.md) cho endpoint, cấu hình email thử, phiên và kiểm thử. Chưa mở SMTP thật; các API bàn/menu/hóa đơn/báo cáo tiếp tục áp dụng role/ownership ở từng module. Dashboard vẫn là bản mẫu nghiệp vụ, không phải bằng chứng nghiệp vụ server hoàn tất.

- Bước 1 → bước 2 → các API nghiệp vụ. Chỉ những phần chính sách còn mở mới bị chặn.
- Bước 3 cung cấp quyền; bước 5–6 cung cấp thực đơn và bàn cho bước 7–8.
- Bước 7–8 cung cấp dữ liệu cho hóa đơn bước 9; bước 9 cung cấp giao dịch cho bước 10 và báo cáo bước 12.
- STAFF được thu tiền theo hóa đơn hệ thống/đóng bàn. Chỉ OWNER/ADMIN sửa giá, giảm thủ công, duyệt hoàn và xem doanh thu tổng.
- API và transaction phải đúng trước khi thêm realtime; realtime không thay thế cơ chế chống đặt trùng.
- Không có voucher trong bản hiện tại; giữ cơ chế giảm thủ công có quyền/nhật ký, voucher để giai đoạn sau.
- AI chỉ tích hợp khi menu và booking đã có API ổn định.

## 4. Thiết kế trọng tâm

### Database — bước 2 đã hoàn thành

Bước 2 đã triển khai 32 model, migration và seed; xem [DATABASE_DESIGN.md](DATABASE_DESIGN.md). Các phần đã thiết kế:
- Khoảng thời gian booking 120 phút + 15 phút dọn; đặt trước 60 phút–30 ngày; 120 phút tính từ check-in; giữ mặc định 15 phút, gia hạn tối đa tới giờ hẹn + 30 phút.
- Phân loại buffet/gọi món và snapshot giỏ món đặt trước. Cọc 30% tổng món chỉ với nhánh gọi món có đặt trước; hai trường hợp còn lại cọc 0đ. Hạn 15 phút chỉ cho booking phải cọc.
- Ba gói 409.000/509.000/559.000đ, quan hệ món–gói, nhóm chiều cao và snapshot quyền lợi.
- Phiên phục vụ tách khỏi tài khoản khách để hỗ trợ khách vãng lai.
- Đợt gọi món và dòng món riêng; giải quyết giới hạn unique bookingId + itemId.
- Hóa đơn với snapshot giá/chính sách; giao dịch thu/hoàn độc lập.
- Chủ dự án đã chọn chuyển bàn trước, chưa gộp bàn. Chuyển giữ nguyên phiên/gói, kiểm tra sức chứa/lịch và đưa bàn cũ sang dọn.
- Migration không xóa dữ liệu vận hành để tạo lại.

### Giao diện

Tái sử dụng layout và panel Dashboard; thay initialTables/initialBookings/initialMenuItems bằng dữ liệu API. Khi backend lỗi phải báo lỗi hoặc trạng thái trống phù hợp, không tự quay về số liệu mẫu.

Khách hàng cần menu, booking, thanh toán, lịch sử, hồ sơ, đánh giá và AI. /booking có hai lựa chọn dẫn tới hai trang riêng /booking/buffet và /booking/a-la-carte. Buffet không chọn món hoặc trả cọc; Pot Builder và gọi thêm món thực hiện tại quán. Trang gọi món có giỏ đặt trước tùy chọn: có món thì cọc 30% tổng tiền món, bỏ qua chọn món thì không cọc. Dashboard cần tab nội dung nhà hàng, tài khoản/nhân viên, cấu hình, báo cáo và nhật ký ngoài những panel hiện có.

### Tính tiền và thanh toán

Tạo service tính tiền backend: tiền gói theo chiều cao + món ngoài gói/gọi riêng + phụ phí đã chốt − giảm thủ công hợp lệ. Giá đã gồm thuế, không cộng 8%. Trẻ dưới 1m miễn phí, từ 1m tới hết 1,3m trả 60%, trên 1,3m trả đủ giá gói. Không tính phí từng đĩa thuộc gói. Lưu snapshot giá/quyền lợi; cọc đã trả khấu trừ hóa đơn, không tính trùng doanh thu.

Cọc gọi món đặt trước = 30% × tổng (số lượng × đơn giá món đã gồm thuế), không có tối thiểu theo đầu người. Lưu giá trị đơn làm căn cứ cọc. Không thay đổi cọc đã thu khi giỏ món thay đổi nếu chưa có quy trình điều chỉnh.

Hoàn 100% khi khách hủy còn ít nhất 30 phút hoặc nhà hàng hủy; dưới mốc đó khách hủy mất cọc. Cọc thực thanh toán muộn: booking vẫn hủy, hoàn 100%, nhân viên thông báo và hướng dẫn đặt mới. Xử lý hoàn trong 24 giờ; khách nhận dự kiến 3–7 ngày làm việc. No-show/đổi lịch chờ R5.

## 5. Kế hoạch xác minh

| Nhóm | Kịch bản bắt buộc |
|---|---|
| Quyền | Guest 401; role sai 403; khách không đọc/sửa booking khác; STAFF không sửa giá/xem tổng doanh thu |
| Booking | Mốc 60 phút/30 ngày, 120 phút + 15 phút dọn, giữ 15 phút/gia hạn có điều kiện; buffet và gọi món không đặt trước không bị hủy theo hạn cọc; gọi món đặt trước cọc 30% không tối thiểu đầu người; chống trùng |
| Pot Builder | Nồi 1/2/4 ngăn, không vượt số ngăn, nước lẩu ngừng bán, thông tin dị ứng |
| Món và bếp | Gọi lại cùng món trong đợt mới, cập nhật đồng thời, hủy món theo trạng thái, tải lại không mất |
| Giá | Ba gói, mốc dưới/đúng 1m và đúng/trên 1,3m; trả 60%; món trong gói không thu riêng; không cộng thuế lần hai; ví dụ tại đặc tả mục 4.4 |
| Giao dịch | Callback sai chữ ký/số tiền, lặp, thất bại, đến muộn; thu tiền/đóng bàn lặp; hoàn một lần |
| Báo cáo | Đối chiếu khoản thu/hoàn/cọc, khoảng ngày và múi giờ |
| UI/realtime | Mobile, bàn phím, loading/error/empty, mất mạng/reconnect, không lộ dữ liệu sai role |
| Production | Biến môi trường, migration, giám sát, thử khôi phục bản sao lưu |

Không thêm test để hợp thức hóa dữ liệu giả. Test cần xác minh nghiệp vụ và ranh giới quyền thực tế. Không dùng kết quả build cũ như xác nhận ứng dụng hiện tại đã được chạy lại.

## 6. Việc tiếp theo của bước 1

1. R1/R2 đã chốt; mỗi bàn chung gói. Còn R3 về đồ uống/nước lẩu, R4 và R5. Các trường cấu hình chưa chốt để nullable.
2. Giữ chính sách tại PROJECT_SPEC.md: chỉ gọi món đặt trước mới cọc 30%; bỏ cọc đầu người; hai trang đặt bàn riêng.
3. Bổ sung ví dụ theo câu trả lời còn lại; ví dụ giá trẻ em/buffet/hủy/hoàn hiện đã có.
4. Đồng bộ checklist và walkthrough, giữ các khoảng cách code thành công việc triển khai.
5. Chỉ đánh dấu bước 1 hoàn tất sau khi chính sách đã rõ.

