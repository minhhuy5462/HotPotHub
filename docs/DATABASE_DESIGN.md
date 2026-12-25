# HotpotHub — Thiết kế database bước 2

Cập nhật 2026-12-07. Nguồn cấu trúc chính: [schema.prisma](../backend/prisma/schema.prisma).
Thiết kế bước 2 có 32 model Prisma; giữ 10 model cũ và thêm 22 model. Bước 3 bổ sung AuthSession/AuthActionToken/AuthRateBucket; User có emailVerifiedAt/authVersion. Bước 4 thêm HomepageContent và Restaurant.isDemo/policies, tổng hiện tại 36 model. Xem [AUTH_SECURITY.md](AUTH_SECURITY.md), [RESTAURANT_CONTENT.md](RESTAURANT_CONTENT.md). Quản lý nhà hàng/homepage đã nối API; Dashboard bàn/bếp/hóa đơn vẫn là mẫu.

## 1. Nhóm dữ liệu

| Nhóm | Model |
|---|---|
| Tài khoản/nhân viên | User, EmployeeProfile |
| Nhà hàng/cấu hình | Restaurant, RestaurantSettings, RestaurantClosure |
| Hình ảnh | MediaAsset, RestaurantImage, ReviewImage |
| Menu | HotpotBroth, DippingItem, PotType, BuffetPackage, BuffetPackageItem, BuffetPackageBroth |
| Bàn/lịch | TableType, RestaurantTable, Booking, TableAllocation |
| Phiên bàn | ServiceSession |
| Món cũ/đơn mới | BookingBroth, BookingItem, FoodOrder, FoodOrderItem |
| Tài chính | Invoice, InvoiceLine, Payment, PaymentEvent, Refund |
| Hỗ trợ | Review, Notification, ActivityLog, AiHistory |

## 2. Ảnh món ăn

DippingItem.imageId và HotpotBroth.imageId là khóa ngoại tùy chọn đến MediaAsset.id.
MediaAsset lưu provider + externalId duy nhất, URL tùy chọn, MIME, kích thước và alt text.
Ví dụ provider có thể là Cloudinary, externalId là public_id; chưa buộc chọn dịch vụ lưu trữ.
Giữ DippingItem.imageUrl cũ để không mất dữ liệu hiện có. Chưa có upload API, chưa seed ảnh giả vào món thật.

## 3. Buffet và giá

- Một ServiceSession chỉ có một buffetPackageId, phù hợp quy tắc một bàn dùng chung gói.
- Booking lưu diningMode BUFFET/A_LA_CARTE, gói nếu buffet, số khách và nhóm chiều cao.
- Gói có giá, tỷ lệ trẻ em 60%, ngưỡng dưới 100cm miễn phí và đến hết 130cm giá trẻ em.
- BuffetPackageItem/BuffetPackageBroth xác định quyền lợi cụ thể. includesDrinks/includesBroths nullable vì chính sách chưa chốt.
- Seed ba gói 409K/509K/559K ở trạng thái chưa công bố; không tự sáng tác thực đơn gói chính thức.
- Món FoodOrderItem phân biệt A_LA_CARTE, BUFFET_INCLUDED và BUFFET_EXTRA. Dòng nằm trong gói có unitPrice = 0, vẫn lưu số lượng để bếp xử lý.
- Giá tiền VND nguyên. includedTaxAmount là phần thuế đã nằm trong tổng, không cộng thuế lần hai.

## 4. Booking, phiên bàn và chống trùng

Booking lưu bookingAt, endsAt dự kiến, holdUntil, depositDueAt và snapshot chính sách. potTypeId nay tùy chọn: đặt buffet không phải chọn nồi trước.

ServiceSession hỗ trợ khách có booking (bookingId unique) hoặc khách vãng lai (bookingId null). Lưu check-in, expectedEndAt, người mở bàn, khách, gói, nồi và trạng thái phiên.

TableAllocation là sổ giữ chỗ chung cho booking lẫn phiên vãng lai:

- startsAt/endsAt biểu diễn khoảng sử dụng bàn; endsAt bao gồm 15 phút dọn.
- Khoảng nửa mở [startsAt, endsAt): lượt mới được bắt đầu đúng endsAt.
- PostgreSQL btree_gist + exclusion constraint ngăn hai allocation chưa giải phóng của cùng bàn chồng nhau, kể cả hai insert đồng thời.
- releasedAt khác null mới giải phóng chỗ. expiresAt tự nó không giải phóng; worker hết hạn phải cập nhật trong transaction.
- Khi check-in, cập nhật allocation hiện có và gắn sessionId; không tạo thêm một allocation chồng lên booking của chính khách.
- 120 phút ăn tính từ check-in. Cần gia hạn endsAt tới check-in + 120 + 15 phút trong transaction; nếu chồng lượt sau, database từ chối và nhân viên phải xử lý lịch/bàn.
- Giữ mặc định 15 phút sau giờ hẹn; có báo trễ tối đa 30 phút tính từ giờ hẹn nếu không ảnh hưởng lượt sau.
- Booking.tableId là liên kết tương thích dữ liệu cũ; tính khả dụng phải đọc TableAllocation, không chỉ TableStatus hay Booking.tableId.

