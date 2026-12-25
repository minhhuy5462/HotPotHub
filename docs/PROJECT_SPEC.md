# HotpotHub — Đặc tả sản phẩm

Ngày đối chiếu mã nguồn: 2026-12-11.
Trạng thái: đã chốt mô hình buffet + gọi món, giá/nhóm trẻ em, thời lượng bàn, chính sách hủy/hoàn và quyền STAFF. Còn các chi tiết tại mục 4.5 cần làm rõ trước khi nghiệm thu bước 1.

## 1. Phạm vi và nguồn yêu cầu

HotpotHub phục vụ duy nhất một nhà hàng lẩu: xem thông tin/thực đơn, đặt bàn buffet hoặc gọi món, đặt món trước trên web cho nhánh gọi món, chọn nồi/nước lẩu và gọi thêm tại quán, phục vụ tại bàn, thanh toán và quản trị.

Không triển khai danh bạ/tìm kiếm nhà hàng, so sánh khoảng cách giữa nhà hàng, đăng ký/duyệt nhà hàng mới hoặc báo cáo nhiều chi nhánh. Bản đồ chỉ hiển thị vị trí và chỉ đường đến HotpotHub. Tìm kiếm món và lọc bàn vẫn thuộc phạm vi.

Có bốn role trong database: CUSTOMER, STAFF, OWNER, ADMIN. Guest là trạng thái chưa đăng nhập, không phải role lưu trong database. Không bổ sung SUPER_ADMIN; ADMIN được tạo admin theo yêu cầu đã triển khai.

Tài liệu liên quan:
- [Kế hoạch thực hiện](implementation_plan.md): thứ tự và điều kiện nghiệm thu.
- [Checklist tiến độ](task.md): phân biệt đã làm, mô phỏng và chưa làm.
- [Walkthrough](walkthrough.md): bằng chứng mã nguồn và kết quả kiểm tra.

Các mục ghi “yêu cầu đích” chưa đồng nghĩa với đã có trong code. Chính sách chưa chốt phải được giải quyết trước khi triển khai logic phụ thuộc; không lấy giá hoặc thuế mẫu làm mặc định sản xuất.

## 2. Kiến trúc và hiện trạng

Quy tắc giao diện homepage (chốt 2026-12-11): giữ mẫu bố cục/CSS cũ — banner, thanh giá, quick links, ưu đãi, thực đơn, câu chuyện và CTA. Chỉ nối/thêm chức năng, không tự thiết kế lại. Không hiển thị thông báo “DỮ LIỆU MẪU” trên homepage. Cờ isDemo vẫn giữ trong dữ liệu quản trị; thông tin liên hệ chưa xác nhận không được biến thành địa chỉ/chỉ đường chính thức.

- Frontend: Next.js 16.2.10, React 19, TypeScript, App Router, Tailwind CSS và CSS Modules.
- Backend: NestJS 11, TypeScript, Prisma 5, PostgreSQL, JWT, bcrypt, DTO validation.
- API có tiền tố /api. Frontend lấy địa chỉ từ NEXT_PUBLIC_API_URL.
- Cấu hình backend hiện có: DATABASE_URL, JWT_SECRET, FRONTEND_URL, PORT; seed hỗ trợ ADMIN_SEED_EMAIL và ADMIN_SEED_PASSWORD. Không lưu giá trị bí mật trong tài liệu.
- Email xác thực/reset đã có chế độ local (theo lựa chọn chủ dự án) và cấu hình SMTP; SMTP thật chưa kiểm thử. AI, cổng thanh toán, lưu ảnh và realtime chưa được triển khai.

