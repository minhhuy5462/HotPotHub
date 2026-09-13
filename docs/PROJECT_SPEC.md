# PROJECT SPEC  
# HotpotHub – Website đặt bàn và quản lý nhà hàng lẩu

## 1. Tổng quan dự án

HotpotHub là website phục vụ một nhà hàng lẩu duy nhất, giúp khách hàng xem thông tin nhà hàng và menu, nhận gợi ý món ăn bằng AI, đặt bàn, thiết lập nồi lẩu, đặt món trước và thanh toán điện tử. Hệ thống đồng thời cung cấp công cụ quản lý bàn, menu, đơn đặt bàn, nhân viên và doanh thu cho nhà hàng.

Hệ thống có các vai trò người dùng gồm: khách truy cập, khách hàng, chủ nhà hàng, nhân viên nhà hàng và quản trị viên.

Dự án sử dụng kiến trúc tách riêng frontend và backend.

## 2. Công nghệ sử dụng

### Frontend

- Next.js
- TypeScript
- Tailwind CSS
- Axios hoặc Fetch API
- React Hook Form
- Zustand hoặc Redux Toolkit nếu cần quản lý state lớn

### Backend

- NestJS
- TypeScript
- Prisma ORM
- JWT Authentication
- Role-Based Access Control

### Database

- PostgreSQL

### Dịch vụ tích hợp

- Google Maps API hoặc Mapbox: hiển thị vị trí và chỉ đường đến nhà hàng
- OpenAI API hoặc Gemini API: AI gợi ý món ăn, nước lẩu, chatbot đặt bàn
- VNPay / MoMo / ZaloPay: thanh toán điện tử
- Cloudinary hoặc Supabase Storage: lưu hình ảnh
- Email service: gửi thông báo qua email
- Socket.IO: realtime notification nếu cần

---

## 3. Mục tiêu hệ thống

1. Cho phép người dùng xem thông tin, vị trí và chỉ đường đến nhà hàng HotpotHub.
2. Cho phép người dùng xem menu, đánh giá và bàn trống của nhà hàng.
3. Tích hợp AI để gợi ý món ăn, nước lẩu, combo theo khẩu vị.
4. Có chatbot AI hỗ trợ người dùng đặt bàn.
5. Cho phép người dùng đặt bàn và đặt món trước.
6. Hỗ trợ thanh toán điện tử.
7. Cho phép chủ nhà hàng quản lý nhà hàng, bàn, menu, đặt bàn, doanh thu.
8. Cho phép admin quản lý toàn bộ hệ thống.
9. Có hệ thống phân quyền rõ ràng.
10. Có dashboard thống kê cho admin và chủ nhà hàng.

---

## 4. Vai trò người dùng

### 4.1 Guest

Quyền:

- Xem trang chủ.
- Xem thông tin và vị trí nhà hàng.
- Xem giờ hoạt động và thông tin liên hệ.
- Xem menu.
- Xem đánh giá.
- Đăng ký tài khoản.
- Đăng nhập.

Không được:

- Đặt bàn.
- Đặt món.
- Thanh toán.
- Đánh giá nhà hàng.

### 4.2 Customer

Quyền:

- Cập nhật hồ sơ cá nhân.
- Xem thông tin, vị trí và chỉ đường đến nhà hàng.
- Xem menu, mức giá, đánh giá và tình trạng bàn.
- Sử dụng AI gợi ý món ăn.
- Sử dụng AI gợi ý nước lẩu.
- Chat với AI để được hướng dẫn đặt bàn.
- Đặt bàn.
- Đặt món trước.
- Thanh toán điện tử.
- Xem lịch sử đặt bàn.
- Hủy đặt bàn nếu còn thời gian cho phép.
- Đánh giá nhà hàng sau khi hoàn thành dịch vụ.
- Nhận thông báo từ hệ thống.

### 4.3 Restaurant Owner

Quyền:

- Đăng ký nhà hàng.
- Cập nhật thông tin nhà hàng.
- Quản lý hình ảnh nhà hàng.
- Quản lý giờ mở cửa.
- Quản lý bàn.
- Quản lý menu.
- Quản lý món ăn.
- Quản lý đơn đặt bàn.
- Xác nhận hoặc từ chối đặt bàn.
- Quản lý đơn đặt món trước.
- Quản lý voucher.
- Xem thanh toán.
- Xem đánh giá khách hàng.
- Xem thống kê doanh thu.
- Quản lý nhân viên nhà hàng.

