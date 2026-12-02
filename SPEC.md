# ĐẶC TẢ NGHIỆP VỤ & CƠ SỞ DỮ LIỆU — TITAN GYM

---

## PHẦN I. PHÂN TÍCH NGHIỆP VỤ THEO VAI TRÒ

### 1. QUẢN TRỊ VIÊN (ADMIN) — Web Quản trị (Dashboard)

#### 1.1. Quản lý Nhân sự, Ca làm việc, KPI & Lương
- **Quản lý Hồ sơ & Tài khoản**: Tạo, phân quyền (`ADMIN`, `RECEPTIONIST`, `PT`), theo dõi thông tin cá nhân và trạng thái hoạt động.
- **Lịch làm việc (Shift Scheduling)**: Tạo và phân ca làm việc cho Lễ tân và PT theo ngày/tuần; xem lịch trực toàn phòng tập.
- **Quản lý Chỉ tiêu (KPI)**: Thiết lập chỉ tiêu mục tiêu hàng tháng theo từng vai trò:
  - **Sales / Lễ tân / Admin**: Tính theo **doanh số bán hàng (VNĐ)** tại POS.
  - **PT**: Tính theo **số buổi dạy hoàn thành (buổi)** — tự động cộng `+1` mỗi khi hoàn thành buổi tập.
- **Cấu hình Hoa hồng (Commission)**: Định nghĩa tỷ lệ `%` hoặc mức cố định theo gói tập bán được (`SALE`) hoặc trên mỗi buổi dạy thực tế (`SESSION`).
- **Bảng lương (Payroll)**: Tự động tổng hợp lương cứng (`baseSalary`, có thể chỉnh sửa trực tiếp) + tổng hoa hồng trong tháng.

#### 1.2. Quản lý Gói tập, Lớp học & Kho hàng
- **Gói tập (Membership Plans)**: Quản lý gói tập theo thời hạn (`durationDays > 0`) và gói mua thêm buổi PT (`PT_ADDON`, `durationDays = 0`).
- **Lớp học nhóm (Group X)**: Tạo lịch lớp Yoga, Zumba, Đạp xe... kèm sức chứa tối đa.
- **Kho hàng (Inventory)**: Quản lý sản phẩm bán kèm (nước uống, thực phẩm bổ sung, phụ kiện), giá bán và số lượng tồn kho.

#### 1.3. Thống kê & Báo cáo (Analytics)
- Doanh thu theo ngày/tháng, cơ cấu nguồn thu (gói tập vs sản phẩm), lượt check-in, tỷ lệ hoàn thành KPI.

---

### 2. LỄ TÂN / THU NGÂN (RECEPTIONIST) — Web POS & Check-in

#### 2.1. Thu ngân POS
- Tìm kiếm nhanh hội viên bằng ô nhập kết hợp danh sách gợi ý (tên/SĐT).
- Tạo hóa đơn bán gói tập hoặc sản phẩm, hỗ trợ đa phương thức thanh toán (`CASH`, `TRANSFER`, `CARD`, `MOMO`).
- Tự động kích hoạt/gia hạn gói tập, cộng buổi PT, ghi nhận doanh thu KPI và hoa hồng cho thu ngân.

#### 2.2. Cổng Check-in (QR Scanner)
- Mở camera quét mã QR từ Mobile App của hội viên để kiểm tra hiệu lực gói tập và ghi nhận lượt check-in.

#### 2.3. Quản lý Hội viên, Tủ đồ & Kho hàng
- Tra cứu, cập nhật thông tin hội viên; cấp/thu hồi tủ đồ (`Locker`); theo dõi tồn kho sản phẩm.

---

### 3. HUẤN LUYỆN VIÊN (PT) — Mobile App

- **Quản lý Lịch dạy**: Thiết lập khung giờ rảnh, duyệt/từ chối lịch đặt của hội viên.
- **Xác nhận hoàn thành buổi tập (2 chiều)**: Bấm **Xác nhận kết thúc** trên app; khi hội viên cũng bấm **Hoàn thành buổi học**, buổi tập chuyển sang `COMPLETED`, tự động trừ `1` buổi PT của hội viên, cộng hoa hồng và `+1` KPI cho PT.
- **Giáo án & Chỉ số InBody**: Ghi nhật ký tập luyện (`WorkoutLog`) và nhập chỉ số cơ thể (cân nặng, BMI, tỷ lệ mỡ/cơ) cho học viên.
- **Theo dõi Thu nhập & KPI**: Xem số buổi đã dạy, hoa hồng và tiến độ KPI tháng.

---

### 4. HỘI VIÊN (MEMBER) — Mobile App

- **Thẻ QR Check-in**: Hiển thị mã QR cá nhân để check-in tại quầy lễ tân.
- **Đặt lịch & Hoàn thành buổi học**: Đặt lịch tập 1-1 với PT hoặc lớp Group X; hủy lịch trước giờ tập tối thiểu 2 tiếng; bấm **Hoàn thành buổi học** để xác nhận 2 chiều với PT.
- **Gói tập & Thanh toán**: Xem gói đang hoạt động, ví buổi PT, lịch sử hóa đơn điện tử, và mua/gia hạn gói mới.
- **Theo dõi Sức khỏe**: Xem biểu đồ InBody và nhật ký tập luyện.