| Phần | Bằng chứng hiện có | Giới hạn |
|---|---|---|
| Cấu trúc dự án | frontend/, backend/, migration và seed | Chưa xác minh hạ tầng production |
| Auth | register/login, hồ sơ, đổi/quên/reset mật khẩu, email, JWT + session DB, thu hồi phiên, rate limit, ownership | Email thử cục bộ; chưa kiểm thử SMTP production hoặc trình duyệt |
| Admin | GET/POST /api/auth/admins, giao diện quản trị viên | Chưa quản lý khóa/mở khóa và phân quyền tài khoản đầy đủ |
| Homepage | API nhà hàng, lịch nghỉ, banner/ưu đãi, upload local, bản đồ và header theo phiên | Thông tin chính thức chưa chốt, gắn nhãn mẫu; chưa kiểm thử browser/production |
| Dashboard | Menu, nội dung nhà hàng, sơ đồ bàn/phiên và danh sách booking đã nối API/database | Tổng quan, bếp và thanh toán còn dữ liệu mẫu/React state |
| Thực đơn | CRUD món/nước lẩu/nồi, quyền lợi ba gói buffet, ảnh, trạng thái bán; /menu có tìm kiếm/bộ lọc | Danh mục dùng 10 enum cố định; chờ duyệt thực đơn chính thức và kiểm thử browser |
| Database | 37 model; 9 migration/index/CHECK/trigger, seed và kiểm tra DB | Gọi món/thanh toán chưa có API hoàn chỉnh |

Bước 6: `/dashboard/tables` và mục Bàn dùng dữ liệu thật, quản lý bàn/loại/khu vực, phiên vãng lai và chuyển bàn. Đã xác nhận chưa gộp bàn; xem [TABLE_MANAGEMENT.md](TABLE_MANAGEMENT.md).

Các trang auth, homepage và Dashboard đã có. Bước 4 thêm /dashboard/restaurant; /offers, /contact chuyển về homepage. Bước 5 thêm /dashboard/menu và /menu công khai. Bước 7 nối /booking, hai nhánh buffet/gọi món, /booking/history và /dashboard/bookings với API/database. /ai-recommendation vẫn chưa mở AI. Chi tiết: [BOOKING_FLOW.md](BOOKING_FLOW.md), [RESTAURANT_CONTENT.md](RESTAURANT_CONTENT.md), [MENU_MANAGEMENT.md](MENU_MANAGEMENT.md).

## 3. Phân quyền

### 3.1 Quyền đã được thực thi trong code

| Thao tác | Guest | CUSTOMER | STAFF | OWNER | ADMIN |
|---|---|---|---|---|---|
| Trang công khai, đăng ký/đăng nhập | Có | Có | Có | Có | Có |
| GET /api/auth/me | Không | Tài khoản mình | Tài khoản mình | Tài khoản mình | Tài khoản mình |
| Truy cập giao diện Dashboard sau kiểm tra /auth/me | Không | Không | Có | Có | Có |
| GET/POST /api/auth/admins | Không | Không | Không | Không | Có |

Đăng ký công khai tạo CUSTOMER. JWT strategy kiểm tra phiên/role/trạng thái tài khoản từ database. OWNER/STAFF/ADMIN đã xác thực email được vào Dashboard; tài khoản chưa xác thực tới /account. Đăng xuất/đổi/reset mật khẩu thu hồi phiên ở server. Phiên cố định 24 giờ.

Dashboard chỉ ADMIN thấy quản trị viên; STAFF không thấy doanh thu tổng, sửa giá/thêm món hoặc giảm thủ công, vẫn có thao tác bàn/bếp và còn–hết món. Nghiệp vụ Dashboard vẫn là dữ liệu mẫu; API nghiệp vụ tương lai phải áp dụng ma trận đích tại backend.

GET/PATCH /auth/me và GET/DELETE phiên chỉ thao tác dữ liệu chính chủ. Booking đã có GET /bookings/my, GET /bookings/:id, PATCH /bookings/:id (chỉ note, PENDING/CONFIRMED); CUSTOMER bị giới hạn userId tại DB query/write, quản lý được truy cập booking trong nhà hàng. API booking/admin và Dashboard yêu cầu email đã xác thực. Global JWT guard mặc định bảo vệ mọi API trừ endpoint Public. Hợp đồng chi tiết và cách thử email: [AUTH_SECURITY.md](AUTH_SECURITY.md).

### 3.2 Ma trận yêu cầu đích

Ký hiệu: “Riêng” = chỉ dữ liệu của tài khoản đó; “Có” = được phép trong phạm vi nhà hàng; “Không” = từ chối. Backend phải kiểm tra quyền và quyền sở hữu dữ liệu, không chỉ ẩn nút frontend.