### 4.4 Staff

Quyền:

- Xem danh sách đặt bàn.
- Cập nhật trạng thái bàn.
- Xác nhận khách đã đến.
- Xử lý đơn đặt món trước.
- Cập nhật trạng thái phục vụ.

Không được:

- Xóa nhà hàng.
- Thay đổi thông tin thanh toán của nhà hàng.
- Quản lý doanh thu tổng.
- Quản lý nhân viên khác nếu không được cấp quyền.

### 4.5 Admin

Quyền:

- Quản lý người dùng.
- Quản lý nhà hàng.
- Duyệt nhà hàng mới.
- Khóa hoặc mở khóa nhà hàng.
- Quản lý danh mục món ăn.
- Quản lý đánh giá.
- Quản lý báo cáo vi phạm.
- Theo dõi giao dịch thanh toán.
- Xem thống kê toàn hệ thống.
- Gửi thông báo hệ thống.
- Xem nhật ký hoạt động.

### 4.6 Super Admin

Quyền:

- Toàn quyền hệ thống.
- Tạo tài khoản admin.
- Khóa tài khoản admin.
- Phân quyền admin.
- Cấu hình hệ thống.
- Quản lý chính sách phí.
- Xem toàn bộ log hoạt động.

---

## 5. Module chức năng hệ thống

### 5.1 Auth Module

Chức năng:

- Đăng ký.
- Đăng nhập.
- Đăng xuất.
- Quên mật khẩu.
- Đổi mật khẩu.
- Xác thực email.
- Xác thực JWT.
- Phân quyền theo role.
- Bảo vệ API theo quyền truy cập.

API đề xuất:

- POST /auth/register
- POST /auth/login
- POST /auth/logout
- POST /auth/forgot-password
- POST /auth/reset-password
- GET /auth/me

### 5.2 User Module

Chức năng:

- Xem thông tin cá nhân.
- Cập nhật thông tin cá nhân.
- Cập nhật ảnh đại diện.
- Xem lịch sử đặt bàn.
- Xem lịch sử thanh toán.
- Admin quản lý danh sách người dùng.
- Admin khóa / mở khóa tài khoản.

API đề xuất:

- GET /users/me
- PATCH /users/me
- GET /users
- GET /users/:id
- PATCH /users/:id/status
- DELETE /users/:id

### 5.3 Restaurant Module

Chức năng:

- Tạo nhà hàng.
- Cập nhật thông tin nhà hàng.
- Xem thông tin công khai của nhà hàng.
- Xem vị trí, giờ hoạt động, menu, mức giá và đánh giá.
- Admin duyệt nhà hàng.
- Admin khóa / mở khóa nhà hàng.

Thông tin nhà hàng:

- Tên nhà hàng.
- Mô tả.
- Địa chỉ.
- Tọa độ latitude, longitude.
- Số điện thoại.
- Email.
- Giờ mở cửa.
- Giờ đóng cửa.
- Loại món ăn.
- Mức giá trung bình.
- Ảnh đại diện.
- Ảnh mô tả.
- Trạng thái hoạt động.

API đề xuất:

- GET /restaurant
- PATCH /restaurant
- PATCH /restaurant/status

### 5.4 Menu Module

Chức năng:

- Tạo menu cho nhà hàng.
- Cập nhật menu.
- Xóa menu.
- Xem danh sách menu theo nhà hàng.
- Phân loại menu.

Loại menu ví dụ:

- Món chính.
- Món phụ.
- Lẩu.
- Nước lẩu.
- Đồ uống.
- Tráng miệng.
- Combo.
- Món chay.

API đề xuất:

- GET /restaurants/:restaurantId/menus
- POST /restaurants/:restaurantId/menus
- PATCH /menus/:id
- DELETE /menus/:id

### 5.5 Food Module

Chức năng:

- Thêm món ăn.
- Sửa món ăn.
- Xóa món ăn.
- Cập nhật hình ảnh món ăn.
- Cập nhật giá.
- Cập nhật trạng thái còn món / hết món.
- Tìm kiếm món ăn.
- Lọc món ăn theo loại.

Thông tin món ăn:

- Tên món.
- Mô tả.
- Giá.
- Hình ảnh.
- Loại món.
- Khẩu vị.
- Mức độ cay.
- Có phải món chay không.
- Có chứa hải sản không.
- Thành phần gây dị ứng.
- Trạng thái còn hàng.

API đề xuất:

- GET /foods
- GET /foods/:id
- POST /foods
- PATCH /foods/:id
- DELETE /foods/:id
- PATCH /foods/:id/status

### 5.6 Table Module

Chức năng:

- Thêm bàn.
- Sửa bàn.
- Xóa bàn.
- Cập nhật trạng thái bàn.
- Xem bàn trống theo ngày giờ.
- Kiểm tra bàn có phù hợp số lượng khách không.

Trạng thái bàn:

- Available: trống.
- Reserved: đã đặt.
- Occupied: đang sử dụng.
- Cleaning: đang dọn.
- Maintenance: bảo trì.

API đề xuất:

- GET /restaurants/:restaurantId/tables
- POST /restaurants/:restaurantId/tables
- PATCH /tables/:id
- DELETE /tables/:id
- GET /restaurants/:restaurantId/available-tables

### 5.7 Booking Module

Chức năng:

- Người dùng đặt bàn.
- Chọn nhà hàng.
- Chọn ngày giờ.
- Chọn số lượng khách.
- Chọn bàn nếu hệ thống cho phép.
- Thêm ghi chú.
- Nhà hàng xác nhận hoặc từ chối.
- Người dùng hủy đặt bàn.
- Nhân viên check-in khách.
- Hoàn tất đặt bàn.

Trạng thái booking:

- Pending: chờ xác nhận.
- Confirmed: đã xác nhận.
- CheckedIn: khách đã đến.
- Completed: hoàn thành.
- Cancelled: đã hủy.
- Rejected: nhà hàng từ chối.
- NoShow: khách không đến.

API đề xuất:

- POST /bookings
- GET /bookings/my
- GET /bookings/:id
- GET /restaurants/:restaurantId/bookings
- PATCH /bookings/:id/confirm
- PATCH /bookings/:id/reject
- PATCH /bookings/:id/cancel
- PATCH /bookings/:id/check-in
- PATCH /bookings/:id/complete

### 5.8 Pre-order Module

Chức năng:

- Người dùng đặt món trước sau khi đặt bàn.
- Chọn món.
- Chọn số lượng.
- Thêm ghi chú cho từng món.
- Tính tổng tiền.
- Nhà hàng xem danh sách món cần chuẩn bị.
- Cập nhật trạng thái chuẩn bị món.

Trạng thái order:

- Pending: chờ xử lý.
- Preparing: đang chuẩn bị.
- Ready: đã sẵn sàng.
- Served: đã phục vụ.
- Cancelled: đã hủy.

API đề xuất:

- POST /orders
- GET /orders/my
- GET /orders/:id
- GET /restaurants/:restaurantId/orders
- PATCH /orders/:id/status

### 5.9 Payment Module

Chức năng:

- Thanh toán tiền cọc đặt bàn.
- Thanh toán món đặt trước.
- Thanh toán toàn bộ hóa đơn.
- Kiểm tra trạng thái thanh toán.
- Lưu lịch sử giao dịch.
- Hoàn tiền nếu cần.
- Xử lý callback từ cổng thanh toán.

Phương thức thanh toán:

- VNPay.
- MoMo.
- ZaloPay.
- Stripe nếu cần quốc tế.

Trạng thái payment:

- Pending: chờ thanh toán.
- Paid: đã thanh toán.
- Failed: thất bại.
- Cancelled: đã hủy.
- Refunded: đã hoàn tiền.

API đề xuất:

- POST /payments/create
- GET /payments/:id
- POST /payments/vnpay/callback
- POST /payments/momo/callback
- POST /payments/refund

### 5.10 AI Recommendation Module

Chức năng:

- AI gợi ý món ăn theo khẩu vị.
- AI gợi ý nước lẩu.
- AI gợi ý combo theo ngân sách.
- AI gợi ý món phù hợp số lượng người.
- AI gợi ý món theo món đang xem.
- AI lưu lịch sử gợi ý để cá nhân hóa lần sau.

Dữ liệu đầu vào:

