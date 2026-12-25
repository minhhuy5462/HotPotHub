# Thông tin nhà hàng và homepage — bước 4

## Điều chỉnh giao diện ngày 2026-12-11

Theo yêu cầu mới, homepage khôi phục bố cục trước khi nối CMS từ bản Git gốc, giữ `home.module.css`/Tahoma. Nối API vào các khối cũ; banner gốc hiển thị ngay cả khi API chưa sẵn sàng. Header theo phiên, thực đơn và đặt bàn vẫn hoạt động. Không còn thông báo dữ liệu mẫu trên homepage; không thay đổi isDemo trong DB. Liên hệ/bản đồ/chính sách nằm ở mục mở rộng phía dưới; khi thông tin liên hệ chưa xác nhận chỉ hiển thị “Thông tin liên hệ đang cập nhật”, không chỉ đường đến địa chỉ chưa xác nhận. Không phục hồi các cam kết giảm giá/tặng quà cũ chưa được công bố.

Ngày triển khai: 2026-12-08. Chủ dự án chọn lưu ảnh tại `backend/uploads` khi phát triển; địa chỉ/liên hệ/giờ mở cửa chưa chốt, giữ nhãn **DỮ LIỆU MẪU**.

## Cách sử dụng

1. Khởi động backend và frontend như bình thường.
2. Đăng nhập OWNER/ADMIN đã xác thực email → Dashboard → **Nhà hàng & homepage**, hoặc `/dashboard/restaurant`.
3. Sửa thông tin nhà hàng, giờ phục vụ (giờ Việt Nam), phần giới thiệu/chính sách. Giữ chọn **Đây là dữ liệu mẫu** cho đến khi thông tin chính thức được xác nhận.
4. Upload JPEG/PNG/WebP, chọn ảnh trong biểu mẫu banner/ưu đãi. Nội dung mới mặc định là bản nháp; chọn **Công bố trên homepage** để hiển thị. Có thể sửa thứ tự, gỡ công bố hoặc xóa.
5. Tải lại homepage để xem nội dung vừa lưu. Không còn tự công bố ưu đãi giảm 10%/20% từ bản mẫu cũ.

Thông tin chính sách là văn bản hiển thị, không sửa quy tắc tính tiền/booking trong RestaurantSettings. Nội dung ưu đãi cũng không tự tạo voucher hoặc giảm giá hóa đơn.

## API

Tất cả đường dẫn dưới tiền tố `/api`:

| API | Quyền / ý nghĩa |
|---|---|
| GET /restaurant | Công khai: thông tin, lịch nghỉ chưa kết thúc, nội dung đã công bố, gói buffet đã mở bán và nước lẩu đang phục vụ |
| GET/PATCH /management/restaurant | OWNER/ADMIN đã xác thực email; sửa thông tin với updatedAt để phát hiện dữ liệu đã bị người khác thay đổi |
| POST /management/restaurant/closures | Thêm khoảng đóng cửa; kết thúc phải sau bắt đầu |
| DELETE /management/restaurant/closures/:id | Xóa lịch nghỉ; muốn đổi lịch thì xóa lịch cũ và thêm khoảng mới |
| POST /management/restaurant/content | Tạo banner/ưu đãi; banner công bố bắt buộc có ảnh |
| PATCH/DELETE /management/restaurant/content/:id | Sửa/công bố/gỡ công bố/xóa nội dung |
| GET/POST /management/restaurant/media | Thư viện ảnh và upload multipart trường file |
| PATCH/DELETE /management/restaurant/media/:id | Sửa mô tả ảnh/xóa ảnh không còn được tham chiếu |
| GET /media/:id | Đọc ảnh WebP công khai theo ID; không đọc file theo đường dẫn người dùng cung cấp |

STAFF/CUSTOMER không được vào quản lý hoặc gọi các API ghi trực tiếp. Public API không trả bản nháp, người dùng, giao dịch hoặc cấu hình nội bộ. DTO chặn thuộc tính ngoài danh sách.

## Lưu trữ ảnh

