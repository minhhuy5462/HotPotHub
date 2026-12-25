# Quản lý thực đơn — bước 5

Cập nhật 2026-12-08. Màn hình **Dashboard → Quản lý món** dùng API/database thật; cũng truy cập được tại `/dashboard/menu`. Thực đơn khách hàng: `/menu`.

## Sử dụng

- OWNER/ADMIN đã xác thực email: thêm/sửa/xóa món chưa được dùng; sửa giá, ảnh, mô tả, độ cay, dị ứng, nhóm món và còn/hết. STAFF chỉ xem và báo còn/hết món/nước lẩu.
- Món được phân vào 10 danh mục hệ thống: thịt, hải sản, rau, nấm, đậu phụ, mì, đồ uống, tráng miệng, sốt, khác. Có thể đổi danh mục của từng món; chưa có CRUD danh mục tùy ý ngoài enum hiện có.
- Nước lẩu có hương vị, giá gọi riêng, ảnh, độ cay, dị ứng và trạng thái. Nồi chỉ cho phép 1/2/4 ngăn, có phụ phí VND và ngừng phục vụ.
- Upload ảnh ngay trong biểu mẫu món/nước lẩu, sau đó chọn ảnh trong thư viện. Dùng API upload local đã có ở bước 4; ảnh chưa gắn vào món không tự bị xóa.
- Trang khách hàng có tìm theo tên/mô tả không phân biệt dấu, lọc danh mục, món chay, độ cay tối đa, loại trừ chất dị ứng và gói buffet. Các bộ lọc kết hợp với nhau. Món/nguyên liệu tạm hết không xuất hiện trong danh sách đang phục vụ.
- Dữ liệu được đọc lại khi tải trang hoặc dùng nút Tải lại; chưa có realtime. Khi backend lỗi hiển thị lỗi, không quay về thực đơn giả.
- Nhãn dữ liệu mẫu từ thông tin nhà hàng vẫn được giữ. Các trang bàn/bếp/hóa đơn của Dashboard còn dùng dữ liệu mẫu, không bị coi là đã nối API chỉ vì menu đã có API.

## Ba gói buffet

- Quản lý ba gói seed `BUFFET_409000`, `BUFFET_509000`, `BUFFET_559000`. Không bổ sung combo riêng hoặc gói thứ tư. API không cho sửa giá gói/mốc chiều cao/tỷ lệ trẻ em qua payload quản lý gói.
- Giá đã gồm thuế; trẻ dưới 1m miễn phí, 1m–1,3m trả 60%, trên 1,3m trả đủ giá. Không cộng thêm 8%.
- Chọn rõ từng món/nước lẩu thuộc gói; không tự suy ra mọi món đủ điều kiện là đã nằm trong gói. Món ngoài gói vẫn gọi riêng tại quán theo giá menu.
- Mỗi món có `minimumBuffetPrice` (409K/509K/559K). Không thể đưa món vào gói thấp hơn giá trị này. Tên có từ “tôm hùm”/“cua” được kiểm tra thêm để yêu cầu mốc 559K; đây là kiểm tra nhập liệu, không thay thế việc quản lý tự phân loại các món cao cấp khác.
- Gói đang công bố phải có ít nhất một loại món; trong các gói cùng công bố, gói đắt hơn phải có nhiều loại món hơn. Không bắt buộc gói cao là tập bao hàm của gói thấp vì yêu cầu chỉ chốt số lượng khác nhau. Số loại được tính theo quyền lợi đã cấu hình, kể cả món đang tạm hết.
- Quyền lợi đồ uống/nước lẩu còn chưa được chủ dự án chốt: giữ null và công khai “Chưa xác nhận” khi chưa nhập. Muốn chọn đồ uống/nước lẩu trong gói phải xác nhận bao gồm tương ứng. Khi công bố gói đã xác nhận bao gồm thì phải có ít nhất một lựa chọn tương ứng.
- Sửa quyền lợi dùng transaction và khóa nhà hàng để không ghi đồng thời tạo cấu hình gói mâu thuẫn. Nâng gói tối thiểu của một món phải gỡ món khỏi các gói thấp trước. Đổi món thành đồ uống cũng phải phù hợp cờ bao gồm đồ uống ở các gói đang chứa món đó.
- Gói seed chưa có danh sách món vẫn ở trạng thái chưa công bố; không tự mở bán dữ liệu chưa được duyệt.

## API (tiền tố /api)

| API | Quyền |
|---|---|
| GET /menu | Công khai; chỉ món/nước lẩu/nồi/gói đang phục vụ; trả dữ liệu cần cho tìm/lọc ở client |
| GET /management/menu | STAFF/OWNER/ADMIN đã xác thực email; gồm cả ngừng bán |
| POST /management/menu/items, /broths, /pots | OWNER/ADMIN |
| PATCH /management/menu/items/:id, /broths/:id, /pots/:id | OWNER/ADMIN; DTO đầy đủ, chặn thuộc tính ngoài danh sách |
| DELETE /management/menu/items/:id, /broths/:id, /pots/:id | OWNER/ADMIN, chỉ dữ liệu chưa có tham chiếu |
| PATCH /management/menu/items/:id/availability, /broths/:id/availability | STAFF/OWNER/ADMIN; chỉ nhận isAvailable, không nhận giá |
| PATCH /management/menu/packages/:id | OWNER/ADMIN; tên, quyền lợi, công bố/ngừng bán |

Public menu đang trả danh sách toàn bộ trong một request cho quy mô một nhà hàng, bộ lọc chạy phía client. Cần phân trang/tìm phía server nếu quy mô thực đơn tăng lớn. Bộ lọc dị ứng dựa trên nội dung đã nhập, không đảm bảo tránh nhiễm chéo; UI nhắc xác nhận với nhân viên.

## Bảo toàn lịch sử

- API giá chỉ sửa DippingItem/HotpotBroth/PotType, không cập nhật BookingItem.unitPrice, FoodOrderItem.unitPrice/nameSnapshot hoặc InvoiceLine.unitPrice/description/snapshot.
- Xóa khóa dòng và kiểm tra tham chiếu trong cùng transaction. Có đơn/gói/booking/phiên bàn liên quan trả 409 và hướng dẫn ngừng bán; không cascade xóa lịch sử.
- Migration `20261208000200_menu_tiers` thêm minimumBuffetPrice/CHECK. Migration `20261208000300_preserve_booking_pot` đổi FK Booking.potTypeId từ SET NULL sang RESTRICT để không mất loại nồi của booking cũ. Không thêm model, vẫn 36 model.
- Các API tạo đơn/hóa đơn ở bước 7–9 chưa triển khai: khi tạo phải snapshot giá/quyền lợi/phụ phí tại thời điểm giao dịch. Bước này chứng minh dữ liệu lịch sử đã có không bị sửa theo giá danh mục, chưa phải hoàn thành service tính tiền.

## Kiểm tra

Chạy `npm run test:types`, `npm run test:auth`, `npm run db:verify`, `npm test -- --runInBand` và `npm run build` trong backend; frontend chạy `npm run lint` và `npm run build`.

Test API menu chạy DB thật ở schema tạm: phân quyền trực tiếp, STAFF không sửa giá, metadata/ảnh, còn–hết, nước lẩu/nồi, gói cố định/món cao cấp, rollback quyền lợi không hợp lệ, xóa dữ liệu được tham chiếu và giữ giá ở cả ba bảng lịch sử. Chưa kiểm thử thao tác trong trình duyệt ở lượt này.
