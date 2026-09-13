# Kế hoạch Thiết kế Website Đặt bàn & Quản lý Nhà hàng Lẩu (HotpotHub)

Tài liệu này trình bày kế hoạch thiết kế chi tiết cho dự án **HotpotHub - Website Đặt bàn và Quản lý một Nhà hàng Lẩu**. Hệ thống được xây dựng cho một nhà hàng duy nhất và tối ưu cho nghiệp vụ lẩu: chọn nước lẩu nhiều ngăn, gọi đồ nhúng, quản lý bàn tích hợp bếp ga/từ và hệ thống hút khói, cùng AI gợi ý món ăn và nước lẩu theo khẩu vị hoặc thời tiết.

---

## 1. Nghiệp vụ Đặc thù của Nhà hàng Lẩu (Hotpot Business Logic)

Để biến website từ một trang đặt bàn thông thường thành một hệ thống chuyên dụng cho nhà hàng lẩu, chúng ta cần tích hợp các nghiệp vụ sau:

1. **Lựa chọn Nước lẩu (Broth Split Selection):**
   - Cho phép khách hàng chọn loại nồi lẩu: Nồi 1 ngăn (Single), Nồi 2 ngăn (Uyên Ương - Split Pot), hoặc Nồi 4 ngăn (Quad Pot).
   - Chọn các vị nước lẩu khác nhau cho từng ngăn (ví dụ: một bên cay Tứ Xuyên, một bên ngọt thanh Lẩu Nấm/Lẩu Collagen).
2. **Quản lý Đồ nhúng & Sốt chấm (Dipping Items & Sauces):**
   - Phân loại menu rõ ràng: *Nước lẩu*, *Thịt bò & Thịt heo*, *Hải sản*, *Rau & Nấm*, *Đồ viên*, *Mỳ & Đậu phụ*, *Gia vị & Sốt chấm*.
   - Cho phép khách hàng tự phối hoặc gọi theo Set/Combo định sẵn để tiết kiệm chi phí.
3. **Loại bàn & Thiết bị đi kèm (Table Features):**
   - Bàn lẩu bắt buộc phải đi kèm bếp (Bếp từ âm, Bếp từ dương, Bếp ga) và hệ thống thoát khí (Hút âm dưới bàn, Hút dương trên trần, hoặc Không hút mùi).
   - Phân chia khu vực bàn: Trong nhà (Indoor), Ngoài trời (Outdoor), Phòng VIP (Private Room).
4. **AI gợi ý thông minh (AI Hotpot Recommendation):**
   - Đề xuất nước lẩu phù hợp với độ cay mong muốn hoặc dị ứng.
   - Đề xuất combo đồ nhúng dựa trên số lượng người và ngân sách.
   - Gợi ý nước lẩu "giải nhiệt" nếu thời tiết nóng hoặc nước lẩu "ấm nồng" vào ngày mưa/lạnh.

---

## 2. Thiết kế Cơ sở Dữ liệu Nâng cấp (Database Schema)

Dựa trên cấu trúc database trong `PROJECT_SPEC.md`, chúng ta sẽ bổ sung các trường dữ liệu để đáp ứng nhu cầu kinh doanh lẩu.

### Modifying Schema (Prisma / PostgreSQL Representation)

```mermaid
erDiagram
    users ||--o{ bookings : "creates"
    restaurants ||--o{ restaurant_tables : "has"
    restaurants ||--o{ menus : "possesses"
    menus ||--o{ food_items : "contains"
    bookings ||--|| orders : "associated with"
    bookings ||--o{ booking_tables : "assigns"
    bookings ||--o{ booking_broths : "selects"
    orders ||--o{ order_items : "includes"
    restaurant_tables ||--o{ booking_tables : "booked in"

    restaurant_tables {
        string id PK
        string restaurant_id FK
        string name
        int capacity
        string zone "INDOOR / OUTDOOR / VIP"
        string stove_type "INDUCTION_BUILT_IN / GAS / PORTABLE"
        string ventilation "UNDERGROUND_SUCTION / OVERHEAD_HOOD / NATURAL"
        string status "AVAILABLE / RESERVED / OCCUPIED / CLEANING"
    }

    food_items {
        string id PK
        string menu_id FK
        string name
        string category "BROTH / MEAT / SEAFOOD / VEGETABLE / SAUCE / BEVERAGE / COMBO"
        decimal price
        string description
        string image_url
        int spicy_level "0-5"
        boolean is_vegetarian
        string allergens "seafood, peanuts, etc."
        boolean is_available
    }

    booking_broths {
        string id PK
        string booking_id FK
        string food_item_id FK "Must belong to BROTH category"
        int compartment_index "1, 2, 3, 4"
    }
```