---

### 5. KHÁCH VÃNG LAI (LANDING PAGE) — Web Công khai

- Giới thiệu phòng tập, cơ sở vật chất, đội ngũ PT, bảng giá gói tập và lịch lớp Group X công khai.
- Kiến trúc gộp chung trong `admin-web` (nhóm `(common)` công khai, nhóm `(admin)` và `(pos)` bảo vệ bởi `RoleGuard`).

---

## PHẦN II. PHÂN TÍCH CƠ SỞ DỮ LIỆU

### 1. Phân hệ Người dùng & Nhân sự

#### Bảng `User` (Tài khoản gốc)
| Trường dữ liệu | Kiểu dữ liệu | Khóa | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | Int | PK | ID tự tăng |
| `phone` | String | Unique | Số điện thoại (tên đăng nhập) |
| `passwordHash` | String | | Mật khẩu đã mã hóa |
| `fullName` | String | | Họ và tên |
| `role` | String | | `ADMIN`, `RECEPTIONIST`, `PT`, `MEMBER` |
| `baseSalary` | Float | | Lương cứng hàng tháng (dùng tính Payroll) |
| `isActive` | Boolean | | Trạng thái hoạt động |

#### Bảng `MemberProfile` & `TrainerProfile`
- `MemberProfile`: Liên kết 1-1 với `User`, lưu `remainingPtSessions` (ví buổi PT), `qrCodeToken`, thông tin sức khỏe.
- `TrainerProfile`: Liên kết 1-1 với `User`, lưu chuyên môn (`specialty`), kinh nghiệm, đánh giá.

---

### 2. Phân hệ Gói tập, Đăng ký & Hóa đơn

#### Bảng `MembershipPlan`
| Trường dữ liệu | Kiểu dữ liệu | Khóa | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | Int | PK | Mã gói tập |
| `name` | String | | Tên gói |
| `price` | Float | | Giá niêm yết (VNĐ) |
| `durationDays` | Int | | Số ngày hiệu lực (`0` nếu là gói `PT_ADDON`) |
| `ptSessions` | Int | | Số buổi PT cộng vào ví |
| `tag` | String? | | `SILVER`, `GOLD`, `DIAMOND`, `PT_ADDON`, `TRIAL` |

#### Bảng `MemberSubscription`, `Invoice`, `InvoiceItem`, `Product`
- `MemberSubscription`: Lưu gói đang kích hoạt của hội viên (`startDate`, `endDate`, `status`).
- `Invoice` & `InvoiceItem`: Lưu hóa đơn bán hàng tại POS hoặc thanh toán online (`totalAmount`, `paymentMethod`, `cashierId`, `memberId`).
- `Product`: Lưu danh mục sản phẩm bán kèm và tồn kho (`stock`).

---

### 3. Phân hệ Lịch tập, Giáo án & Sức khỏe

#### Bảng `Booking`
| Trường dữ liệu | Kiểu dữ liệu | Khóa | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | Int | PK | Mã lịch hẹn |
| `memberId` | Int | FK | Hội viên đặt lịch |
| `trainerId` | Int? | FK | PT hướng dẫn (nếu tập 1-1) |
| `groupClassId` | Int? | FK | Lớp Group X (nếu đặt lớp nhóm) |
| `startTime` / `endTime` | DateTime | | Thời gian bắt đầu & kết thúc |
| `status` | String | | `PENDING`, `CONFIRMED`, `PT_CONFIRMED`, `MEMBER_CONFIRMED`, `COMPLETED`, `CANCELLED` |

- `WorkoutLog` & `BodyMetric`: Lưu nhật ký bài tập của từng buổi và lịch sử chỉ số InBody của hội viên.

---

### 4. Phân hệ KPI, Hoa hồng & Tiện ích

#### Bảng `StaffKPI` (Chỉ số đánh giá KPI)
| Trường dữ liệu | Kiểu dữ liệu | Khóa | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | Int | PK | Mã KPI |
| `userId` | Int | FK | Nhân viên được giao KPI |
| `month` / `year` | Int | | Tháng / Năm đánh giá |
| `targetAmount` | Float | | Chỉ tiêu mục tiêu tháng (VNĐ đối với Lễ tân/Admin; số buổi dạy đối với PT) |
| `achievedAmount` | Float | | Giá trị thực tế đạt được (tự động cộng doanh thu POS cho Lễ tân/Admin, hoặc `+1` mỗi buổi dạy hoàn thành cho PT) |

- `CommissionRate` & `CommissionLog`: Quy định mức hoa hồng (`SALE` / `SESSION`) và nhật ký hoa hồng thực tế phát sinh.
- `StaffShift`, `CheckInLog`, `Locker`: Quản lý ca trực, lịch sử check-in QR và tủ đồ thông minh.
