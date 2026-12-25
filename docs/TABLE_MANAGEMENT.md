# Quản lý bàn và phiên phục vụ — bước 6

## Rà soát lại ngày 2026-12-11

Các chức năng trong phạm vi bước 6 đã có API/UI và lưu database: thêm/sửa/ngừng bàn, loại bàn và khu vực; cấu hình sức chứa/bếp/hút khói/phụ phí; sơ đồ và trạng thái; mở phiên vãng lai, số khách/nhân viên, chuyển bàn và kiểm tra transition. Chưa gộp bàn theo quyết định đã chốt.

- Sửa UI: bàn đang giữ cho booking không hiện thao tác mở vãng lai/dọn/bảo trì; thay bằng liên kết tới danh sách đặt bàn để check-in. Bàn đích chuyển lọc theo trạng thái hiển thị và sức chứa; backend vẫn kiểm tra lịch chính thức.
- Chỉ chọn phiên OPEN/CHECKOUT để hiển thị chi tiết bàn đang phục vụ.
- Bổ sung E2E vòng đời cấu hình/ngừng sử dụng, phân công nhân viên và từ chối nhân viên ngừng hoạt động; đóng rồi khởi tạo lại ứng dụng Nest để kiểm tra phiên, trạng thái phục vụ/dọn/bảo trì vẫn còn trong DB.
- Kết quả rà soát: 61/61 E2E qua (13 test module bàn), không schema drift; backend test typecheck/lint phần thêm và frontend lint/build qua. Kiểm thử chạy schema tạm, không tạo bàn/phiên thử vào dữ liệu nhà hàng thật.
- Kiểm thử thao tác bằng trình duyệt và duyệt sơ đồ thực tế vẫn là hạng mục nghiệm thu thủ công; không đồng nghĩa API/UI đang còn là mô phỏng. Thanh toán thuộc bước 9; thu phí thật chưa được tự áp dụng khi chính sách phụ phí chưa chốt.

## Trạng thái và cách dùng

- Vào Dashboard → Bàn hoặc `/dashboard/tables`. Sơ đồ dạng lưới theo khu vực, không phải bản vẽ vị trí/kéo thả. API là nguồn dữ liệu; tải lại trang giữ phiên và trạng thái. Làm mới khi focus và mỗi 30 giây, chưa realtime.
- OWNER/ADMIN thêm/sửa/ngừng sử dụng bàn, loại bàn, khu vực. Không xóa vật lý lịch sử. Loại bàn lưu sức chứa, loại/số bếp, hút khói và phụ phí.
- STAFF/OWNER/ADMIN đã xác thực email xem lịch, mở bàn vãng lai, cập nhật số khách/nhân viên, chuyển bàn, xác nhận dọn và bảo trì. CUSTOMER/guest không truy cập được API quản lý.
- Nhân viên được chọn từ EmployeeProfile đang hoạt động, thuộc nhà hàng, user ACTIVE có role STAFF/OWNER/ADMIN. Nếu chưa có hồ sơ nhân viên thì để chưa phân công; vẫn lưu người mở bàn. CRUD nhân viên thuộc bước quản lý nhân sự.
- Đã chốt với chủ dự án: **chỉ chuyển bàn, chưa gộp bàn**. Chuyển giữ nguyên phiên/gói/snapshot phụ phí ban đầu, không cộng thêm phụ phí bàn đích. Bàn cũ vào trạng thái đang dọn; bàn mới phải đủ sức chứa và không trùng lịch ăn + dọn.

## API (tiền tố /api/management/tables)

| Đường dẫn | Quyền / tác dụng |
|---|---|
| GET / | STAFF/OWNER/ADMIN; bàn, lịch, phiên, loại, khu vực, nhân viên, gói đang bán |
| POST /, PATCH /:id | OWNER/ADMIN; cấu hình bàn, isActive |
| POST /areas, PATCH /areas/:id | OWNER/ADMIN; khu vực |
| POST /types, PATCH /types/:id | OWNER/ADMIN; loại bàn |
| POST /:id/walk-in | STAFF/OWNER/ADMIN; mở phiên + allocation + trạng thái trong một transaction |
| PATCH /:id/guests | STAFF/OWNER/ADMIN; số khách theo ba nhóm chiều cao, nhân viên |
| PATCH /:id/state | STAFF/OWNER/ADMIN; chuyển trạng thái hợp lệ |
| POST /:id/move | STAFF/OWNER/ADMIN; targetTableId |
| POST /:id/finish | STAFF/OWNER/ADMIN; CLOSE hoặc CANCEL_EMPTY, kèm lý do |