API tạo booking/mở bàn bắt buộc ghi allocation trong cùng transaction. Ghi riêng Booking mà không ghi allocation không đặt được khóa lịch. Database chưa tự kiểm tra giờ mở cửa, ngày nghỉ, sức chứa hoặc tự chạy worker.

## 5. Đơn món và dữ liệu lịch sử

FoodOrder là từng đợt gọi, có source PREORDER/AT_TABLE, số đợt unique theo booking/phiên và trạng thái xử lý.
FoodOrderItem có thể tham chiếu một món hoặc một nước lẩu, lưu tên/giá snapshot, số lượng, ngăn lẩu, trạng thái, ghi chú và thời điểm phục vụ/hủy. Cùng món có thể xuất hiện nhiều đợt với trạng thái riêng.

BookingItem/BookingBroth được giữ để tương thích, không xóa dữ liệu cũ. API mới dùng FoodOrder/FoodOrderItem; không đọc cộng cả hai nguồn rồi tính tiền trùng. Nếu có dữ liệu legacy cần chuyển, phải lập migration chuyển có dấu vết; database hiện tại không có booking cũ.

Trigger từ chối preorder cho buffet, cả bảng mới lẫn BookingItem cũ, và từ chối đổi booking có preorder sang buffet. Quan hệ order–session–booking không khớp bị từ chối khi tạo/cập nhật order.

## 6. Hóa đơn, thu tiền và hoàn

- Invoice unique theo phiên, InvoiceLine lưu mô tả/giá/số lượng/thành tiền/snapshot.
- CHECK bảo vệ tổng hóa đơn = subtotal + surchargeAmount − discountAmount và thành tiền dòng = quantity × unitPrice.
- Payment có purpose DEPOSIT/SETTLEMENT, method, status, amount, idempotencyKey và mã nhà cung cấp.
- Cọc được gắn booking trước, rồi gắn invoice khi thanh toán cuối. Không tạo một khoản thu thứ hai để “trừ cọc”.
- PaymentEvent lưu callback và khóa chống xử lý lặp; payload phải được lọc dữ liệu nhạy cảm tại API.
- Refund có khóa chống lặp, trạng thái và người duyệt. Trigger khóa payment gốc và không cho tổng khoản hoàn đang giữ/chạy/thành công vượt tiền đã thu; không hoàn payment chưa thành công.
- Payment đã thành công không được thay amount/currency/status/booking/purpose/method; điều chỉnh bằng Refund.
- Các quan hệ giao dịch dùng Restrict để không xóa dây chuyền lịch sử.

Cọc 30% tổng món đặt trước chỉ áp dụng A_LA_CARTE có món; buffet hoặc gọi món không đặt trước cọc 0. Backend tương lai phải tính tổng món từ snapshot và ghi Booking.preorderTotal/depositAmount/depositDueAt cùng transaction. CHECK hiện bảo đảm buffet không có cọc; chưa thay thế service tính 30% hoặc đối soát cổng thanh toán.

API phải kiểm tra quyền thu ngân, giảm giá/hoàn, điều kiện đóng hóa đơn, tổng các dòng so với tổng hóa đơn và tổng khoản thu. Những luật liên bảng này chưa được coi là có API thực thi chỉ vì database đã tồn tại.

## 7. Cấu hình và chức năng hỗ trợ

- RestaurantSettings có version; mặc định lưu các mốc đã chốt. Snapshot trên booking/phiên/hóa đơn giữ lịch sử chính sách.
- Thuế để tách hóa đơn, giới hạn giảm thủ công, phụ phí, no-show và đổi lịch để null khi chưa chốt.
- EmployeeProfile tách dữ liệu nhân viên khỏi User; role vẫn do User quyết định.
- Review unique theo phiên, rating 1–5; API còn phải kiểm tra khách sở hữu phiên và đã hoàn thành.
- Notification có readAt và deduplicationKey.
- ActivityLog có actor, đối tượng, trước/sau và lý do; API cần lọc bí mật và không cấp quyền sửa log.
- AiHistory lưu loại yêu cầu, conversationId, model/provider, input/output và lỗi; chưa gọi dịch vụ AI.
- Một nhà hàng được bảo đảm bằng code HOTPOT_HUB kết hợp unique code và CHECK.

## 8. Migration và bảo toàn dữ liệu

1. 20260710201730_init: migration gốc, không sửa.
2. 20261207000100_reconcile_core: nối cấu trúc gốc tới 10 model có trước bước 2. Dùng cast giữ category, không drop dữ liệu món.
3. 20261207000200_expand_operations: thêm model, field, index, CHECK, trigger và exclusion constraint trong transaction.

