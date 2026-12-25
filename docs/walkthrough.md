# HotpotHub — Walkthrough và đối chiếu tiến độ

## Rà soát bổ sung bước 6 — 2026-12-11

- Các chức năng bàn/loại/khu vực/phiên/nhân viên/chuyển trạng thái đã đủ phạm vi đã chốt; chưa gộp bàn theo yêu cầu.
- Đã sửa UI bàn đang giữ booking: không hiện mở vãng lai/dọn/bảo trì; dẫn tới check-in. Chọn bàn chuyển lọc thêm sức chứa và trạng thái hiển thị.
- Thêm 3 E2E: vòng đời cấu hình/ngừng sử dụng, phân công nhân viên, giữ trạng thái và phiên qua khởi động lại API. Tổng 61/61 E2E đạt, không schema drift; frontend lint/build, backend test typecheck/lint phần thêm đạt. Chưa kiểm thử trực tiếp trình duyệt/duyệt sơ đồ thật.

## Cập nhật bước 7 — 2026-12-11

- `/booking`, hai nhánh buffet/gọi món và `/booking/history` đã nối API. Dashboard → Đặt bàn hoặc `/dashboard/bookings` tiếp nhận và xử lý booking thật.
- Booking + allocation tạo cùng transaction; requestKey chống gửi lặp; check-in dùng lại allocation và mở phiên 120 phút. Có xác nhận/từ chối/hủy/gia hạn/no-show thủ công và guard hoàn tất sau thanh toán.
- Đã xác nhận: Pot Builder chỉ lưu lựa chọn, không gửi bếp/thu cọc; buffet chọn nồi tại quán; no-show do nhân viên đánh dấu sau hạn giữ. Cọc/đơn món/thanh toán còn ở bước sau, không giả lập thành công.
- Kiểm thử đã đạt 58/58 E2E và 17 kiểm tra database, không schema drift. Chưa kiểm thử trình duyệt. Chi tiết: [BOOKING_FLOW.md](BOOKING_FLOW.md). Các phần dưới là lịch sử các bước trước.
- Migration đặt bàn đã áp dụng vào DB phát triển ngày 2026-12-11; backend build và frontend lint/build thành công, giữ nguyên dữ liệu cũ.

## Cập nhật bước 6 — 2026-12-08

- Dashboard → Bàn và `/dashboard/tables` dùng API/database, không còn thao tác mở/đóng bàn giả lập trong sơ đồ. Loại bàn/khu vực/bàn hỗ trợ thêm, sửa, ngừng sử dụng.
- Phiên vãng lai, số khách, nhân viên, lịch allocation và trạng thái lưu cùng transaction. Chuyển bàn giữ phiên, bàn cũ cần dọn 15 phút; chưa gộp bàn theo lựa chọn chủ dự án.
- API chặn vượt sức chứa, trùng lịch, chuyển trạng thái sai và đóng bàn chưa thanh toán đủ. Luồng thu tiền/check-in booking vẫn thuộc bước 9/7; tổng quan/bếp/booking/hóa đơn cũ còn mẫu.
- Migration thứ 8 thêm khu vực, trạng thái sử dụng và phân công nhân viên, tổng 37 model. Chi tiết, giới hạn và cách thử: [TABLE_MANAGEMENT.md](TABLE_MANAGEMENT.md). Chưa kiểm thử trình duyệt.
- Kết quả: 43/43 E2E (10 test mới cho bàn), 17 kiểm tra DB; không schema drift; seed chạy lại không nhân đôi; frontend lint/build và backend build thành công. Migration đã áp dụng vào database phát triển, không reset dữ liệu.

## Cập nhật bước 5 — 2026-12-08

