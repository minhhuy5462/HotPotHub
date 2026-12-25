# HotpotHub — Checklist tiến độ

Cập nhật theo mã nguồn: 2026-12-07.
Nguồn yêu cầu: [PROJECT_SPEC.md](PROJECT_SPEC.md). Thứ tự thực hiện: [implementation_plan.md](implementation_plan.md).

Quy ước: [x] có bằng chứng hoàn thành phần mô tả; [ ] chưa hoàn tất. “UI mẫu” không có nghĩa nghiệp vụ đã kết nối database. Lộ trình 16 bước bên dưới thay thế số bước trong checklist cũ.

## Nền tảng đã có

- [x] Khởi tạo frontend Next.js/TypeScript/Tailwind và backend NestJS.
- [x] Cấu hình Prisma/PostgreSQL, có migration và seed.
- [x] 10 model nền tảng được giữ và mở rộng thành 32 model; migration áp dụng DB phát triển.
- [x] API đăng ký/đăng nhập/me; bcrypt, JWT, DTO validation và RolesGuard.
- [x] Giao diện đăng ký/đăng nhập; chuyển hướng role quản lý tới Dashboard.
- [x] Kiểm tra /auth/me trước khi hiển thị Dashboard.
- [x] API và UI liệt kê/tạo admin chỉ dành cho ADMIN; seed admin khởi tạo.
- [x] Homepage có banner, dropdown và nội dung mẫu.
- [x] UI mẫu Dashboard: tổng quan, bàn, booking, bếp, món, thanh toán.
- [x] Unit test cơ bản/RolesGuard/email; E2E auth trực tiếp qua API và DB schema tạm.
- [x] Bước 2: validate/generate, backend build, 8 unit tests, 17 kiểm tra DB, replay migration và seed idempotent.
- [ ] Kiểm thử toàn luồng API/UI sau khi triển khai các module nghiệp vụ.

## 1. Thống nhất yêu cầu — đang thực hiện

- [x] Đối chiếu 4 tài liệu với source code hiện tại.
- [x] Chuẩn hóa phạm vi một nhà hàng, bỏ các luồng đa nhà hàng.
- [x] Ghi rõ bốn role hiện có; không dùng SUPER_ADMIN.
- [x] Lập ma trận quyền hiện tại và yêu cầu đích, nêu các quyền chưa thực thi.
- [x] Ghi chính xác Dashboard đang dùng dữ liệu mẫu và auth/admin có API thật.
- [x] Q1: buffet + gọi món; ba gói, món cao cấp ở gói cao nhất, được gọi ngoài gói tại quán.
- [x] Giá 409.000/509.000/559.000đ đã gồm thuế; dưới 1m miễn phí, 1m–1,3m gồm hai mốc trả 60%.
- [x] Chưa áp dụng voucher; chỉ OWNER/ADMIN giảm thủ công.
- [x] Đặt trước 60 phút–30 ngày, dùng bàn 120 phút và dọn 15 phút; giữ trễ 15 phút, gia hạn có báo tối đa 30 phút nếu không ảnh hưởng lượt sau.
- [x] Buffet không cọc, không chọn món trước; món ngoài gói gọi tại quán.
- [x] Booking cần cọc có hạn 15 phút; hết hạn tự hủy/giải phóng; cọc muộn hoàn 100% và hướng dẫn đặt mới.
- [x] Hủy còn ít nhất 30 phút/nhà hàng hủy hoàn 100%; khách hủy dưới mốc mất cọc; xử lý hoàn trong 24 giờ, nhận dự kiến 3–7 ngày làm việc.
- [x] STAFF thu tiền/đóng bàn; OWNER/ADMIN sửa giá, giảm thủ công, duyệt hoàn, xem doanh thu tổng.
- [x] Ví dụ hóa đơn trẻ em, món ngoài gói, buffet không cọc và hủy/hoàn trong đặc tả mục 4.4.
- [x] R1: gọi món có đặt trước trên web cọc 30% tổng tiền món; chỉ đặt bàn không món thì không cọc; bỏ mức 50.000đ/người.
- [x] Chốt /booking có hai lựa chọn, dẫn tới trang buffet và trang gọi món riêng.
- [x] R2: 120 phút từ check-in; gia hạn tới giờ hẹn + 30 phút nếu không ảnh hưởng lượt sau.
- [x] Một bàn buffet dùng chung một gói.
- [ ] R3–R5 còn lại: đồ uống/nước lẩu, phụ phí/tách thuế và no-show/đổi lịch.
- [ ] Nghiệm thu bước 1; không đánh dấu xong khi chính sách vẫn đang chờ.

## 2. Database — hoàn thành thiết kế và triển khai