- Dung lượng đầu vào tối đa 5 MB; chỉ JPEG/PNG/WebP tĩnh, tối đa 25 triệu pixel. Không tin tên file hoặc MIME do trình duyệt khai báo; sharp kiểm tra/giải mã rồi chuyển WebP, loại metadata, giới hạn cạnh 2560px.
- Tên file do server tạo UUID; đường dẫn mặc định `backend/uploads` khi chạy từ backend. `UPLOAD_DIR` có thể chỉ định thư mục khác khi kiểm thử/triển khai.
- Không mở static directory: ảnh được đọc qua ID database; response `image/webp` và `nosniff`. Ảnh tải lên là tài sản công khai kể cả khi chưa gắn vào banner; không dùng thư viện này cho ảnh riêng tư/giấy tờ.
- Ảnh đang tham chiếu bởi banner/ưu đãi/món hoặc quan hệ khác không thể xóa (409). Khi DB ghi ảnh thất bại, file vừa tạo được dọn.
- `uploads/` đã được gitignore. Backup database và uploads cùng nhau; trước production cần persistent volume/object storage, giới hạn tổng dung lượng, rate limit upload và tác vụ dọn file mồ côi. Xóa file có thể thất bại khi hệ điều hành khóa file; bản ghi bị xóa thì API không còn phục vụ file đó.

## Homepage, bản đồ và liên kết

Homepage lấy dữ liệu API khi tải trang, không cache dữ liệu quản lý. Nếu backend lỗi, hiển thị lỗi và nút thử lại; không âm thầm thay bằng thông tin liên hệ giả. Khi chưa có banner công bố, dùng ảnh nền hiện có với nhãn **Ảnh minh họa**; tiêu đề/giới thiệu vẫn lấy từ database.

Bản đồ Google chỉ tải khi người dùng bấm xem; chỉ đường mở tab mới. Địa chỉ mẫu được gắn nhãn rõ ngay tại bản đồ, không tự xác nhận đó là vị trí thật. Liên hệ mẫu không có nút gọi/email để tránh sử dụng nhầm.

Header xác minh phiên qua /auth/me khi mở trang, focus/storage change và mỗi 30 giây; hiển thị tài khoản/Dashboard theo role, đăng xuất thu hồi phiên server. Không dựa vào role lưu ở trình duyệt.

- `/offers`, `/contact` chuyển về phần nội dung tương ứng trên homepage. Từ bước 5, `/menu` là trang thực đơn riêng đọc API, có tìm kiếm và bộ lọc.
- Từ bước 7, `/booking` và hai nhánh buffet/gọi món đã tạo booking thật không cọc; xem [BOOKING_FLOW.md](BOOKING_FLOW.md).
- `/ai-recommendation` có trang thông báo chưa mở AI và liên kết về menu.
- Đây là xử lý liên kết chưa có chức năng ở bước 4, **không phải hoàn thành bước 7/15**.

## Database và kiểm chứng

Migration `20261208000100_restaurant_content`: Restaurant.isDemo (mặc định true), policies và bảng HomepageContent, FK/index/CHECK. Giữ nguyên dữ liệu cũ, không tự công bố khuyến mãi mẫu. Tổng 36 model Prisma.

`npm run test:auth` chạy cả test auth và test restaurant trên schema tạm; test upload ghi vào thư mục tạm riêng và dọn sau test, không sửa uploads thực. `npm run db:verify` kiểm tra toàn bộ migration/ràng buộc. Chạy thêm backend build/typecheck, frontend lint/build. Chưa kiểm thử giao diện hoặc bản đồ qua trình duyệt trong lượt này; cần kiểm tra địa chỉ chính thức và hạ tầng lưu ảnh trước production.

Kết quả lần này: 24 E2E (7 restaurant + 16 auth + health), 10 unit test, 17 kiểm tra DB qua; migration không có drift. Backend build/typecheck/lint phần mới và frontend lint/build qua. `npm audit --omit=dev` backend: 0 cảnh báo; audit đầy đủ vẫn còn cảnh báo dependency phát triển đã ghi trong walkthrough bước 3.