- Khẩu vị người dùng.
- Mức độ cay.
- Ngân sách.
- Số lượng người.
- Dị ứng thực phẩm.
- Món yêu thích.
- Nhà hàng đang xem.
- Menu của nhà hàng.

Kết quả AI trả về:

- Danh sách món đề xuất.
- Lý do đề xuất.
- Combo phù hợp.
- Nước lẩu phù hợp.
- Tổng giá ước tính.

API đề xuất:

- POST /ai/recommend-foods
- POST /ai/recommend-hotpot
- POST /ai/recommend-combo
- GET /ai/history

### 5.11 AI Chatbot Booking Module

Chức năng:

- AI hỏi người dùng muốn đặt bàn ở đâu.
- AI hỏi số lượng người.
- AI hỏi thời gian.
- AI hỏi khẩu vị.
- AI kiểm tra khung giờ và bàn còn trống của nhà hàng.
- AI hướng dẫn người dùng hoàn tất đặt bàn.
- AI trả lời câu hỏi về menu, thanh toán, hủy bàn.

API đề xuất:

- POST /ai/chat
- POST /ai/booking-assistant

### 5.12 Review Module

Chức năng:

- Người dùng đánh giá nhà hàng sau khi hoàn tất booking.
- Đánh giá số sao.
- Viết bình luận.
- Upload hình ảnh.
- Báo cáo đánh giá vi phạm.
- Admin ẩn đánh giá không phù hợp.
- Nhà hàng phản hồi đánh giá.

API đề xuất:

- POST /reviews
- GET /restaurants/:restaurantId/reviews
- PATCH /reviews/:id
- DELETE /reviews/:id
- POST /reviews/:id/report
- POST /reviews/:id/reply

### 5.13 Voucher Module

Chức năng:

- Tạo mã giảm giá.
- Sửa mã giảm giá.
- Xóa mã giảm giá.
- Kiểm tra mã giảm giá.
- Áp dụng mã vào booking hoặc order.
- Giới hạn số lượt dùng.
- Giới hạn thời gian sử dụng.

API đề xuất:

- GET /vouchers
- POST /vouchers
- PATCH /vouchers/:id
- DELETE /vouchers/:id
- POST /vouchers/validate

### 5.14 Notification Module

Chức năng:

- Gửi thông báo đặt bàn thành công.
- Gửi thông báo nhà hàng xác nhận bàn.
- Gửi thông báo thanh toán thành công.
- Gửi nhắc lịch trước giờ đặt bàn.
- Gửi thông báo voucher mới.
- Gửi thông báo khi nhà hàng phản hồi đánh giá.

Kênh thông báo:

- Website notification.
- Email.
- SMS nếu có.
- Zalo OA nếu có.

API đề xuất:

- GET /notifications/my
- PATCH /notifications/:id/read
- POST /notifications/send

### 5.15 Dashboard Module

Chức năng cho Admin:

- Tổng số người dùng.
- Tổng số nhà hàng.
- Tổng số booking.
- Tổng doanh thu.
- Số giao dịch thành công.
- Nhà hàng doanh thu cao.
- Nhà hàng bị báo cáo nhiều.
- Món ăn được đặt nhiều.

Chức năng cho Restaurant Owner:

- Doanh thu theo ngày.
- Doanh thu theo tháng.
- Số lượt đặt bàn.
- Tỷ lệ hủy bàn.
- Tỷ lệ khách không đến.
- Món ăn bán chạy.
- Khung giờ đông khách.
- Đánh giá trung bình.

API đề xuất:

- GET /dashboard/admin/overview
- GET /dashboard/restaurant/:restaurantId/overview
- GET /dashboard/restaurant/:restaurantId/revenue
- GET /dashboard/restaurant/:restaurantId/bookings
- GET /dashboard/restaurant/:restaurantId/top-foods

### 5.16 Activity Log Module

Chức năng:

- Ghi lại hoạt động quan trọng.
- Ghi lại admin khóa tài khoản.
- Ghi lại nhà hàng cập nhật thông tin.
- Ghi lại giao dịch thanh toán.
- Ghi lại thay đổi trạng thái booking.
- Super Admin có thể xem toàn bộ log.

API đề xuất:

- GET /activity-logs
- GET /activity-logs/:id

---

## 6. Cấu trúc database đề xuất

Các bảng chính:

- users
- roles
- user_roles
- restaurants
- restaurant_images
- restaurant_tables
- menus
- food_items
- bookings
- booking_items
- orders
- order_items
- payments
- reviews
- review_images
- vouchers
- notifications
- ai_recommendations
- activity_logs

---

## 7. Mô tả bảng database

### 7.1 users

- id
- full_name
- email
- phone
- password_hash
- avatar_url
- status
- created_at
- updated_at

### 7.2 roles

- id
- name
- description

Vai trò mặc định:

- GUEST
- CUSTOMER
- RESTAURANT_OWNER
- STAFF
- ADMIN
- SUPER_ADMIN

### 7.3 user_roles

- id
- user_id
- role_id

### 7.4 restaurants

- id
- owner_id
- name
- description
- address
- latitude
- longitude
- phone
- email
- open_time
- close_time
- cuisine_type
- average_price
- status
- created_at
- updated_at

### 7.5 restaurant_tables

- id
- restaurant_id
- table_name
- capacity
- area
- status
- created_at
- updated_at

### 7.6 menus

- id
- restaurant_id
- name
- description
- status

### 7.7 food_items

- id
- restaurant_id
- menu_id
- name
- description
- price
- image_url
- food_type
- spicy_level
- is_vegetarian
- contains_seafood
- allergens
- status
- created_at
- updated_at

### 7.8 bookings

- id
- user_id
- restaurant_id
- table_id
- booking_date
- booking_time
- number_of_people
- note
- status
- deposit_amount
- created_at
- updated_at

### 7.9 booking_items

- id
- booking_id
- food_item_id
- quantity
- price
- note

### 7.10 orders

- id
- user_id
- restaurant_id
- booking_id
- total_amount
- status
- created_at
- updated_at

### 7.11 order_items

- id
- order_id
- food_item_id
- quantity
- price
- note

### 7.12 payments

- id
- user_id
- booking_id
- order_id
- amount
- payment_method
- transaction_code
- status
- paid_at
- created_at

### 7.13 reviews

- id
- user_id
- restaurant_id
- booking_id
- rating
- comment
- status
- created_at
- updated_at

### 7.14 vouchers

- id
- restaurant_id
- code
- discount_type
- discount_value
- min_order_amount
- max_discount_amount
- start_date
- end_date
- usage_limit
- used_count
- status

### 7.15 notifications

- id
- user_id
- title
- content
- type
- is_read
- created_at

### 7.16 ai_recommendations

- id
- user_id
- restaurant_id
- input_preferences
- recommended_items
- reason
- created_at

### 7.17 activity_logs

- id
- user_id
- action
- target_type
- target_id
- description
- created_at

---

## 8. Luồng hoạt động chính

### 8.1 Luồng xem thông tin và vị trí nhà hàng

1. Người dùng mở trang thông tin nhà hàng.
2. Frontend xin quyền lấy vị trí hiện tại.
3. Người dùng cho phép truy cập vị trí.
4. Frontend gửi latitude và longitude lên backend.
5. Hệ thống hiển thị khoảng cách và hướng dẫn đường đến HotpotHub.
6. Backend sắp xếp nhà hàng theo khoảng cách.
7. Frontend hiển thị danh sách và bản đồ.

### 8.2 Luồng AI gợi ý món ăn

1. Người dùng nhập khẩu vị.
2. Người dùng chọn ngân sách.
3. Người dùng chọn số người.
4. Frontend gửi thông tin lên AI API của backend.
5. Backend lấy menu nhà hàng từ database.
6. Backend gửi menu và khẩu vị người dùng sang AI service.
7. AI trả về danh sách món phù hợp.
8. Backend lưu lịch sử gợi ý.
9. Frontend hiển thị món được gợi ý.

### 8.3 Luồng đặt bàn

1. Người dùng chọn nhà hàng.
2. Người dùng chọn ngày, giờ và số lượng người.
3. Hệ thống kiểm tra bàn trống.
4. Người dùng nhập ghi chú nếu có.
5. Người dùng gửi yêu cầu đặt bàn.
6. Backend tạo booking trạng thái Pending.
7. Nhà hàng nhận thông báo.
8. Nhà hàng xác nhận hoặc từ chối.
9. Người dùng nhận thông báo kết quả.
10. Nếu cần cọc, người dùng thanh toán.
11. Booking chuyển sang Confirmed sau khi thanh toán thành công.