#### Chi tiết các bảng bổ sung/cập nhật:

- **Bảng `restaurant_tables`:**
  - `zone`: Phân khu (Trong nhà, Ngoài trời, phòng VIP).
  - `stove_type`: Loại bếp (Bếp từ âm bàn, bếp ga mini, bếp cồn).
  - `ventilation`: Loại hút mùi (Hút âm, Hút trần, Không hút).
- **Bảng `food_items`:**
  - `category`: Thêm enum phân loại cụ thể cho lẩu (`BROTH` - Nước lẩu, `MEAT` - Thịt nhúng, `SEAFOOD` - Hải sản nhúng, `VEGETABLE` - Rau nấm, `SAUCE` - Sốt chấm, `COMBO` - Set lẩu).
  - `spicy_level`: Độ cay (từ 0 đến 5) - Rất quan trọng khi chọn nước lẩu.
- **Bảng `booking_broths` (Bảng mới để lưu cách chia ngăn nước lẩu):**
  - `id` (PK)
  - `booking_id` (FK)
  - `food_item_id` (FK - Chỉ liên kết với sản phẩm thuộc nhóm `BROTH`)
  - `compartment_index`: Ngăn số mấy (1, 2, 3, 4) tùy theo loại nồi lẩu khách hàng chọn.

---

## 3. Thiết kế Giao diện Website (UI/UX Mockup Design)

Giao diện sẽ sử dụng tông màu ấm ấm, kích thích vị giác (Đỏ cam `#E25822`, Vàng mật ong, Nền tối sang trọng) và ứng dụng Glassmorphism hiện đại.

### 3.1 Trang chủ & Tìm kiếm Nhà hàng Lẩu
- **Hero Section:** Banner động hình ảnh nồi lẩu bốc khói nghi ngút, đi kèm thanh tìm kiếm bản đồ vị trí và bộ lọc nhanh.
- **Bộ lọc đặc trưng (Hotpot Filters):**
  - Lọc theo loại nước lẩu ưa thích (Cay Tứ Xuyên, Lẩu Thái, Lẩu Nấm, Lẩu Kê Gà).
  - Lọc theo loại bếp & hệ thống hút mùi (Ví dụ: khách đi tiếp khách cần bàn hút âm phòng VIP sạch sẽ, không bám mùi).
  - Khoảng cách và Đánh giá.

### 3.2 Trang Đặt bàn & Thiết lập Nồi lẩu (Booking Flow)
Quy trình đặt bàn trải nghiệm qua 3 bước (Wizard Flow):
1. **Bước 1: Chọn Thông tin Cơ bản:**
   - Ngày, giờ đến, số lượng người.
   - Chọn loại bàn mong muốn (Có hút khói, phòng VIP, bàn dài cho nhóm đông).
2. **Bước 2: Thiết lập Nồi lẩu (Visiual Pot Builder):**
   - UI hiển thị mô phỏng một chiếc nồi lẩu hình tròn chia làm 1, 2 hoặc 4 ngăn.
   - Khách hàng bấm chọn từng ngăn trên hình vẽ và chọn vị nước lẩu tương ứng trong menu trượt bên cạnh.
   - Hiển thị mức độ cay của từng ngăn để cảnh báo bằng các ký hiệu quả ớt.
3. **Bước 3: Chọn Đồ nhúng & Đặt trước (Interactive Pre-order):**
   - Menu hiển thị chia theo tab (Thịt nhúng, Hải sản, Rau nấm, Combo).
   - Có mục gợi ý từ AI: *"Dựa trên 4 người đi, AI khuyên bạn nên chọn Combo Lẩu Thái thập cẩm và thêm 1 đĩa bò Wagyu nhúng kèm"*.
   - Tích hợp thanh toán đặt cọc giữ chỗ (VNPay/MoMo).

