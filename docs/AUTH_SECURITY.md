# Đăng nhập, phân quyền và email thử

## Tạm dừng xác thực email — 2026-12-11

Xác thực email hiện mặc định **tắt** (`EMAIL_VERIFICATION_ENABLED=false` trong backend). Tài khoản mới và cũ chưa xác thực có thể dùng đặt bàn/Dashboard theo quyền hiện tại; đăng ký và tạo admin không phát hành token hoặc gửi email xác thực. API gửi lại/xác thực trả thông báo tạm dừng, không thay đổi dữ liệu. Đăng nhập, phân quyền, trạng thái tài khoản, quản lý phiên và email đặt lại mật khẩu vẫn hoạt động.

Backend trả `emailVerificationRequired` trong phản hồi đăng ký/đăng nhập và `/auth/me` để giao diện áp dụng cùng chính sách. Không tự đánh dấu `emailVerifiedAt`; dữ liệu xác thực cũ được giữ nguyên.

Để bật lại, đặt `EMAIL_VERIFICATION_ENABLED=true` trong `backend/.env` rồi khởi động lại backend. Tài khoản chưa xác thực sẽ cần xác thực lại trước khi dùng API nghiệp vụ; yêu cầu gửi email tại `/account`. Hướng dẫn và điều kiện xác thực dưới đây áp dụng khi công tắc đã bật. `npm run test:auth` kiểm tra chế độ bật và có bài kiểm tra riêng cho tạm dừng/bật lại.

Cập nhật 2026-12-07 — bước 3, áp dụng cho các API đã triển khai. Các API vận hành bàn/bếp/hóa đơn/báo cáo chưa tồn tại, không được coi là đã nghiệm thu phân quyền nghiệp vụ.

## Chạy và thử email trên máy

1. Backend: `cd D:\Project\backend`, chạy `npm run start:dev`.
2. Frontend: `cd D:\Project\frontend`, chạy `npm run dev`.
3. Đăng ký, hoặc đăng nhập tài khoản cũ rồi mở `/account` → **Gửi email xác thực**.
4. Mở file JSON mới nhất đúng email của bạn trong `D:\Project\backend\.mail-outbox`. Sao chép liên kết trong trường `text` vào trình duyệt, nhấn **Xác nhận**. File này là email thử, không gửi ra Internet.
5. Thử `/forgot-password`, mở email đặt lại mật khẩu mới nhất, nhập mật khẩu mới. Mọi phiên cũ bị thu hồi.

Mặc định khi chưa cấu hình `MAIL_TRANSPORT`, backend dùng local. Thư được lưu theo thư mục chạy backend; `.mail-outbox/` đã được gitignore và không có endpoint đọc thư. File chứa liên kết bí mật: không commit, không chia sẻ, không đưa thư mục vào public/static. Quyền file Unix được đặt 600/700; trên Windows cần bảo vệ bằng quyền tài khoản/thư mục của hệ điều hành. Xóa email thử khi không cần nữa.

Tài khoản cũ không tự động được đánh dấu đã xác thực. JWT cũ không có session ID sẽ bị từ chối; cần đăng nhập lại. Tài khoản chưa xác thực vẫn được đăng nhập, sửa tên, đổi mật khẩu, quản lý phiên và yêu cầu email; không được dùng booking hoặc API quản trị admin. Sau xác thực có thể vào `/account` để mở Dashboard theo role.

## API và quyền đang thực thi

Tất cả đường dẫn dưới đây có tiền tố `/api`. Global JWT guard bảo vệ mặc định; chỉ endpoint gắn `@Public()` được bỏ qua xác thực. Các module mới phải khai báo thêm role/ownership phù hợp, không chỉ dựa vào global guard.

| API | Ai được gọi / điều kiện |
|---|---|
| GET / | Health công khai |
| POST /auth/register, /auth/login | Công khai, giới hạn tần suất; đăng ký chỉ tạo CUSTOMER |
| POST /auth/forgot-password, /auth/resend-verification | Công khai, giới hạn tần suất; cùng phản hồi dù email không tồn tại |
| POST /auth/reset-password, /auth/verify-email | Công khai, token một lần đúng mục đích/còn hạn; giới hạn tần suất |
| GET/PATCH /auth/me | Phiên hợp lệ; chỉ hồ sơ của mình, chỉ sửa fullName |
| POST /auth/change-password | Phiên hợp lệ + đúng mật khẩu hiện tại; giới hạn tần suất |
| POST /auth/logout, /auth/logout-all | Thu hồi phiên hiện tại / tất cả phiên của mình |
| GET /auth/sessions, DELETE /auth/sessions/:id | Chỉ xem/thu hồi phiên của mình; ID người khác trả 404 |
| GET/POST /auth/admins | Chỉ ADMIN đã xác thực email; POST có giới hạn tần suất |
| GET /bookings/my | Đã xác thực email; tối đa 100 booking mới nhất của mình |
| GET /bookings/:id | CUSTOMER chỉ booking của mình; STAFF/OWNER/ADMIN xem trong nhà hàng |
| PATCH /bookings/:id | Cùng phạm vi sở hữu; chỉ note tối đa 1000 ký tự và trạng thái PENDING/CONFIRMED |