- `/dashboard/menu` và mục quản lý món trên Dashboard đã dùng API/database: món, nước lẩu, nồi 1/2/4 ngăn và quyền lợi ba gói buffet 409K/509K/559K. OWNER/ADMIN sửa dữ liệu; STAFF chỉ xem và đổi trạng thái bán món/nước lẩu.
- `/menu` là thực đơn công khai có tìm kiếm, danh mục, độ cay, ăn chay, dị ứng và lọc gói buffet; liên kết homepage/header đã trỏ đến trang này. Ảnh dùng thư viện/upload local của bước 4.
- Sửa giá không ghi đè BookingItem, FoodOrderItem hoặc InvoiceLine cũ. Chặn xóa dữ liệu đã có tham chiếu; có thể ngừng bán. Hai migration mới thêm hạng buffet tối thiểu và giữ tham chiếu loại nồi trong booking.
- Thực đơn chính thức và quyền lợi đồ uống/nước lẩu vẫn cần chủ nhà hàng duyệt; không tự công bố gói chưa cấu hình. Chưa kiểm thử trình duyệt. Nghiệp vụ bàn/bếp/thanh toán trên Dashboard vẫn là mẫu, không nằm trong bước này.
- Hướng dẫn API, quy tắc và kiểm thử: [MENU_MANAGEMENT.md](MENU_MANAGEMENT.md). Các mục bước 1–4 bên dưới là lịch sử, không thay thế trạng thái mới này.
- Kiểm tra cuối: 33/33 E2E qua trên schema tạm, không có schema drift; backend build và frontend lint/build thành công. Các kiểm tra bổ sung: 10 unit tests và 17 kiểm tra database qua.

## Cập nhật bước 4 — 2026-12-08

- Quản lý `/dashboard/restaurant` cho OWNER/ADMIN đã xác thực email: thông tin, chính sách, lịch nghỉ, upload/thư viện ảnh, banner/ưu đãi nháp–công bố/thứ tự.
- Homepage đọc API; địa chỉ/liên hệ/giờ chưa chốt được gắn nhãn dữ liệu mẫu. Ảnh lưu backend/uploads, chuyển WebP, chặn SVG/file giả và xóa ảnh đang được tham chiếu.
- Bản đồ tải theo yêu cầu, chỉ đường có nhãn mẫu; header kiểm tra phiên. Menu/offers/contact có route chuyển hướng; booking/AI có trang thông báo chưa mở, không giả lập thành công.
- Migration mới đã áp dụng DB phát triển; 24 E2E, 10 unit tests, 17 kiểm tra DB qua; backend build/typecheck/lint phần mới và frontend lint/build qua. Chưa kiểm thử browser/bản đồ thật; production storage và thông tin chính thức còn chờ.
- Hướng dẫn và giới hạn: [RESTAURANT_CONTENT.md](RESTAURANT_CONTENT.md). Các phần phía dưới ghi lại lịch sử bước 1–3, không thay thế trạng thái mới này.

Ngày rà soát gần nhất: 2026-12-08. Bước 4: xem [RESTAURANT_CONTENT.md](RESTAURANT_CONTENT.md).
Phạm vi cập nhật: bước 1 đối chiếu tài liệu; bước 2 schema/migration/seed; bước 3 auth, email local, phiên, phân quyền và kiểm thử API. Nghiệp vụ vận hành chưa được nối API/UI hoàn chỉnh.

## 1. Kết luận hiện trạng

Nền tảng Next.js/NestJS/Prisma và auth/admin đã có mã nguồn tích hợp. Homepage và Dashboard đã có giao diện. Nghiệp vụ bàn, booking, món, bếp, tính tiền và báo cáo chủ yếu là mẫu phía frontend, chưa có backend tương ứng.

Trang hiện có: /, /login, /register, /dashboard và sáu trang /account, /change-password, /forgot-password, /reset-password, /verify-email, /resend-verification. /booking và /ai-recommendation chưa có trang đích.

## 2. Bằng chứng mã nguồn