- [x] Booking có khoảng thời gian; TableAllocation chống overlap bằng PostgreSQL exclusion, gồm thời gian dọn.
- [x] ServiceSession cho booking/khách vãng lai; FoodOrder/FoodOrderItem cho nhiều đợt món và trạng thái bếp.
- [x] Invoice/InvoiceLine, Payment/PaymentEvent/Refund; snapshot, idempotency và chống hoàn vượt tiền thu.
- [x] Ba gói, quan hệ món–gói, nhóm chiều cao; một gói/phiên bàn, giá gồm thuế.
- [x] imageId tùy chọn cho món/nước lẩu, MediaAsset và ảnh nhà hàng/đánh giá; chưa làm upload.
- [x] EmployeeProfile, RestaurantSettings/Closure, Review, Notification, ActivityLog, AiHistory.
- [x] Migration nối lịch sử và migration mở rộng, index/CHECK/trigger; giữ dữ liệu cũ.
- [x] Seed nền giữ dữ liệu đã có; fixture DEMO opt-in và kiểm tra seed lặp.
- [x] Áp dụng DB phát triển; xác minh migration sạch, migration có dữ liệu legacy, 17 kiểm tra ràng buộc.

Chi tiết: [DATABASE_DESIGN.md](DATABASE_DESIGN.md). API transaction, worker hết hạn và UI được thực hiện ở các bước nghiệp vụ tiếp theo, chưa hoàn thành ở bước database.

## 3. Auth và quyền — đã triển khai cho API hiện có

- [x] Đổi/quên/đặt lại mật khẩu; token dùng một lần, xác thực email và gửi lại.
- [x] Email thử lưu cục bộ theo lựa chọn chủ dự án; cấu hình SMTP sẵn, chưa nghiệm thu gửi thực tế.
- [x] Phiên 24 giờ, đăng xuất hiện tại/tất cả, xem/thu hồi phiên; đổi/reset mật khẩu vô hiệu mọi phiên cũ.
- [x] Global JWT guard bảo vệ mặc định, đọc role/trạng thái từ DB; chặn API admin theo role và email đã xác thực.
- [x] Dashboard tách STAFF khỏi doanh thu tổng/sửa giá/giảm thủ công; điều hướng role và yêu cầu xác thực email.
- [x] Hồ sơ/phiên của mình; GET booking và PATCH ghi chú kiểm tra ownership tại query/write.
- [x] Giới hạn tần suất dùng DB, DTO chặn mass assignment, lỗi API thống nhất.
- [x] Test API trực tiếp: sai role, booking người khác, phiên hết hạn/thu hồi, token một lần/đồng thời, rate limit.
- [ ] SMTP production, kiểm thử trình duyệt và phân quyền API nghiệp vụ chưa triển khai: tiếp tục trong bước 5–16, không coi UI mẫu là API thật.

Hướng dẫn dùng email thử, hợp đồng API và giới hạn: [AUTH_SECURITY.md](AUTH_SECURITY.md).

## 4. Nhà hàng và homepage

- [x] API/UI thông tin, giờ phục vụ/ngày nghỉ/chính sách; OWNER/ADMIN đã xác thực email.
- [x] Upload ảnh local, thư viện ảnh, banner/ưu đãi nháp/công bố/thứ tự; xóa ảnh có kiểm tra tham chiếu.
- [x] Homepage lấy nội dung từ API; bản đồ/chỉ đường có nhãn mẫu và tải theo yêu cầu.
- [x] Header theo phiên; menu/booking đã có trang chức năng ở bước 5/7; offers/contact chuyển đúng phần; AI còn thông báo chưa mở.
- [x] Trẻ em trả 60%, giá gồm thuế; loại ưu đãi giảm giá mẫu chưa được công bố.
- [ ] Xác nhận địa chỉ/liên hệ chính thức, kiểm thử browser và lưu ảnh production. Xem [RESTAURANT_CONTENT.md](RESTAURANT_CONTENT.md).

## 5. Thực đơn

- [x] API/UI món/nước lẩu/nồi 1/2/4 ngăn; phân loại theo 10 danh mục hệ thống, upload/chọn ảnh, giá/mô tả/độ cay/dị ứng.
- [x] Ba gói 409K/509K/559K, chọn quyền lợi, món cao cấp theo gói tối thiểu, công bố/ngừng bán; không tự chốt đồ uống/nước lẩu.
- [x] Menu công khai /menu có tìm/lọc; mục Quản lý món Dashboard dùng API thật và có /dashboard/menu.
- [x] STAFF chỉ còn/hết; OWNER/ADMIN sửa giá/quyền lợi; xóa có kiểm tra tham chiếu, ngừng bán vẫn giữ lịch sử.
- [x] Test sửa giá không làm thay đổi BookingItem/FoodOrderItem/InvoiceLine cũ.
- [ ] Nhập/duyệt thực đơn chính thức, chốt đồ uống/nước lẩu và kiểm thử browser. Chi tiết: [MENU_MANAGEMENT.md](MENU_MANAGEMENT.md).

## 6. Bàn