| Chức năng | Guest | CUSTOMER | STAFF | OWNER | ADMIN |
|---|---|---|---|---|---|
| Xem thông tin, thực đơn, đánh giá công khai | Có | Có | Có | Có | Có |
| Xem khả dụng bàn (không lộ thông tin khách) | Không | Có | Có | Có | Có |
| Sửa hồ sơ, đổi mật khẩu của mình | Không | Riêng | Riêng | Riêng | Riêng |
| Đặt bàn, đặt món trước với nhánh gọi món, xem/hủy booking theo chính sách | Không | Riêng | Có, cho khách | Có | Có |
| Xác nhận/từ chối booking, check-in, mở bàn vãng lai | Không | Không | Có | Có | Có |
| Cập nhật món tại bàn, trạng thái bếp/phục vụ | Không | Không | Có | Có | Có |
| Cập nhật đang dọn → trống | Không | Không | Có | Có | Có |
| Thu tiền theo hóa đơn hệ thống, đóng bàn | Không | Không | Có | Có | Có |
| Thanh toán online của khách | Không | Riêng | Không | Không | Không |
| Xem hóa đơn phục vụ thu tiền | Không | Riêng | Có | Có | Có |
| Sửa giá, món, loại nồi, cấu hình bàn | Không | Không | Không | Có | Có |
| Báo hết món/còn món trong ca | Không | Không | Có | Có | Có |
| Giảm giá thủ công, duyệt hoàn tiền | Không | Không | Không | Có | Có |
| Xem doanh thu tổng, xuất báo cáo | Không | Không | Không | Có | Có |
| Cập nhật nội dung nhà hàng/banner/chính sách | Không | Không | Không | Có | Có |
| Phản hồi đánh giá (voucher chưa áp dụng) | Không | Không | Không | Có | Có |
| Tạo/khóa tài khoản STAFF | Không | Không | Không | Có | Có |
| Quản lý CUSTOMER, OWNER và ADMIN | Không | Không | Không | Không | Có |
| Tạo tài khoản ADMIN | Không | Không | Không | Không | Có |
| Đánh giá sau hoàn tất dịch vụ, AI cá nhân, thông báo | Không | Riêng | Riêng | Riêng | Riêng |
| Xem nhật ký vận hành | Không | Không | Không | Có | Có |
| Xem nhật ký quản trị tài khoản, cấu hình hệ thống | Không | Không | Không | Không | Có |

Nguyên tắc triển khai: OWNER không tự nâng role hoặc quản lý ADMIN/OWNER khác. Không xóa lịch sử tài chính khi khóa tài khoản. Bảo vệ admin hoạt động cuối cùng khỏi bị vô hiệu hóa. Những nguyên tắc này là yêu cầu đích, chưa có API thực thi.

## 4. Quyết định nghiệp vụ

Các quyết định sau do chủ dự án xác nhận ngày 2026-12-07. Quy tắc mới nhất: chỉ nhánh gọi món có đặt món trước mới cọc 30% tổng giá trị món đã đặt. Buffet hoặc chỉ đặt bàn không đặt món đều không cọc. Bỏ hoàn toàn mức cọc 50.000đ/người và mức cọc tối thiểu theo đầu người.

### 4.1 Mô hình, giá và quyền lợi