| Phần | File | Kết quả đối chiếu |
|---|---|---|
| Backend modules | ../backend/src/app.module.ts | ConfigModule, PrismaModule, AuthModule; chưa có module booking/payment/menu |
| Schema | ../backend/prisma/schema.prisma | 36 model: 32 của bước 2, 3 auth và HomepageContent; xem các tài liệu module |
| Seed | ../backend/prisma/seed.ts | Nhà hàng/món/nồi/bàn mẫu và admin khởi tạo; không ghi mật khẩu vào docs |
| Auth API | ../backend/src/auth/auth.controller.ts | Đăng ký/nhập, mật khẩu/email, hồ sơ, phiên, GET/POST admins |
| Auth service | ../backend/src/auth/auth.service.ts | bcrypt, tạo CUSTOMER mặc định, tạo ADMIN bằng API được bảo vệ |
| JWT | ../backend/src/auth/jwt.strategy.ts | Kiểm tra phiên/role/trạng thái/authVersion từ DB, từ chối JWT cũ/thu hồi/hết hạn |
| Login | ../frontend/src/app/login/login-form.tsx | Lưu token theo remember, điều hướng role quản lý |
| Phiên frontend | ../frontend/src/app/lib/auth-client.ts | Token localStorage/sessionStorage; đăng xuất thu hồi server; xử lý 401 |
| Homepage | ../frontend/src/app/components/restaurant-home.tsx và public-home.tsx | Nội dung API, banner/ưu đãi công bố, nhãn mẫu, bản đồ, header theo phiên |
| Dashboard | ../frontend/src/app/dashboard/dashboard-client.tsx | initialTables/initialBookings/initialMenuItems dùng useState; kiểm tra phiên qua /auth/me |
| Admin UI | ../frontend/src/app/dashboard/admin-management.tsx | Gọi API liệt kê/tạo admin |
| Tests | ../backend/src/auth/mail.service.spec.ts, roles.guard.spec.ts và ../backend/test/auth.e2e-spec.ts | Email local, guard, API auth/ownership/rate limit và token dùng một lần |

## 3. Những giới hạn cần giữ rõ

- Sửa món/check-in/đóng bàn trên Dashboard chưa lưu DB; reload quay lại dữ liệu mẫu.
- closeSelectedTable chỉ đổi trạng thái bàn và thông báo; chưa có bằng chứng thu tiền/hóa đơn.
- “Đã thu hôm nay” có số tiền/giao dịch cố định, không phải báo cáo tài chính thật.
- Giá buffet đã chốt 409K/509K/559K gồm thuế; trẻ 1m–1,3m trả 60%. Dashboard mẫu đã bỏ cộng thêm thuế 8%; nội dung homepage còn cần đồng bộ trong bước 4.
- Buffet không cọc/không chọn món trước là yêu cầu mới; chưa có API booking thực thi.
- ADMIN quản trị admin; STAFF đã bị ẩn Tổng quan/Hóa đơn tổng hợp, sửa giá/thêm món và giảm thủ công. API bàn/menu/hóa đơn chưa có, chưa nghiệm thu ma trận nghiệp vụ của các module này.
- Bước 2 đã bổ sung model hóa đơn/giao dịch/hoàn tiền/review/notification/activity log; voucher hoãn.
- Booking đã có endsAt; TableAllocation chống trùng khoảng giữ bàn; API phải ghi allocation cùng transaction.
- BookingItem cũ giữ để tương thích; FoodOrder/FoodOrderItem mới hỗ trợ nhiều đợt cùng món.
- Auth đã có đổi/quên/reset mật khẩu, xác thực email, phiên DB/thu hồi, local email và test quyền. SMTP production chưa cấu hình/kiểm thử.
- Bước 3 có API booking đọc/ghi chú chính chủ; chưa có tạo/hủy/check-in/thu tiền. Chưa kiểm thử trình duyệt trong lượt này.

## 4. Thay đổi tài liệu lần này