### 3.3 Dashboard Cho Chủ/Nhân viên Nhà hàng Lẩu
- **Quản lý sơ đồ bàn thời gian thực (Real-time Table Matrix):**
  - Hiển thị trạng thái đồ họa các bàn: Bàn đang trống (Xanh), Bàn đã được đặt trước kèm nồi lẩu ngăn mấy (Vàng), Bàn đang ăn cần tiếp nước lẩu (Đỏ), Bàn đang dọn dẹp nhiều dầu mỡ (Xám).
- **Màn hình Bếp (Kitchen Service Screen):**
  - Hiển thị danh sách các đơn đặt món trước phân loại theo: Nước lẩu cần pha chế (Ngăn 1 vị gì, ngăn 2 vị gì), Đồ nhúng cần cắt thái (Thịt bò thái lát xếp đĩa, rau rửa sạch).
  - Giúp đẩy nhanh tốc độ phục vụ ngay khi khách vừa check-in vào bàn.

---

## 4. Tích hợp Trí tuệ nhân tạo (AI Integration Plan)

Hệ thống sử dụng Gemini API hoặc OpenAI API để vận hành 2 tính năng chính:

### 4.1 Chatbot Trợ lý Đặt bàn & Tư vấn Lẩu (AI Hotpot Assistant)
- Chatbot nổi (Floating Chat widget) ở góc màn hình có khả năng:
  - Trả lời câu hỏi: *"Nước lẩu nào không cay phù hợp cho trẻ em?"* -> Gợi ý lẩu nấm hoặc lẩu trường thọ.
  - Hỗ trợ đặt bàn trực tiếp qua chat bằng cách phân tích cú pháp ngôn ngữ tự nhiên (NLP) của khách hàng để lấy ra ngày/giờ/số người và tự động điền vào form đặt bàn.

### 4.2 Công cụ Gợi ý Gọi món (AI Recommendation Engine)
- Khi gọi món trước, hệ thống phân tích các biến đầu vào:
  - Khẩu vị (Thích ăn cay, ăn ngọt, thanh đạm).
  - Vấn đề sức khỏe/Dị ứng (Dị ứng hải sản, không ăn được gluten).
  - Ngân sách tối đa của bữa ăn.
  - Số lượng thành viên (Người lớn/Trẻ em).
- **Prompt mẫu gửi tới AI:**
  ```text
  Bạn là chuyên gia ẩm thực tại nhà hàng lẩu HotpotHub. 
  Hãy thiết lập 1 combo tối ưu gồm nước lẩu (phân chia ngăn nếu cần) và các món nhúng từ danh sách thực đơn sau: [Danh sách thực đơn JSON]
  Yêu cầu khách hàng:
  - Số lượng: 4 người lớn.
  - Ngân sách: Dưới 1,200,000 VND.
  - Khẩu vị: 2 người thích cay đậm đà, 2 người thích thanh đạm ngọt tự nhiên. Không ăn được thịt cừu.
  Hãy trả về định dạng JSON gồm các trường: nước lẩu đề xuất cho nồi 2 ngăn, danh sách đĩa nhúng kèm số lượng, lý do gợi ý xúc tích và tổng giá tiền.
  ```

---

## 5. Kế hoạch Phát triển Dự án (Implementation Roadmap)

Chúng ta chia dự án thành 3 chặng chính để đảm bảo kiểm soát chất lượng hoàn hảo:

```mermaid
gantt
    title Kế hoạch Triển khai HotpotHub
    dateFormat  YYYY-MM-DD
    section Thiết lập & DB
    Tạo Project & Config      :active, 2026-07-11, 2d
    Thiết kế Database Prisma  : 1d
    Seed dữ liệu lẩu mẫu      : 1d
    section Backend NestJS
    Auth & Phân quyền         : 3d
    API Nhà hàng & Sơ đồ bàn  : 3d
    API Đặt bàn & Chọn nước lẩu: 4d
    Tích hợp Thanh toán & AI   : 4d
    section Frontend Next.js
    Xây dựng Layout Hệ màu Lẩu: 3d
    UI Đặt bàn & Pot Builder  : 4d
    Dashboard Chủ & Bếp       : 4d
    section Kiểm thử & Rollout
    Kiểm thử tích hợp & Fix lỗi: 3d
```