- Phục vụ cả buffet và gọi món. Một bàn buffet dùng chung một gói. Bàn dùng buffet được gọi thêm món ngoài gói tại quán, tính phí riêng.
- Có ba gói; gói đắt hơn có nhiều loại món hơn. Tôm hùm, cua thuộc quyền lợi buffet gói cao nhất; khách gói thấp có thể gọi riêng ngoài gói theo giá niêm yết.
- Quan hệ món–gói phải được quản lý rõ ràng; danh sách/số lượng loại món cụ thể sẽ được nhập ở bước thực đơn, không tự tạo từ mô tả này.
- Buffet không chọn món trước khi đến quán. Các món gọi thêm ngoài gói cũng gọi tại quán, không đặt trước.
- Khách không dùng buffet được đặt món trước trên web hoặc chỉ đặt bàn rồi chọn món tại quán.
- Trang /booking cho khách chọn hai hướng và đi tới /booking/buffet và /booking/a-la-carte (đã triển khai đặt bàn không cọc). Pot Builder gọi món chỉ lưu lựa chọn, chưa gửi bếp/thu cọc; giỏ món đặt trước/cọc 30% sẽ triển khai riêng.
- Trang buffet chỉ nhập thông tin đặt bàn/gói/số khách, không có giỏ món hoặc bước cọc. Trang gọi món hiện có lựa chọn nồi/nước lẩu không cọc; giỏ món đặt trước tùy chọn là yêu cầu bước sau, chưa triển khai.
- Giá đã bao gồm thuế; không cộng thêm 8% như Dashboard mẫu. Mức thuế để tách phần thuế trên hóa đơn chưa được cung cấp, không suy ra là 0% hay 8%.
- Hiện chưa có voucher; không hiển thị hoặc áp dụng mã giảm giá trong phiên bản này. Giảm giá thủ công chỉ OWNER/ADMIN được thực hiện, có lý do và nhật ký.
- STAFF được thu tiền theo hóa đơn do hệ thống tính và đóng bàn, không sửa giá/giảm giá thủ công/duyệt hoàn hoặc xem doanh thu tổng.

| Nhóm khách theo chiều cao | Gói 409.000đ | Gói 509.000đ | Gói 559.000đ |
|---|---:|---:|---:|
| Dưới 1m | 0đ | 0đ | 0đ |
| Từ 1m đến hết 1,3m | 245.400đ | 305.400đ | 335.400đ |
| Trên 1,3m | 409.000đ | 509.000đ | 559.000đ |

Giảm 40% nghĩa là trả 60% giá gói. Đúng 1m và đúng 1,3m đều thuộc nhóm giá trẻ em. Ưu đãi này áp dụng tiền gói buffet; không tự áp dụng cho món gọi ngoài gói.

### 4.2 Lịch đặt và giữ bàn

| Chính sách | Quyết định |
|---|---|
| Đặt trước tối thiểu | 60 phút |
| Đặt trước tối đa | 30 ngày |
| Thời lượng sử dụng bàn | Tùy chọn, tối đa 120 phút từ check-in hoặc đến giờ đóng cửa |
| Dọn bàn giữa hai lượt | 15 phút |
| Giữ bàn khi đến trễ, chưa báo | 15 phút sau giờ hẹn |
| Khách báo trễ | Cho gia hạn thời gian giữ tối đa 30 phút nếu không ảnh hưởng lượt sau; không tự động cho mọi booking |

Phải kiểm tra cả thời gian sử dụng và dọn bàn khi xếp lịch. Ví dụ khách đến đúng hẹn 18:00: dùng tới 20:00, dọn tới 20:15, lượt tiếp theo sớm nhất 20:15.

Gia hạn giữ bàn tối đa tới giờ hẹn + 30 phút khi khách báo trễ, không cộng thêm 30 phút sau 15 phút mặc định. Không yêu cầu đủ 120 phút trước giờ đóng cửa. Khi đến trễ phải kiểm tra lại khoảng check-in + thời lượng đã chọn (giới hạn đến giờ đóng cửa) + 15 phút dọn với lượt sau; không được tự chồng lịch.

### 4.3 Cọc, hủy và hoàn tiền

| Trường hợp | Quy định |
|---|---|
| Đặt buffet | Không cọc; không chọn món trước |
| Chỉ gọi món, đặt bàn nhưng không đặt món trước | Không cọc |
| Chỉ gọi món, có đặt món trước trên web | Cọc = 30% × tổng giá trị món đã đặt; không có mức tối thiểu theo đầu người |
| Booking có yêu cầu cọc | Hạn thanh toán 15 phút từ khi tạo đơn |
| Hết hạn mà chưa thanh toán | Tự động hủy booking và giải phóng phần giữ chỗ của booking |
| Khách hủy ít nhất 30 phút trước giờ hẹn | Hoàn 100% cọc đã thu |
| Khách hủy còn dưới 30 phút tới giờ hẹn hoặc sau giờ hẹn | Mất cọc; không hoàn theo chính sách thông thường |
| Nhà hàng hủy | Hoàn 100% cọc đã thu, không phụ thuộc mốc 30 phút |
| Cọc được thanh toán sau hạn 15 phút | Hoàn 100%; booking đã hết hạn không được tự khôi phục |
| Xử lý yêu cầu hoàn | Trong 24 giờ |
| Khách nhận tiền hoàn | Dự kiến 3–7 ngày làm việc, tùy ngân hàng/phương thức |
| Khấu trừ cọc hợp lệ | Trừ vào hóa đơn cuối cùng; không phải giảm giá |