- Viết lại PROJECT_SPEC.md theo một nhà hàng và bốn role, giữ các module cần hoàn thiện.
- Bỏ luồng danh bạ/tìm kiếm/duyệt nhiều nhà hàng và vai trò SUPER_ADMIN khỏi yêu cầu triển khai.
- Thêm bảng quyền đã có và ma trận quyền đích để không đánh đồng UI mẫu với API được bảo vệ.
- Thêm sổ quyết định Q1–Q4 cho giá, thuế/phụ phí, cọc, lịch/hủy/hoàn và quyền thu ngân.
- Thay kế hoạch/checklist 10 bước cũ bằng lộ trình 16 bước đã thảo luận.
- Tách nền tảng đã có khỏi công việc chưa hoàn tất; không đánh dấu toàn bộ auth/database/Dashboard đã xong.
- Ghi lại các bước kiểm chứng cần làm và các giới hạn hiện trạng.

## 5. Kiểm chứng và lịch sử

Các lượt triển khai trước trong hội thoại đã ghi nhận frontend/backend build thành công, lint các file auth/dashboard và 8 backend unit test qua; có kiểm tra đăng nhập admin và API trả 401 khi thiếu token. Đây là kết quả lịch sử, không phải kết quả chạy lại ngày 2026-12-07.

Lượt cập nhật tài liệu bước 1 chỉ đối chiếu source. Kết quả kiểm thử database của bước 2 được ghi riêng bên dưới; chưa kiểm thử cổng thanh toán hoặc trình duyệt.

## 6. Quyết định bổ sung của chủ dự án

Đã đồng bộ các quyết định ngày 2026-12-07 vào đặc tả, kế hoạch và checklist:
- Buffet + gọi món; ba gói 409K/509K/559K với số loại món khác nhau, tôm hùm/cua thuộc gói cao nhất. Món ngoài gói gọi tại quán và tính riêng.
- Giá gồm thuế; dưới 1m miễn phí, từ 1m tới hết 1,3m trả 60%, trên 1,3m giá người lớn. Chưa áp dụng voucher.
- Buffet không cọc, không chọn món trước. Nhánh gọi món được đặt món trên web: cọc 30% tổng giá món đã đặt; chỉ đặt bàn không đặt món thì không cọc. Bỏ hoàn toàn mức 50.000đ/người và mức tối thiểu theo đầu người.
- /booking được thiết kế thành trang chọn hình thức dẫn đến hai trang riêng /booking/buffet và /booking/a-la-carte; các route này chưa được triển khai trong code.
- Đặt trước 60 phút–30 ngày, sử dụng bàn 120 phút + dọn 15 phút, giữ khi trễ 15 phút. Gia hạn có báo tối đa 30 phút nếu không ảnh hưởng lượt sau; đã chốt ăn 120 phút từ check-in, gia hạn tới giờ hẹn + 30 phút; cả bàn cùng gói.
- Booking cần cọc phải trả trong 15 phút; hết hạn tự hủy/giải phóng. Cọc thanh toán muộn hoàn 100%, nhân viên thông báo và hướng dẫn đặt mới.
- Khách hủy còn ít nhất 30 phút được hoàn 100%; hủy còn dưới 30 phút mất cọc. Nhà hàng hủy hoàn 100%. Xử lý hoàn trong 24 giờ, khách nhận dự kiến 3–7 ngày làm việc.
- Cọc hợp lệ khấu trừ hóa đơn. STAFF thu tiền/đóng bàn theo hóa đơn; OWNER/ADMIN sửa giá, giảm thủ công, duyệt hoàn và xem báo cáo tổng.
- Có bảng giá trẻ em và ví dụ tính tiền/hủy/hoàn ở PROJECT_SPEC.md mục 4.4.

## 7. Trạng thái bàn giao bước 1

Phần lớn chính sách đã chốt. R1/R2 đã giải quyết, một bàn cùng gói đã chốt; các chi tiết R3–R5 còn lại được ghi riêng trong [PROJECT_SPEC.md](PROJECT_SPEC.md), không còn để toàn bộ Q1–Q4 ở trạng thái chưa trả lời.