---

## 6. Kế hoạch Kiểm thử (Verification Plan)

### 6.1 Kiểm thử Tự động (Automated / Integration Tests)
- **Unit Test (NestJS):** Viết các test case bằng Jest kiểm tra logic phân tách ngăn lẩu và tính tiền đặt bàn:
  - Đảm bảo khách hàng không thể chọn quá số ngăn của loại nồi đã chọn (Ví dụ: Nồi Uyên ương 2 ngăn không được chọn 3 loại nước lẩu).
  - Kiểm tra logic áp dụng voucher giảm giá trên tổng hóa đơn đặt món trước.
- **API Integration Test:** Sử dụng Supertest trong NestJS để kiểm thử luồng tạo đặt bàn:
  - `POST /bookings` tạo đặt bàn ở trạng thái `Pending`.
  - Giả lập callback thanh toán của cổng VNPay/MoMo để tự động cập nhật trạng thái bàn sang `Confirmed` và đổi trạng thái bàn sang `Reserved`.

### 6.2 Kiểm thử Thủ công (Manual Verification)
- **Kịch bản 1: Trải nghiệm chọn nước lẩu nhiều ngăn của khách hàng (Customer Pot Selector Validation):**
  1. Người dùng mở trang đặt bàn của nhà hàng lẩu.
  2. Chọn nồi lẩu 2 ngăn. UI nồi lẩu cập nhật chia đôi.
  3. Chọn ngăn 1: Lẩu Tứ Xuyên (Mức cay 4). Chọn ngăn 2: Lẩu Cá Thác Lác (Mức cay 0).
  4. Xác nhận chọn thêm 3 đĩa Bò Mỹ nhúng lẩu, 1 giỏ rau nấm.
  5. Tiến hành đặt bàn và thanh toán thử nghiệm qua VNPay Sandbox.
  6. Kiểm tra xem booking sau khi thanh toán hiển thị đúng thông tin từng ngăn lẩu và món nhúng trong lịch sử đặt bàn hay không.
- **Kịch bản 2: Đồng bộ hóa sơ đồ bàn tại Dashboard của chủ nhà hàng (Real-time Management):**
  1. Mở trang quản trị chủ nhà hàng (Dashboard Owner) và trang đặt bàn của khách song song trên 2 tab trình duyệt.
  2. Khách thực hiện đặt bàn số 15 đi kèm bếp từ hút trần.
  3. Xác nhận thanh toán cọc thành công.
  4. Quan sát trên Sơ đồ bàn của chủ nhà hàng xem Bàn 15 có lập tức đổi màu từ Trống (Xanh) sang Đã đặt (Vàng) hay không.
  5. Nhân viên bếp kiểm tra tab đơn chuẩn bị xem có hiển thị đúng thông số nồi lẩu 2 ngăn của bàn 15 để chuẩn bị nước lẩu trước hay không.

---

## 7. Các Bước Chi Tiết Xây Dựng Hệ Thống (10 Bước Triển Khai)

Dưới đây là mô tả chi tiết công việc cụ thể cho từng bước để lập trình viên/AI có thể thực hiện tuần tự:

### Bước 1: Khởi tạo codebase & Liên kết CORS
- **Backend (NestJS):** Cài đặt các gói JWT, Passport, Prisma Client, class-validator, config. Bật CORS cho phép origin của frontend.
- **Frontend (Next.js):** Thiết lập cấu trúc thư mục App Router, chuẩn bị Axios/Fetch API client với baseURL chỉ định tới Backend. Cài Axios, Tailwind CSS, Heroicons.

