# Đặt bàn và Pot Builder — bước 7

Cập nhật 2026-12-24. Luồng khách đặt bàn → nhân viên tiếp nhận đã nối API/database.

## Quyết định đã xác nhận

- Buffet chỉ đặt bàn và chọn một gói chung; không đặt món/nồi trước, không cọc.
- Gọi món có Pot Builder tùy chọn. Chủ dự án xác nhận **chỉ lưu lựa chọn nồi/nước lẩu, chưa gửi bếp và chưa thu cọc**. BookingBroth.price là snapshot tham khảo, không phải dòng gọi món hay khoản phải thu.
- Không tự đánh dấu khách không đến. STAFF/OWNER/ADMIN xác nhận NO_SHOW sau hạn giữ 15 phút, hoặc 30 phút nếu đã gia hạn; sau đó giải phóng allocation.
- Gọi món tại `/booking/a-la-carte`: thực đơn `/menu` cập nhật mỗi 30 giây và khi quay lại tab. Gửi `items` gồm itemId, quantity, expectedPrice; máy chủ kiểm tra món và giá, lưu BookingItem và tính cọc 30% trên tổng món. Không tính nồi và nước lẩu vào cọc.
- Chỉ khi phát triển (`npm run start:dev` hoặc NODE_ENV=development): cọc mô phỏng tại kết quả hoặc lịch sử trong 15 phút. Quá hạn hệ thống tự hủy, giải phóng bàn và thông báo. Sau cọc vẫn cần nhân viên xác nhận. Không tạo giao dịch thật.

## Trang sử dụng

- `/booking`: chọn buffet hoặc gọi món.
- `/booking/buffet`, `/booking/a-la-carte`: ngày giờ, số khách theo ba nhóm chiều cao, khu vực và bàn phù hợp; thông tin liên hệ; gói buffet hoặc Pot Builder.
- `/booking/history`: lịch sử, chi tiết, trạng thái và hủy booking chính chủ; phân trang 20 dòng.
- Dashboard → Đặt bàn hoặc `/dashboard/bookings`: danh sách thật, lọc trạng thái, xem chi tiết và xử lý. Khách cần đăng nhập/xác thực email để đặt; quản lý cần STAFF/OWNER/ADMIN đã xác thực.
- Danh sách làm mới mỗi 30 giây/focus; chưa realtime. Sau thao tác trạng thái, dữ liệu được đọc lại từ API.
- Kết quả gửi booking là **PENDING — chờ xác nhận**, không hiển thị thành đã được nhà hàng xác nhận.

## API

Tất cả đường dẫn dưới đây có tiền tố `/api`.

| Endpoint | Truy cập / chức năng |
|---|---|
| GET /reservation-options | Công khai: giờ, múi giờ, khu vực, gói/nồi/nước lẩu đang bán; nhãn dữ liệu mẫu |
| GET /reservation-options/availability?at=ISO&guests=N&areaId=… | Công khai: bàn phù hợp, không trả thông tin khách/booking khác |
| POST /reservations | Tạo booking của tài khoản hiện tại; requestKey UUID chống gửi lặp |
| POST /reservations/:id/simulate-deposit | Chính chủ, chỉ đơn mô phỏng trong môi trường phát triển |
| GET /reservations/my?page=1&status=… | Danh sách chính chủ |
| GET /reservations/:id | Chi tiết chính chủ, kể cả người gọi có role quản lý |
| POST /reservations/:id/cancel | Hủy chính chủ, kèm reason |
| GET /management/bookings, GET /management/bookings/:id | STAFF/OWNER/ADMIN |
| POST /management/bookings/:id/actions | CONFIRM, REJECT, CANCEL, CHECK_IN, EXTEND, NO_SHOW, COMPLETE; kèm reason |

API `/bookings/my`, `/bookings/:id` và PATCH ghi chú từ bước auth vẫn được giữ tương thích; các query/write vẫn kiểm tra quyền sở hữu và trạng thái.

## Lịch và tính nhất quán