Bước 1 còn R3–R5 về đồ uống/nước lẩu, thuế/phụ phí và no-show/đổi lịch. Bước 2 lưu cấu hình các mục này dạng nullable để không áp đặt chính sách chưa chốt. API quyền STAFF, booking và thanh toán chưa triển khai.

## 8. Bước 2 — Database đã triển khai

- Thêm 22 model vào 10 model cũ, gồm imageId/MediaAsset, phiên bàn, nhiều đợt món, hóa đơn/giao dịch/hoàn tiền, cấu hình/nhân viên và các chức năng hỗ trợ.
- Hai migration mới: reconcile_core để nối migration gốc với schema đã có; expand_operations để mở rộng và thêm ràng buộc SQL.
- Database hiện hữu khớp snapshot baseline trước khi resolve lịch sử; không reset. Đối chiếu giữ nguyên dữ liệu hai tài khoản hiện có.
- Đã chạy migration và seed nền; ba gói buffet ở trạng thái chưa công bố chờ danh sách món. Không seed giao dịch DEMO vào schema ứng dụng.
- Verify trên schema tạm: 17 kiểm tra ràng buộc qua, dựng mới và nâng cấp legacy đều không có schema drift.
- Seed DEMO chạy hai lần không trùng: 3 user, 1 hóa đơn, 1 payment, 2 order trong schema thử; sau đó đã xóa đúng schema tạm.
- Prisma validate/generate, backend build và 8 unit tests qua. Chi tiết/lệnh: [DATABASE_DESIGN.md](DATABASE_DESIGN.md).

## 9. Bước 3 — Auth, phân quyền và email local

- Đổi/quên/reset mật khẩu, xác thực email và gửi lại; link dùng một lần/đúng mục đích/còn hạn, DB lưu hash. Row lock/transaction kiểm soát hai request reset đồng thời.
- AuthSession/authVersion cho phiên 24 giờ, thu hồi từng phiên/tất cả và khi đổi/reset mật khẩu; JWT cũ không có sid yêu cầu đăng nhập lại.
- Global JWT guard bảo vệ mặc định, role/trạng thái lấy từ DB; API admin và booking yêu cầu email xác thực. Hồ sơ/phiên và booking có query/write theo chính chủ, DTO không cho sửa role/giá/cọc/trạng thái.
- Email thử ghi JSON trong backend/.mail-outbox theo lựa chọn người dùng, không gửi SMTP ngoài Internet. Unit test kiểm tra file thực và cấm local mode khi production.
- Thêm sáu trang bảo mật/tài khoản, liên kết từ đăng nhập/homepage/Dashboard. STAFF không thấy doanh thu tổng/sửa giá/thêm món/giảm thủ công; phần nghiệp vụ vẫn có nhãn bản mẫu.
- Migration auth đã áp dụng DB phát triển, không tự đánh dấu xác thực tài khoản cũ. Bộ migration trên schema tạm không có drift.
- Backend build, lint phần auth/test auth, 10 unit test, 17 test E2E (16 auth + health), 17 kiểm tra ràng buộc database đã qua. Frontend lint và production build qua. Test API dùng DB thật trong schema tạm rồi dọn, không reset DB ứng dụng.
- Cập nhật bản vá nhóm HTTP (@nestjs/platform-express/body-parser/multer/proxy-addr/qs) tương thích dependency hiện có. Sau cập nhật, npm audit --omit=dev: 0 cảnh báo. Audit gồm dependency phát triển còn 34 cảnh báo (28 moderate, 4 high, 2 critical); chưa dùng audit fix --force hoặc nâng major ngoài phạm vi.
- Chưa kiểm thử UI trong trình duyệt hoặc gửi/nhận SMTP thật. tsc trực tiếp toàn backend còn vướng file prisma.config.ts cũ import prisma/config không có trong Prisma 5; production build đã loại file này. Có cấu hình test/tsconfig.json để type-check source/test đúng phạm vi.

Hướng dẫn chạy, API, phiên/rate limit và giới hạn triển khai: [AUTH_SECURITY.md](AUTH_SECURITY.md).