baseline.prisma là snapshot đóng băng trước bước 2 phục vụ đối chiếu, không phải schema ứng dụng.
Database phát triển đã có 10 model nhưng chưa ghi lịch sử migration: công cụ đã so diff bằng 0 trước khi đánh dấu hai migration đầu là applied, rồi chạy migration mở rộng. Hai tài khoản và dữ liệu gốc được giữ lại, không reset.

Migration backfill Booking.endsAt bằng bookingAt + 120 phút cho dữ liệu cũ; tạo allocation cho booking đang hoạt động có bàn. Nếu dữ liệu cũ xung đột, constraint sẽ làm migration thất bại thay vì xóa/đổi lịch âm thầm.

Không dùng db push để thay thế migration SQL: Prisma schema không thể hiện đầy đủ các CHECK/trigger/exclusion. Máy PostgreSQL cần hỗ trợ btree_gist. baseline reconciliation chỉ dùng khi diff đúng hoàn toàn; không tự resolve trên database có cấu trúc khác.

## 9. Lệnh và seed

Chạy trong backend:

```powershell
npm run db:validate
npm run db:migrate
npm run db:seed
npm run db:verify
npm run db:verify-legacy
npm run db:verify-seed
```

Seed mặc định thêm dữ liệu nền còn thiếu, không ghi đè giá/thông tin đã có, không kích hoạt lại admin bị khóa và không tự nâng user thành admin.
Các phụ phí mẫu cũ có thể còn trong DB được bảo toàn; service tính tiền không được áp dụng nếu surchargePolicy chưa chốt.

Fixture giao dịch demo chỉ bật rõ ràng trên database phát triển riêng:

```powershell
$env:SEED_DEMO_DATA = "true"
npm run db:seed
Remove-Item Env:SEED_DEMO_DATA
```

Demo có nhân viên/khách INACTIVE, phiên vãng lai đã đóng, hai đợt cùng món, hóa đơn, khoản thu, đánh giá, thông báo, nhật ký và lịch sử AI. Dùng mã DEMO và chặn khi NODE_ENV=production. Không bật demo trên database dùng báo cáo thật.
Ba lệnh verify tạo schema tạm ngẫu nhiên rồi xóa đúng schema đó, không reset schema ứng dụng. db:verify-seed chạy seed hai lần và so số lượng bản ghi.

## Bổ sung bước 5 — 2026-12-08

- Migration `20261208000200_menu_tiers`: `DippingItem.minimumBuffetPrice` và CHECK giới hạn 409000/509000/559000; phục vụ kiểm tra quyền lợi gói.
- Migration `20261208000300_preserve_booking_pot`: khóa ngoại `Booking.potTypeId` dùng RESTRICT thay vì xóa tham chiếu khi xóa nồi. API cũng chặn xóa món/nước lẩu/nồi đã được sử dụng.
- Không thêm model; tổng cộng 36 model, 7 migration. Hai migration mới đã áp dụng trên database phát triển.
- Giá lịch sử trong BookingItem/FoodOrderItem/InvoiceLine không bị cập nhật khi đổi giá thực đơn. Luồng tạo đơn/hóa đơn ở bước sau phải chụp đơn giá vào các trường này.

## Bổ sung bước 6 — 2026-12-08

- Migration `20261208000400_table_operations`: TableArea, RestaurantTable.areaId/isActive/cleaningUntil, TableType.isActive, ServiceSession.assignedEmployeeId. Backfill khu vực từ dữ liệu cũ, giữ trường area tương thích.
- Tổng 37 model, 8 migration. API bàn đã ghi phiên/giữ lịch/trạng thái cùng transaction và kiểm tra sức chứa/lịch; xem [TABLE_MANAGEMENT.md](TABLE_MANAGEMENT.md).

## Bổ sung bước 7 — 2026-12-11

- Migration `20261208000500_booking_requests`: Booking.requestKey/requestHash/packageSnapshot, unique userId + requestKey. Tổng 37 model, 9 migration; không xóa dữ liệu cũ.
- API đặt bàn dùng chung khóa Restaurant với module bàn; tạo booking/allocation và check-in/phiên trong transaction. Pot Builder chỉ lưu lựa chọn và snapshot tham khảo, không tạo FoodOrder/cọc. Xem [BOOKING_FLOW.md](BOOKING_FLOW.md).

## 10. Kết quả xác minh bước 2 (lịch sử)

- Prisma format/validate/generate thành công.
- Dựng từ database trống: cả ba migration chạy được, diff so với schema bằng 0.
- Nâng cấp cấu trúc migration gốc có dữ liệu món: giữ category và giá; diff bằng 0.
- 17 kiểm tra database qua: ảnh, overlap/thời gian dọn/lượt sát nhau/giải phóng, concurrency, cấm buffet preorder/cọc, đợt món lặp, số lượng, hóa đơn, idempotency, bất biến tiền đã thu, hoàn vượt mức, sao đánh giá và bảo toàn lịch sử.
- Seed demo chạy hai lần không tăng số user/hóa đơn/giao dịch/đơn món.
- Backend build và 8 unit tests qua.
- Migration/seed nền đã áp dụng vào database phát triển; không seed giao dịch demo vào schema ứng dụng.