- Backend kiểm tra đặt trước tối thiểu 60 phút, tối đa 30 ngày; giờ đến phải nằm trong giờ mở cửa, không cần còn đủ 120 phút, hỗ trợ giờ mở qua nửa đêm; kiểm tra lịch nghỉ. Giờ lấy từ cấu hình nhà hàng, vẫn ghi rõ mẫu nếu chưa được duyệt.
- Client nhập giờ nhà hàng; chuyển sang ISO có múi giờ, không lấy ngầm múi giờ máy khách. Backend từ chối chuỗi giờ không có offset.
- Sức chứa tính cả trẻ miễn phí. Không cho bàn/loại/khu vực ngừng sử dụng, bàn bảo trì hoặc lịch xung đột. Bàn hiện đang sử dụng có thể được đặt cho lượt sau nếu lịch phù hợp; check-in vẫn phải chờ trạng thái bàn sẵn sàng.
- Tạo booking và TableAllocation trong cùng transaction, khóa dòng Restaurant giống module bàn; exclusion constraint PostgreSQL bảo vệ trùng lịch ở tầng DB. Tìm bàn chỉ là xem khả dụng, không giữ chỗ; kiểm tra lại khi POST.
- Cùng user + requestKey + nội dung trả lại booking cũ, không tạo thêm. Dùng lại key với nội dung khác trả 409.
- `diningMinutes` tùy chọn cho tìm bàn, đặt bàn và mở bàn vãng lai (1 đến tối đa 120 phút theo cấu hình). Giữ đến khi kết thúc bữa ăn hoặc đóng cửa, tùy mốc đến trước, cộng thêm 15 phút dọn. Hạn đến trễ mặc định là giờ hẹn + 15 phút. Không áp dụng hạn thanh toán 15 phút cho booking không cọc.
- EXTEND chỉ cho booking CONFIRMED, tối đa giờ hẹn + 30 phút, kiểm tra thời lượng đã chọn, giới hạn đến lúc đóng cửa và 15 phút dọn để không ảnh hưởng lượt sau.
- CHECK_IN chỉ từ CONFIRMED, trong hạn giữ, kiểm tra lại lịch/giờ/ngày nghỉ/sức chứa/nồi/nước lẩu/gói đang phục vụ. Nhân viên có thể nhận khách sớm nếu bàn/lịch/giờ phục vụ cho phép. Tạo ServiceSession và **cập nhật allocation cũ**, không tạo một allocation chồng booking của chính khách. Thời gian ăn tính từ check-in thực tế.
- COMPLETE chỉ từ CHECKED_IN và gọi guard đóng phiên của module bàn: hóa đơn PAID, thu đủ sau khoản hoàn, không còn món chờ xử lý. Chuyển bàn được kiểm tra lại bằng bookingId trước khi đóng để tránh đóng nhầm phiên. Không tạo thanh toán giả.
- Hủy/từ chối/no-show chỉ giải phóng allocation chưa check-in của booking tương ứng. Không xóa lịch sử. Dọn bàn vẫn hoàn tất được khi có booking tương lai; không giải phóng booking tương lai đó.

## Pot Builder và lịch sử giá

- Nồi 1/2/4 ngăn: phải chọn đúng một nước lẩu cho mỗi ngăn đánh số liên tiếp từ 1; được chọn cùng một nước lẩu cho nhiều ngăn.
- Không chọn nồi thì danh sách nước lẩu phải rỗng. Kiểm tra nồi/nước lẩu còn bán, thuộc nhà hàng; không nhận giá, tiền cọc hay userId từ client.
- Snapshot tên/giá nước lẩu và tên/phụ phí nồi lưu trong policySnapshot để xem lại; buffet lưu packageSnapshot riêng. Không tạo FoodOrder và không cộng giá Pot Builder vào preorderTotal.
- Dị ứng được hiển thị để khách trao đổi trực tiếp với nhà hàng; không khẳng định tránh hoàn toàn nguy cơ nhiễm chéo.

## Migration, kiểm thử và giới hạn

- Migration `20261208000500_booking_requests`: requestKey/requestHash/packageSnapshot trên Booking và unique userId + requestKey; 37 model, 9 migration. Không reset dữ liệu cũ.
- Migration đã áp dụng vào database phát triển ngày 2026-12-11; 58/58 E2E và 17 kiểm tra DB qua, không schema drift.
- Kiểm thử tự động: quyền truy cập/ownership, input, lead time/giờ mở cửa, sức chứa/ngày nghỉ, hai khách cùng bàn, retry, nồi 1/2/4 ngăn, món ngừng bán, xác nhận/hủy/check-in/no-show/gia hạn, chống chồng lượt sau, bảo vệ phiên và khoản thu.
- Nhật ký và thông báo được lưu DB; chưa có email xác nhận booking, worker gửi thông báo hay màn hình thông báo riêng. Khách theo dõi trong lịch sử.
- Chưa kiểm thử thao tác trực tiếp trong trình duyệt. Cần duyệt dữ liệu nhà hàng, gói buffet chính thức và giờ phục vụ trước khi mở production.
- Dashboard: GET /api/management/tables cấp thông tin bàn, giờ hoạt động, khách sắp đến, số yêu cầu chờ duyệt và món cho bếp. GET /api/management/tables/billing (ADMIN/OWNER) trả 50 hóa đơn mới nhất và tổng thu trừ hoàn trong ngày theo múi giờ nhà hàng. Cọc mô phỏng không phải giao dịch thật.
- POST /api/management/tables/:id/pay (STAFF/OWNER/ADMIN): xác nhận thu tiền mặt tại quán với sessionId và expectedAmount. Lập hóa đơn đã trả một lần cho mỗi phiên, trừ cọc mô phỏng khỏi số tiền ghi nhận tại quán. Không gọi cổng thanh toán. Sau khi thu chỉ cập nhật tiến độ bếp; đóng bàn là bước riêng.
- Chưa có chấm công theo ca, đổi lịch, cổng thanh toán và hoàn tiền thật từ Dashboard.