Quy ước mốc hủy: còn đúng 30 phút được xếp vào nhánh hoàn 100%; thời điểm nhận yêu cầu tại backend là căn cứ. Không áp dụng mất cọc hoặc hủy vì chưa thanh toán cọc cho booking buffet hoặc booking gọi món không đặt món trước: cả hai đều không yêu cầu cọc.

Khi cọc đến muộn, nhân viên thông báo booking hết hạn, tình trạng hoàn tiền và hướng dẫn khách đặt bàn mới. Chỉ hoàn số tiền thực nhận đã được xác minh, chống hoàn lặp. Phân biệt thanh toán thực sự muộn với callback gửi muộn cho khoản thanh toán đúng hạn; cần đối soát thời điểm từ cổng thanh toán, không chỉ dùng thời điểm nhận callback.

No-show không cọc đã chốt: nhân viên đánh dấu sau hạn giữ 15 phút hoặc 30 phút nếu được gia hạn, giải phóng allocation; không tự hủy. Đổi lịch và xử lý tiền với no-show có cọc còn chờ R5.

### 4.4 Tính tiền và ví dụ nghiệm thu

- Tiền dùng VND nguyên, tính tại backend từ giá đáng tin cậy.
- Tiền gói = tổng số khách từng nhóm nhân giá tương ứng. Món thuộc gói không tính thêm từng đĩa, nhưng vẫn lưu số lượng/trạng thái phục vụ.
- Món ngoài gói/gọi riêng = số lượng nhân đơn giá đã lưu. Hiển thị rõ phí trước khi khách xác nhận gọi.
- Tổng hóa đơn = tiền gói + món tính riêng + phụ phí đã được cấu hình/chốt − giảm thủ công được phê duyệt. Giá đã gồm thuế nên không cộng thêm thuế vào tổng này.
- Chưa có quyết định về phụ phí thì không tự thu phụ phí nồi/bàn/ngày lễ từ seed mẫu.
- Tổng giá trị món đặt trước = tổng (số lượng × đơn giá niêm yết đã gồm thuế) của các món trong đơn đặt trước, tính lại tại backend. Cọc bằng 30% giá trị này, không phụ thuộc số người hay chiều cao; món gọi thêm tại quán không làm phát sinh cọc đặt trước.
- Lưu snapshot đơn món làm căn cứ cọc. Quy tắc sửa giỏ món sau khi tạo booking/đã cọc cần xác định trước khi triển khai chức năng sửa, không tự thay đổi khoản cọc đã thu.
- Còn phải thu = tổng hóa đơn − cọc hợp lệ được áp dụng − các khoản thanh toán khác đã áp dụng. Nếu trả thừa, ghi nhận khoản cần hoàn/trả lại; không xóa số dư bằng cách ép về 0.
- Lưu snapshot gói, món thuộc gói, đơn giá, nhóm khách, thuế, phụ phí, giảm giá và chính sách để thay đổi sau này không sửa hóa đơn cũ.
- Giao dịch thu, hoàn, đóng hóa đơn phải chống lặp. Báo cáo tách tiền thu, cọc đang giữ, cọc hoàn/mất theo chính sách và doanh thu.
- Chỉ đóng bàn khi số dư hóa đơn được giải quyết. Đóng bàn → đang dọn → trống không xóa lịch sử.

Các ví dụ là dữ liệu nghiệm thu, không phải bảng giá món ngoài gói chính thức:

| Kịch bản | Kết quả mong đợi |
|---|---|
| 2 khách trên 1,3m + 1 trẻ đúng 1,3m + 1 trẻ dưới 1m, gói 409.000đ | 2 × 409.000 + 245.400 + 0 = 1.063.400đ; cọc buffet 0đ |
| Nhóm trên gọi thêm 1 món ngoài gói có giá giả định đã gồm thuế 200.000đ | Tổng 1.263.400đ; không cộng thêm 8% |
| 1 trẻ đúng 1m dùng gói 559.000đ | 335.400đ, không miễn phí |
| Booking buffet tạo 12:00, chưa có thanh toán lúc 12:16 | Không hủy theo hạn cọc vì booking này không cần cọc |
| Booking gọi món, chỉ đặt bàn và giỏ món trống | Cọc 0đ; không có bước thanh toán cọc hoặc hủy do hết hạn cọc |
| Gọi món, đặt trước 2 món giá 200.000đ và 1 món giá 100.000đ | Tổng 500.000đ, cọc 150.000đ bất kể số người; nếu không gọi thêm/điều chỉnh thì cuối bữa còn thu 350.000đ |
| Gọi món, tổng món đặt trước 100.000đ, nhóm 4 người | Cọc 30.000đ; không nâng lên 200.000đ theo đầu người |
| Booking có cọc đã xác minh 200.000đ, hẹn 18:00, hủy 17:30 | Hoàn 200.000đ |
| Cùng booking, hủy 17:31 | Mất 200.000đ cọc |
| Nhà hàng hủy cùng booking lúc 17:50 | Hoàn 200.000đ |
| Booking cần cọc tạo 12:00, không trả trước hạn, tiền thực đến 12:16 | Hết hạn/hủy lúc 12:15; hoàn toàn bộ tiền thực nhận, nhân viên hướng dẫn đặt mới |

Các ví dụ có cọc áp dụng nhánh gọi món đặt trước; số người và nhóm chiều cao không tham gia công thức cọc. Mốc 15 phút không áp dụng booking không cọc.

### 4.5 Chi tiết còn mở

| ID | Cần làm rõ | Ảnh hưởng |
|---|---|---|
| R3 | Đồ uống/nước lẩu có trong gói không | Quyền lợi gói và cấu hình thực đơn; đã chốt cả bàn cùng một gói |
| R4 | Phụ phí nào áp dụng, mức thuế để tách hóa đơn, giới hạn giảm thủ công | Cấu hình tài chính; không tự lấy 8%/phụ phí từ dữ liệu mẫu |
| R5 | No-show không cọc đã chốt/triển khai: nhân viên đánh dấu sau hạn giữ, giải phóng bàn. Còn đổi lịch và xử lý tiền khi no-show có cọc | Vòng đời booking |

R2 đã chốt: ăn tối đa 120 phút từ check-in, mốc gia hạn tối đa tính từ giờ hẹn + 30 phút. R3 đã chốt một phần: một bàn dùng chung một gói buffet.

R1 đã giải quyết: hai trang đặt bàn riêng; buffet không cọc/không đặt món; gọi món có đặt trước cọc 30% tiền món, không đặt trước thì không cọc; bỏ cọc theo đầu người.

Danh sách món và giá gọi riêng cụ thể là dữ liệu nhập ở bước thực đơn; không cần bịa số món để hoàn thành tài liệu. Voucher là tính năng hoãn, không phải câu hỏi còn thiếu của bản hiện tại.

### 4.6 Yêu cầu kỹ thuật chung

- Kiểm tra khoảng đặt trước 60 phút–30 ngày, giờ mở cửa/ngày nghỉ, sức chứa, bảo trì và lịch xung đột.
- Transaction bảo vệ đặt trùng, tự hủy và callback chạy đồng thời; chỉ giải phóng chỗ của booking tương ứng.
- Chỉ tạo hạn cọc khi booking thuộc nhánh gọi món và có món đặt trước phải thanh toán cọc. Backend kiểm tra loại booking, giỏ món, giá và tự tính cọc; không nhận giá trị depositRequired tùy ý từ client. Từ chối món đặt trước trong booking buffet.
- Khách chỉ truy cập/hủy booking của mình; nhân viên chỉ thao tác theo quyền.
- Hủy và hoàn tiền là quy trình riêng; trạng thái hoàn thành phải có bằng chứng giao dịch.
- Lưu thời điểm nhất quán; hiển thị lịch phục vụ theo Asia/Ho_Chi_Minh.
- Thông báo rõ tổng tiền đã gồm thuế, món ngoài gói và điều kiện hủy trước khi xác nhận.