Booking ở bước này chỉ có đọc/cập nhật ghi chú để thực thi và kiểm chứng ownership. Chưa có tạo/hủy/check-in, thay đổi giỏ món, thu tiền hay hoàn tiền; không dùng PATCH note để vượt vòng đời booking. DTO chặn mọi thuộc tính ngoài danh sách (role, userId, giá, cọc, trạng thái…).

Dashboard kiểm tra `/auth/me` trước khi render, kiểm tra lại mỗi 30 giây và khi lấy focus. ADMIN được mở quản trị viên; OWNER không được quản trị ADMIN. STAFF vào sơ đồ bàn, có bàn/đặt bàn/bếp/còn–hết món; không thấy Tổng quan, Hóa đơn tổng hợp, nút sửa giá/thêm món hoặc giảm thủ công. Thu tiền theo bàn vẫn là mô phỏng, chưa gọi API. Dữ liệu tĩnh không phải dữ liệu bí mật được bảo vệ chỉ bằng ẩn UI; khi nối nghiệp vụ phải chặn quyền tại API và không trả số liệu tài chính cho STAFF.

## Quy tắc bảo mật

- Phiên cố định 24 giờ, không refresh tự động. JWT HS256 chứa user ID/session ID; mỗi request kiểm tra phiên, hạn, trạng thái và phiên bản xác thực trong DB, lấy role hiện tại từ DB.
- Đăng xuất thu hồi trên server rồi xóa storage. Mất mạng không báo đăng xuất thành công. Đổi/đặt lại mật khẩu thu hồi mọi phiên và token hành động chưa dùng; `authVersion` ngăn phiên được tạo đồng thời từ thông tin đăng nhập cũ.
- Token email ngẫu nhiên 32 byte, DB chỉ lưu SHA-256. Xác thực hết hạn 24 giờ, reset hết hạn 30 phút. Gửi lại làm link trước cùng mục đích vô hiệu. Transaction và row lock bảo đảm không dùng cùng link hai lần, kể cả request đồng thời.
- Liên kết đặt token trong URL fragment (`#token=...`), không query; frontend chỉ gửi POST khi người dùng xác nhận, không tự tiêu thụ token khi mở trang. Xóa fragment sau thành công.
- Bcrypt cost 12; mật khẩu mới ≥8 ký tự, có hoa/thường/số, ≤72 byte để tránh bcrypt cắt ngầm dữ liệu Unicode.
- Rate limit chia theo endpoint: 20 request/IP/15 phút; thêm 5 request/email chuẩn hóa/15 phút nếu body có email. Bucket nguyên tử trong PostgreSQL, dùng chung giữa các process; không tin header X-Forwarded-For do client gửi. Giới hạn tính cả request thành công, phù hợp phát triển; cần hiệu chỉnh trước production để tránh gây khó cho mạng NAT dùng chung.
- Lỗi có `{statusCode, code, message}`; không trả stack/chi tiết DB hoặc token. Frontend xử lý 401 bằng xóa phiên và chuyển đăng nhập.
- Giữ cơ chế Bearer token trong sessionStorage/localStorage theo tùy chọn nhớ đăng nhập hiện có. Đây không phải HttpOnly cookie; cần chống XSS/CSP trước production và đánh giá chuyển BFF/HttpOnly cookie kèm CSRF riêng. Không nhận role từ storage làm quyền backend.

## Kiểm thử và triển khai

```powershell
cd D:\Project\backend
npm test -- --runInBand
npm run test:types
npm run test:auth
npm run db:verify
npm run build
cd D:\Project\frontend
npm run lint
npm run build
```

`test:auth` tạo schema PostgreSQL tạm ngẫu nhiên, chạy toàn bộ migration và test HTTP qua Nest thật, sau đó dọn schema tạm; không xóa dữ liệu ứng dụng. Bộ test tự từ chối fixture nếu chạy trong schema ứng dụng. Mock chỉ dịch vụ gửi email, không mock guard/DB/mật khẩu. Unit test email riêng xác minh file JSON thực và cấm local mail ở production.

Migration bổ sung: `20261207000300_auth_security` (User.emailVerifiedAt/authVersion, AuthSession, AuthActionToken, AuthRateBucket và index). Đã áp dụng vào DB phát triển; không tự xác thực hoặc đổi mật khẩu user cũ.

Trước production: cấu hình SMTP thật theo `backend/.env.example`; `NODE_ENV=production` bắt buộc `MAIL_TRANSPORT=smtp`. Chưa kiểm thử gửi/nhận SMTP ngoài Internet. Dùng HTTPS, JWT secret ngẫu nhiên mạnh, giới hạn quyền DB, kiểm tra proxy tin cậy trước khi cấu hình trust proxy. Lên lịch dọn bucket hết hạn/token đã hết hạn/phiên thu hồi theo chính sách lưu trữ; hiện chưa có worker dọn định kỳ. Rà soát dependency audit trước phát hành. Chưa kiểm thử tương tác giao diện bằng trình duyệt ở lượt này.