### 8.4 Luồng đặt món trước

1. Người dùng đã có booking.
2. Người dùng mở menu nhà hàng.
3. Người dùng chọn món.
4. Người dùng nhập số lượng.
5. Người dùng xác nhận đặt món.
6. Backend tạo order hoặc booking_items.
7. Nhà hàng nhận thông tin món cần chuẩn bị.
8. Nhân viên cập nhật trạng thái món.

### 8.5 Luồng thanh toán

1. Người dùng chọn thanh toán.
2. Frontend gửi yêu cầu tạo giao dịch.
3. Backend tạo payment trạng thái Pending.
4. Backend gọi cổng thanh toán.
5. Người dùng thanh toán trên cổng thanh toán.
6. Cổng thanh toán gửi callback về backend.
7. Backend xác minh giao dịch.
8. Nếu thành công, payment chuyển sang Paid.
9. Booking hoặc order được cập nhật trạng thái.
10. Người dùng nhận thông báo thanh toán thành công.

---

## 9. Sơ đồ cấu trúc tổng thể

```txt
User / Customer / Owner / Admin
            |
            v
+-----------------------------+
| Next.js Frontend            |
| Tailwind CSS UI             |
| Pages + Components          |
+-----------------------------+
            |
            v
+-----------------------------+
| NestJS Backend API          |
| Auth, User, Restaurant      |
| Booking, Order, Payment, AI |
+-----------------------------+
     |            |            |
     v            v            v
+----------+  +----------+  +----------------+
|PostgreSQL|  |AI Service|  |Payment Gateway |
|Database  |  |OpenAI    |  |VNPay/MoMo      |
+----------+  +----------+  +----------------+
     |
     v
+-----------------------------+
| Dashboard / Reports / Logs  |
+-----------------------------+
```

---

## 10. Sơ đồ module backend

```txt
NestJS Backend
|
├── Auth Module
├── User Module
├── Role Module
├── Restaurant Module
├── Menu Module
├── Food Module
├── Table Module
├── Booking Module
├── Order Module
├── Payment Module
├── AI Module
├── Review Module
├── Voucher Module
├── Notification Module
├── Dashboard Module
└── Activity Log Module
```

---

## 11. Sơ đồ frontend Next.js

```txt
Next.js Frontend
|
├── Public Pages
|   ├── Home Page
|   ├── Restaurant List Page
|   ├── Restaurant Detail Page
|   ├── Menu Page
|   ├── Login Page
|   └── Register Page
|
├── Customer Pages
|   ├── Profile Page
|   ├── Nearby Restaurants Page
|   ├── AI Recommendation Page
|   ├── Booking Page
|   ├── Payment Page
|   ├── Booking History Page
|   └── Review Page
|
├── Restaurant Owner Pages
|   ├── Owner Dashboard
|   ├── Manage Restaurant
|   ├── Manage Tables
|   ├── Manage Menus
|   ├── Manage Foods
|   ├── Manage Bookings
|   ├── Manage Orders
|   ├── Manage Reviews
|   └── Revenue Statistics
|
└── Admin Pages
    ├── Admin Dashboard
    ├── Manage Users
    ├── Manage Restaurants
    ├── Approve Restaurants
    ├── Manage Payments
    ├── Manage Reports
    ├── Manage Roles
    └── Activity Logs
```

---

## 12. Cấu trúc thư mục frontend đề xuất

```txt
frontend/
|
├── app/
|   ├── page.tsx
|   ├── login/
|   ├── register/
|   ├── restaurants/
|   ├── restaurants/[id]/
|   ├── nearby/
|   ├── ai-recommendation/
|   ├── booking/
|   ├── payment/
|   ├── profile/
|   ├── owner/
|   └── admin/
|
├── components/
|   ├── common/
|   ├── layout/
|   ├── restaurant/
|   ├── food/
|   ├── booking/
|   ├── payment/
|   ├── ai/
|   └── dashboard/
|
├── services/
|   ├── auth.service.ts
|   ├── user.service.ts
|   ├── restaurant.service.ts
|   ├── food.service.ts
|   ├── booking.service.ts
|   ├── order.service.ts
|   ├── payment.service.ts
|   └── ai.service.ts
|
├── hooks/
├── types/
├── utils/
└── styles/
```