## 5. Các module cần hoàn thiện

| Module | Chức năng đích |
|---|---|
| Auth và người dùng | Đăng ký/nhập/xuất, xác thực email, mật khẩu, hồ sơ, khóa tài khoản, quyền sở hữu |
| Nhà hàng và nội dung | Thông tin liên hệ, giờ phục vụ/ngày nghỉ, ảnh, banner, bản đồ/chỉ đường |
| Thực đơn | Nước lẩu, đồ nhúng, sốt, đồ uống, ba gói buffet và món gọi riêng; giá, ảnh, dị ứng, độ cay, còn/hết |
| Bàn và phiên phục vụ | Sức chứa, khu vực, bếp/hút mùi, mở bàn vãng lai, chuyển/gộp nếu được chọn, trạng thái bàn |
| Booking và Pot Builder | /booking chọn hai trang buffet/gọi món riêng; lịch trống, trạng thái và lịch sử; buffet không chọn món trước; nồi 1/2/4 ngăn theo luồng phục vụ |
| Đơn món và bếp | Đặt món trước trên web cho nhánh gọi món, gọi thêm tại quán nhiều đợt; phân biệt trong/ngoài gói, số lượng, ghi chú, hủy có lý do, trạng thái bếp |
| Hóa đơn và giao dịch | Tính tiền backend, thu tiền, đối soát, hoàn tiền, lịch sử, bản in; đóng bàn → dọn → trống |
| Thanh toán online | Một cổng sandbox trước, xác minh chữ ký/số tiền/mã giao dịch, xử lý callback lặp và đến chậm |
| Dashboard | Báo cáo theo ngày/tháng, booking, công suất bàn, món bán chạy và giao dịch thực tế |
| Nhân viên và cấu hình | STAFF thu tiền/đóng bàn theo hóa đơn; OWNER/ADMIN sửa giá, giảm thủ công, duyệt hoàn và xem doanh thu tổng; nhật ký |
| Realtime và thông báo | Đồng bộ bàn/bếp/booking, phân quyền sự kiện, email xác nhận và nhắc lịch |
| Đánh giá | Sau dịch vụ, phản hồi, báo cáo và kiểm duyệt; voucher hoãn, chưa áp dụng trong phiên bản hiện tại |
| AI | Gợi ý từ menu thật theo khẩu vị/dị ứng/ngân sách/số người; chatbot hỗ trợ booking, khách xác nhận trước khi gửi |
| Vận hành | Kiểm thử, responsive, khả năng truy cập, SEO công khai, triển khai, giám sát, sao lưu/khôi phục |

AI không được bảo đảm món an toàn dị ứng chỉ dựa trên suy luận; dùng thông tin nguyên liệu đã quản lý và hướng dẫn khách xác nhận với nhà hàng khi thiếu dữ liệu.

## 6. Dữ liệu và API

### Hiện có

Schema thực tế ở ../backend/prisma/schema.prisma có 35 model: 32 model sau bước 2 (gồm 10 model cũ và các nhóm vận hành), cộng AuthSession/AuthActionToken/AuthRateBucket ở bước 3. Chi tiết cấu trúc, ràng buộc và migration: [DATABASE_DESIGN.md](DATABASE_DESIGN.md), [AUTH_SECURITY.md](AUTH_SECURITY.md).

Booking.tableId được giữ để tương thích; TableAllocation quản lý khoảng giữ chỗ cho cả booking và phiên bàn. FoodOrder/FoodOrderItem hỗ trợ nhiều đợt gọi, BookingItem cũ vẫn giữ dữ liệu lịch sử. Restaurant.code unique kết hợp CHECK code = HOTPOT_HUB bảo đảm một nhà hàng.

API nghiệp vụ hiện có:
- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/me
- GET /api/auth/admins (ADMIN)
- POST /api/auth/admins (ADMIN)

### Database đã triển khai; API còn phải hoàn thiện