## Quy tắc và bảo vệ

- Trống → phục vụ chỉ qua mở phiên, không PATCH status trực tiếp. Mở vãng lai dùng 120 phút từ check-in và giữ thêm 15 phút dọn (đọc cấu hình đã chốt), kiểm tra lịch nghỉ nhà hàng, sức chứa kể cả trẻ miễn phí và các allocation tương lai.
- Giờ mở/đóng cửa hiển thị còn dữ liệu mẫu; thao tác vãng lai của nhân viên không bị chặn theo chuỗi giờ mẫu. Kiểm tra lịch nghỉ và Restaurant.status vẫn áp dụng. Booking online sẽ áp dụng lịch kinh doanh đã xác nhận ở bước 7.
- Một phiên buffet dùng một gói đang công bố. Lưu snapshot giá/gói/chính sách; thay giá gói sau đó không đổi snapshot phiên cũ. Gọi món không chọn buffet.
- Đã đặt được suy ra từ allocation booking đang giữ tại thời điểm hiện tại; đặt trong tương lai có dấu lịch và hiển thị khoảng thời gian. Không dùng trạng thái để thay thế sổ lịch TableAllocation. Mở bàn có kiểm tra toàn bộ 120 + 15 phút.
- Phục vụ → dọn chỉ sau đóng phiên: hóa đơn PAID, khoản thu thành công trừ hoàn tiền đủ tổng và không còn món chờ xử lý. API này **không tự tạo hóa đơn hoặc giả lập thanh toán**; bước 9 sẽ nối luồng thu tiền.
- Có thể hủy phiên vãng lai mở nhầm, nhưng chỉ khi chưa có booking/đơn món/hóa đơn; lưu lý do và nhật ký. Phiên vẫn được lưu CANCELLED, không xóa.
- Trống → dọn/bảo trì; dọn → trống sau ít nhất 15 phút và xác nhận nhân viên; bảo trì → trống. Không tự coi hết 120 phút là khách đã rời bàn. Phiên quá giờ vẫn chặn mở bàn mới.
- Không sửa/ngừng bàn hoặc loại bàn có khách, đang dọn/bảo trì hay còn lịch tương lai. Ngừng khu vực/loại bàn cần ngừng các bàn liên quan trước.
- Transaction khóa dòng nhà hàng để tuần tự hóa các thao tác module bàn; exclusion constraint PostgreSQL vẫn ngăn allocation trùng từ module khác. Bước booking phải phối hợp cùng quy tắc khóa này, không chỉ cập nhật Booking.tableId.
- Chuyển/đóng/mở phiên ghi ActivityLog. Chưa có giao diện xem nhật ký hoặc lịch sử toàn bộ phiên ở bước này.

## Database và kiểm thử

- Migration `20261208000400_table_operations`: TableArea, isActive cho bàn/loại bàn, cleaningUntil và nhân viên phụ trách phiên. Backfill khu vực từ chuỗi area cũ, không reset dữ liệu. Tổng 37 model, 8 migration.
- Seed tạo khu vực cho bàn mới, không ghi đè cấu hình bàn hiện có.
- Migration đã áp dụng vào database phát triển. Kết quả xác minh: 43/43 E2E, 17 kiểm tra DB, seed replay idempotent và không schema drift; frontend lint/build, backend build/typecheck/lint phần mới đạt.
- `npm run test:auth` chạy E2E trong schema tạm, gồm 10 test mới cho quyền, cấu hình, lưu phiên, hai yêu cầu mở đồng thời, lịch tương lai, chuyển bàn/dọn, buffet snapshot, hủy phiên và đóng bàn đã thanh toán.
- `npm run db:verify` kiểm tra migration/constraint trên schema tạm. Frontend lint/build và backend typecheck/build là kiểm tra riêng; chưa kiểm thử thao tác bằng trình duyệt ở lượt này.

## Chưa thuộc phạm vi hoàn tất

Booking/check-in đã được nối ở bước 7, xem [BOOKING_FLOW.md](BOOKING_FLOW.md). Gọi món/bếp, tạo hóa đơn/thu tiền, gộp bàn, realtime và báo cáo chưa hoàn tất. Tổng quan/bếp/hóa đơn cũ còn mẫu; sơ đồ bàn và danh sách booking đọc database thật. Khi dọn xong, có thể đưa bàn về trống dù còn booking tương lai; không giải phóng allocation của booking đó.