---

## 13. Cấu trúc thư mục backend đề xuất

```txt
backend/
|
├── src/
|   ├── auth/
|   ├── users/
|   ├── roles/
|   ├── restaurants/
|   ├── menus/
|   ├── foods/
|   ├── tables/
|   ├── bookings/
|   ├── orders/
|   ├── payments/
|   ├── ai/
|   ├── reviews/
|   ├── vouchers/
|   ├── notifications/
|   ├── dashboard/
|   ├── activity-logs/
|   ├── prisma/
|   ├── common/
|   └── main.ts
|
├── prisma/
|   ├── schema.prisma
|   └── seed.ts
|
├── test/
└── package.json
```

---

## 14. Yêu cầu bảo mật

1. Mã hóa mật khẩu bằng bcrypt.
2. Xác thực bằng JWT.
3. Phân quyền theo role.
4. Kiểm tra quyền ở backend, không chỉ ở frontend.
5. Validate dữ liệu đầu vào.
6. Chống spam request cơ bản.
7. Không lưu thông tin thẻ thanh toán trực tiếp.
8. Kiểm tra callback thanh toán từ cổng thanh toán.
9. Log các hành động quan trọng.
10. Ẩn API key trong biến môi trường.

---

## 15. Biến môi trường cần có

Frontend:

```env
NEXT_PUBLIC_API_URL=
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=
```

Backend:

```env
DATABASE_URL=
JWT_SECRET=
OPENAI_API_KEY=
GOOGLE_MAPS_API_KEY=
VNPAY_SECRET=
MOMO_SECRET=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

---

## 16. Yêu cầu giao diện

Giao diện cần có phong cách:

- Hiện đại.
- Dễ sử dụng.
- Responsive trên điện thoại và máy tính.
- Có màu chủ đạo liên quan đến ẩm thực.
- Có dashboard rõ ràng.
- Có card nhà hàng.
- Có card món ăn.
- Có form đặt bàn dễ hiểu.
- Có chatbot AI nổi ở góc màn hình.
- Có bản đồ hiển thị vị trí nhà hàng.
- Có thông báo trạng thái đặt bàn và thanh toán.

---

## 17. Các màn hình cần xây dựng

### Public

- Trang chủ.
- Trang đăng nhập.
- Trang đăng ký.
- Trang giới thiệu và thông tin nhà hàng.
- Trang chi tiết nhà hàng.
- Trang menu nhà hàng.

### Customer

- Trang hồ sơ cá nhân.
- Trang vị trí và chỉ đường đến nhà hàng.
- Trang AI gợi ý món ăn.
- Trang AI gợi ý nước lẩu.
- Trang đặt bàn.
- Trang đặt món trước.
- Trang thanh toán.
- Trang lịch sử đặt bàn.
- Trang đánh giá.

### Restaurant Owner

- Dashboard chủ nhà hàng.
- Quản lý thông tin nhà hàng.
- Quản lý bàn.
- Quản lý menu.
- Quản lý món ăn.
- Quản lý đặt bàn.
- Quản lý đơn món.
- Quản lý voucher.
- Quản lý đánh giá.
- Thống kê doanh thu.
- Quản lý nhân viên.

### Admin

- Dashboard admin.
- Quản lý người dùng.
- Quản lý nhà hàng.
- Duyệt nhà hàng.
- Quản lý giao dịch.
- Quản lý báo cáo vi phạm.
- Quản lý đánh giá.
- Quản lý phân quyền.
- Quản lý thông báo.
- Nhật ký hoạt động.

---

## 18. Thứ tự phát triển đề xuất cho AI Planner

### Giai đoạn 1: Khởi tạo dự án

- Tạo project frontend Next.js.
- Cài Tailwind CSS.
- Tạo project backend NestJS.
- Cài Prisma.
- Kết nối PostgreSQL.
- Cấu hình env.
- Cấu hình CORS giữa frontend và backend.

### Giai đoạn 2: Thiết kế database

- Tạo Prisma schema.
- Tạo các model chính.
- Tạo migration.
- Tạo seed data cho roles, users, restaurants, menus, foods.

### Giai đoạn 3: Xây dựng Authentication

- Đăng ký.
- Đăng nhập.
- JWT.
- Middleware bảo vệ route.
- Role guard.
- API lấy thông tin người dùng hiện tại.

### Giai đoạn 4: Xây dựng quản lý nhà hàng

- CRUD nhà hàng.
- Upload ảnh nhà hàng.
- Lọc nhà hàng.
- Hiển thị thông tin, vị trí và chỉ đường đến nhà hàng.
- Xây dựng trang giới thiệu nhà hàng ở frontend.
- Trang chi tiết nhà hàng frontend.

### Giai đoạn 5: Xây dựng menu và món ăn

- CRUD menu.
- CRUD món ăn.
- Cập nhật trạng thái món.
- Hiển thị menu ở frontend.

### Giai đoạn 6: Xây dựng quản lý bàn

- CRUD bàn.
- Cập nhật trạng thái bàn.
- Kiểm tra bàn trống theo ngày giờ.

### Giai đoạn 7: Xây dựng đặt bàn

- Tạo booking.
- Xem booking của người dùng.
- Nhà hàng xác nhận / từ chối booking.
- Người dùng hủy booking.
- Nhân viên check-in.
- Hoàn tất booking.

### Giai đoạn 8: Xây dựng đặt món trước

- Thêm món vào booking.
- Tạo order.
- Cập nhật trạng thái order.
- Hiển thị đơn món cho nhà hàng.

### Giai đoạn 9: Xây dựng thanh toán

- Tạo payment.
- Tích hợp cổng thanh toán.
- Xử lý callback.
- Cập nhật trạng thái payment.
- Cập nhật booking/order sau thanh toán.

### Giai đoạn 10: Xây dựng AI

- API gợi ý món ăn.
- API gợi ý nước lẩu.
- API gợi ý combo.
- Chatbot hỗ trợ đặt bàn.
- Lưu lịch sử gợi ý.

### Giai đoạn 11: Xây dựng đánh giá

- Người dùng đánh giá nhà hàng.
- Hiển thị đánh giá.
- Nhà hàng phản hồi đánh giá.
- Admin xử lý đánh giá vi phạm.

### Giai đoạn 12: Xây dựng notification

- Tạo thông báo khi booking thay đổi.
- Tạo thông báo khi payment thành công.
- Hiển thị danh sách thông báo.
- Đánh dấu đã đọc.

### Giai đoạn 13: Xây dựng dashboard

- Dashboard admin.
- Dashboard chủ nhà hàng.
- Thống kê doanh thu.
- Thống kê booking.
- Thống kê món bán chạy.

### Giai đoạn 14: Hoàn thiện UI/UX

- Responsive.
- Loading state.
- Error state.
- Empty state.
- Toast notification.
- Modal xác nhận.
- Tối ưu giao diện dashboard.

### Giai đoạn 15: Kiểm thử và triển khai

- Test API.
- Test phân quyền.
- Test booking.
- Test payment callback.
- Test AI recommendation.
- Fix bug.
- Deploy frontend.
- Deploy backend.
- Deploy database.

---

## 19. Quy tắc dành cho AI khi code

1. Không viết toàn bộ dự án một lần.
2. Chia thành từng module nhỏ.
3. Mỗi module phải có:
   - Backend API.
   - DTO validation.
   - Service xử lý logic.
   - Controller nhận request.
   - Prisma query.
   - Frontend page.
   - Frontend service gọi API.
4. Sau mỗi module phải kiểm tra chạy được.
5. Không bỏ qua authentication và phân quyền.
6. Không hard-code API key.
7. Code phải dễ đọc, dễ mở rộng.
8. Tên biến rõ ràng.
9. Có xử lý lỗi.
10. Có kiểm tra dữ liệu đầu vào.

---

## 20. Kết quả mong muốn

1. Website khách hàng để xem nhà hàng, menu, đặt bàn, gọi món trước và thanh toán.
2. AI gợi ý món ăn, nước lẩu, combo.
3. Chatbot AI hỗ trợ đặt bàn.
4. Dashboard cho chủ nhà hàng.
5. Dashboard cho admin.
6. Hệ thống phân quyền đầy đủ.
7. Database PostgreSQL rõ ràng.
8. Backend NestJS có cấu trúc module.
9. Frontend Next.js đẹp, responsive.
10. Hệ thống có thể phát triển tiếp thành app mobile hoặc sản phẩm thật.