- Đã có diningMode, preorderTotal, depositAmount, depositDueAt và policySnapshot. Service tương lai tính cọc 30% theo món, không tạo hạn cọc cho buffet hoặc gọi món không đặt trước.
- Đã có ServiceSession, FoodOrder/FoodOrderItem, Invoice/InvoiceLine, Payment/PaymentEvent/Refund và ActivityLog.
- Đã có ba gói và quan hệ món–gói, nhóm chiều cao và snapshot; seed gói chưa công bố vì danh sách món chưa chốt.
- Đã có review/ảnh/phản hồi, notification, AI history, activity log và imageId tùy chọn cho món/nước lẩu; chưa có API upload. Voucher tiếp tục hoãn.
- API công khai dùng /api/restaurant, /api/menu; API bàn, booking, orders, invoices, payments có kiểm tra quyền.
- Backend tự xác định HotpotHub; không cần bước chọn nhà hàng hoặc tin restaurantId tùy ý từ client.
- Giữ khóa ngoại restaurantId hiện có; chuẩn hóa tên model/DTO theo schema thật khi thiết kế bước 2.
- Không xóa cứng món/bàn/người dùng đã có lịch sử giao dịch; dùng ngừng hoạt động khi cần.

## 7. Luồng và quy tắc trạng thái

- Khách buffet: xem gói → đăng nhập → chọn lịch/số khách/gói → gửi booking không chọn món, không cọc → xác nhận → check-in → chọn nồi/nước lẩu, gọi món trong/ngoài gói tại quán → thanh toán → lịch sử/đánh giá.
- Cổng đặt bàn /booking → chọn “Ăn buffet” hoặc “Gọi món” → trang riêng tương ứng.
- Khách gọi món có đặt trước: /booking/a-la-carte → chọn lịch/số khách → chọn món/số lượng → xem tổng món và cọc 30% → tạo booking → trả cọc trong 15 phút → xác nhận/check-in → phục vụ món đã đặt, gọi thêm nếu cần → thanh toán trừ cọc.
- Khách gọi món không đặt trước: /booking/a-la-carte → chọn lịch/số khách, bỏ qua chọn món → tạo booking không cọc → xác nhận/check-in → gọi món tại quán → thanh toán. Không tạo hạn cọc cho nhánh này.
- Khách vãng lai: STAFF/OWNER/ADMIN mở phiên phục vụ tại bàn trống, không bắt buộc khách tạo tài khoản.
- Booking: PENDING → CONFIRMED → CHECKED_IN → COMPLETED; CANCELLED/REJECTED/NO_SHOW chỉ từ trạng thái được quy trình cho phép.
- Bàn: AVAILABLE → OCCUPIED → CLEANING → AVAILABLE cho khách vãng lai; RESERVED dùng khi giữ bàn phù hợp lịch, không coi bàn đã đặt ngày mai là bận cả hôm nay.
- Món: PENDING → PREPARING → READY → SERVED; quyền hủy/điều chỉnh phụ thuộc trạng thái, có lý do và nhật ký.
- Không sửa âm thầm hóa đơn đã chốt; điều chỉnh/hoàn phải có lịch sử.
- Transition cụ thể phải có DTO, kiểm tra quyền, transaction và test trước nghiệm thu module.

## 8. Tiêu chuẩn nghiệm thu

Mỗi module cần API, DTO, service, Prisma query/migration khi cần, UI gọi API, kiểm tra quyền và kiểm thử nghiệp vụ phù hợp. Dữ liệu mẫu và thao tác chỉ trong React state không đạt tiêu chí hoàn thành nghiệp vụ.

Bước 1 chỉ hoàn tất khi:
- Phạm vi một nhà hàng, role và ma trận quyền được thống nhất.
- Các quyết định đã chốt tại mục 4 được giữ nhất quán; các mục R3–R5 còn mở được giải quyết hoặc xác định rõ phạm vi/cấu hình trước triển khai.
- Có ví dụ hóa đơn và tình huống hủy/hoàn với kết quả mong đợi theo chính sách đã chốt.
- Các tài liệu cùng dùng một bộ quyết định; mọi khác biệt với code được ghi thành việc cần làm.

Bước 2 đã triển khai schema/migration/seed và xác minh database; chưa đồng nghĩa có API hoặc UI nghiệp vụ. Các quyền/chính sách còn cần service kiểm tra như mô tả trong DATABASE_DESIGN.md.