### Bước 2: Database Schema & Seed mẫu lẩu
- Khởi tạo file `schema.prisma`. Định nghĩa đầy đủ các bảng dữ liệu nâng cấp gồm `users`, `restaurants`, `restaurant_tables` (phục vụ đặc thù bếp/hút mùi), `booking_broths` (phục vụ nồi lẩu nhiều ngăn).
- Chạy lệnh migration của Prisma.
- Viết file `prisma/seed.ts` chứa dữ liệu mẫu: các vị nước lẩu (Mala, Thái, Nấm, Cà chua), menu đồ nhúng (Bò Wagyu, Nấm kim châm, Đậu hũ phô mai), loại bàn (Bàn VIP 4 người có bếp từ hút âm).

### Bước 3: Đăng nhập & Xác thực phân quyền
- Xác thực đăng nhập qua JWT, trả về token và lưu tại HttpOnly Cookie hoặc LocalStorage ở Frontend.
- Thiết lập `RolesGuard` ở NestJS để phân quyền dựa trên metadata `@Roles()`. Chặn truy cập trái phép của Khách hàng vào dashboard của Chủ nhà hàng.
- Xây dựng UI Login/Register đẹp mắt sử dụng hiệu ứng lẩu động nhẹ ở background.

### Bước 4: Nghiệp vụ quản lý Bàn & Menu lẩu
- Backend cung cấp CRUD APIs cho chủ nhà hàng để quản lý món ăn (thêm thuộc tính độ cay, phân loại nhúng/nước lẩu), quản lý bàn (gán thông số loại bếp, hệ thống hút khói).
- Frontend hiển thị danh sách dạng bảng & lưới lọc tiện lợi cho chủ quán.

### Bước 5: Pot Builder & Đặt bàn
- Xây dựng UI vòng tròn nồi lẩu trực quan trên Next.js:
  - Khách hàng bấm chọn số lượng ngăn (1, 2, 4) -> SVG nồi lẩu chia ngăn tương ứng.
  - Bấm vào từng ngăn để áp vị nước lẩu từ thực đơn.
- Gửi dữ liệu đặt bàn kèm thông tin mảng `booking_broths` lên API `POST /bookings`.

### Bước 6: Giỏ hàng đồ nhúng đặt trước (Pre-order)
- Sau khi chọn xong nồi lẩu, hướng người dùng tới trang chọn đồ nhúng ăn kèm.
- Tính toán tổng tiền ước tính realtime ở Frontend.
- Lưu thông tin đặt trước vào bảng `order_items` liên kết với booking ID tương ứng.

### Bước 7: Cổng thanh toán tiện tử (Sandbox)
- Tích hợp API tạo link thanh toán VNPay/MoMo. Điều hướng người dùng tới trang sandbox của cổng thanh toán.
- Thiết lập API xử lý IPN/Callback ở Backend để đối soát chữ ký số (Checksum hmac) và thay đổi trạng thái booking thành `Confirmed` đồng thời gửi email thông báo.

### Bước 8: Trí tuệ nhân tạo (Gemini AI Services)
- Xây dựng API `POST /ai/recommend-hotpot`: Gửi danh sách menu thực tế và cấu hình sở thích của khách hàng (hoặc thông tin thời tiết hiện thời qua API thời tiết) cho Gemini API để nhận về đề xuất combo phù hợp nhất.
- Tích hợp Chatbot AI trực quan góc phải màn hình để hướng dẫn đặt bàn tự động thông qua việc trích xuất thực thể (entity extraction) từ câu chat.

### Bước 9: Real-time Sơ đồ bàn & Màn hình Bếp
- Sử dụng Socket.io / Server-Sent Events (SSE) để đồng bộ hóa trạng thái sơ đồ bàn.
- Khi khách hàng check-in, bàn đổi màu đỏ (Occupied) trên giao diện chủ quán.
- Màn hình bếp tự động cập nhật danh sách nước lẩu và khay đồ nhúng cần chuẩn bị theo thứ tự đặt bàn.

### Bước 10: Viết Tests & Triển khai
- Chạy các kịch bản kiểm thử tích hợp (E2E) tự động bằng Jest để mô phỏng luồng đặt bàn trọn vẹn.
- Triển khai sản phẩm lên các nền tảng đám mây (Vercel cho frontend, Render/Railway cho backend & Supabase cho database).