- [x] API/UI thêm/sửa/ngừng bàn/loại bàn/khu vực, sức chứa/bếp/hút khói/phụ phí.
- [x] Sơ đồ bàn và phiên khách vãng lai lưu DB; số khách theo chiều cao, phân công nhân viên.
- [x] Transition backend, chống mở trùng/lịch đặt, dọn 15 phút; chuyển bàn giữ phiên. Chủ dự án chốt chưa gộp bàn.
- [x] Guard đóng bàn yêu cầu hóa đơn thanh toán đủ; hủy phiên mở nhầm chỉ khi chưa phát sinh đơn/hóa đơn.
- [x] Rà soát lại: UI bàn đang giữ booking dẫn tới check-in; kiểm thử vòng đời cấu hình, phân công nhân viên và giữ phiên/trạng thái sau khi khởi động lại API.
- [ ] Kiểm thử trình duyệt và duyệt sơ đồ nhà hàng thực tế. Check-in booking đã nối ở bước 7; thu tiền tiếp tục ở bước 9. Xem [TABLE_MANAGEMENT.md](TABLE_MANAGEMENT.md).

## 7. Booking và Pot Builder

- [x] /booking và hai nhánh buffet/gọi món; chọn ngày giờ, số khách, khu vực/bàn, kiểm tra khả dụng và chống đặt trùng/gửi lặp.
- [x] Buffet không chọn món/nồi trước, không cọc; một gói chung; đặt trước 60 phút–30 ngày.
- [x] Gọi món chỉ đặt bàn không cọc; Pot Builder 1/2/4 ngăn tùy chọn chỉ lưu lựa chọn, không gửi bếp/thu cọc (đã xác nhận).
- [x] Xác nhận/từ chối/hủy/check-in/gia hạn; nhân viên đánh dấu no-show sau hạn giữ. Hoàn tất được bảo vệ bởi hóa đơn đã thanh toán đủ.
- [x] /booking/history chính chủ; Dashboard → Đặt bàn và /dashboard/bookings dùng API, phân trang/lọc trạng thái.
- [ ] Giỏ món đặt trước và cọc 30%: triển khai cùng bước 8–10, không nằm trong Pot Builder lưu lựa chọn.
- [ ] Kiểm thử trình duyệt và duyệt giờ/gói buffet chính thức trước production. Xem [BOOKING_FLOW.md](BOOKING_FLOW.md).

## 8. Gọi món và bếp

- [ ] Đặt món trước trên web cho nhánh gọi món, snapshot đơn và giá làm căn cứ cọc.
- [ ] Gọi thêm tại quán nhiều đợt, món trong/ngoài gói và số lượng hợp lệ.
- [ ] Hủy có lý do/quyền; trạng thái bếp/phục vụ và nhật ký.
- [ ] UI bếp kết nối API; tải lại không mất dữ liệu.

## 9. Hóa đơn và đóng bàn

- [ ] Tính tiền gói + món ngoài gói/gọi riêng tại backend; giá gồm thuế, không cộng 8%; trẻ em trả 60%.
- [ ] Snapshot giá/chính sách, cọc/thu/hoàn/số dư; công thức cọc 30% tiền món đặt trước, không dựa vào số khách.
- [ ] STAFF thu đúng hóa đơn, không sửa giá/giảm thủ công; chống lặp, in/xem lịch sử.
- [ ] Đóng bàn → đang dọn → trống, giữ nguyên lịch sử hóa đơn.

## 10. Thanh toán online

- [ ] Một cổng sandbox, xác minh chữ ký/số tiền/mã.
- [ ] Callback lặp/đến muộn/thất bại; trang kết quả.
- [ ] Hoàn tiền, đối soát và chính sách Q3.

## 11. Nhân viên, khách hàng, cấu hình

- [ ] STAFF và tài khoản theo quyền; khóa/mở, bảo vệ admin cuối cùng.
- [ ] Hồ sơ khách, lịch sử; quản lý chính sách có phiên bản.
- [ ] Nhật ký vận hành và quản trị tài khoản.

## 12. Dashboard và báo cáo

- [ ] API thống kê thay số liệu cố định.
- [ ] Doanh thu/thu/hoàn/cọc, booking, công suất và món bán chạy.
- [ ] Bộ lọc kỳ, xuất báo cáo và giới hạn quyền tài chính.

## 13. Realtime và thông báo

- [ ] Socket.IO hoặc SSE, phân quyền, reconnect.
- [ ] Thông báo website/đã đọc; email xác nhận/nhắc lịch, chống gửi trùng.

## 14. Đánh giá; voucher hoãn

- Voucher chưa áp dụng; chỉ triển khai sau khi có yêu cầu mới, không bắt buộc cho bản hiện tại.
- [ ] Đánh giá sau dịch vụ, ảnh/phản hồi và kiểm duyệt.

## 15. AI và chatbot

- [ ] Gợi ý từ menu thật, kiểm tra kết quả/giá, giới hạn chi phí.
- [ ] Hỗ trợ điền booking và yêu cầu khách xác nhận.
- [ ] Lịch sử, lỗi dịch vụ và thông tin dị ứng đáng tin cậy.

## 16. Kiểm thử và triển khai

- [ ] Test nghiệp vụ từng module và E2E toàn luồng.
- [ ] Responsive, khả năng truy cập, SEO, loading/error/empty.
- [ ] Staging/production, cấu hình bí mật, migration và domain/HTTPS.
- [ ] Giám sát, backup/restore và tài liệu vận hành.
