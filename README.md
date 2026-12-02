# TITAN GYM — Hệ thống Quản lý Phòng Gym Đa Nền tảng

Hệ thống quản lý phòng tập gym toàn diện gồm **Backend API**, **Web Quản trị & Lễ tân (Admin Web)**, và **Ứng dụng Di động (Mobile App)** dành cho Hội viên & Huấn luyện viên (PT).

---

## 1. Kiến trúc & Công nghệ

| Thành phần | Thư mục | Công nghệ chính |
| :--- | :--- | :--- |
| **Core API** | `API/` | Node.js, Express, TypeScript, Prisma ORM, PostgreSQL / SQLite |
| **Admin Web & POS** | `admin-web/` | Next.js (App Router), React, TypeScript, Tailwind CSS |
| **Mobile App** | `mobile-app/` | React Native, Expo Router, TypeScript |

---

## 2. Phân hệ & Nghiệp vụ chính

### A. Quản trị viên (`ADMIN`)
- **Tổng quan (Dashboard)**: Theo dõi doanh thu, hội viên hoạt động, lịch tập và chỉ số vận hành.
- **Nhân sự, Ca làm, KPI & Bảng lương**:
  - Quản lý tài khoản nhân viên (`ADMIN`, `RECEPTIONIST`, `PT`), phân ca làm việc.
  - Giao chỉ tiêu KPI theo tháng: tính theo **doanh số bán hàng (VNĐ)** đối với Lễ tân/Admin và **số buổi dạy hoàn thành (buổi)** đối với PT.
  - Tính bảng lương tự động từ lương cứng (`baseSalary`, có thể chỉnh sửa trực tiếp) và hoa hồng (`CommissionLog`).
- **Gói tập & Lớp học**: Quản lý gói tập theo thời hạn (`durationDays > 0`) và gói mua thêm buổi PT (`PT_ADDON`, `durationDays = 0`), cùng lịch lớp Group X.

### B. Lễ tân / Thu ngân (`RECEPTIONIST`)
- **Thu ngân POS**: Tìm kiếm nhanh hội viên (ô nhập kết hợp dropdown), bán gói tập, sản phẩm, thanh toán tiền mặt/chuyển khoản/thẻ, tự động xuất hóa đơn & cộng hoa hồng/KPI.
- **Cổng Check-in**: Quét QR hội viên để kiểm tra hiệu lực gói tập và ghi nhận lượt ra/vào.
- **Quản lý Hội viên, Tủ đồ & Kho hàng**: Theo dõi thông tin hội viên, cấp/trả tủ đồ (`Locker`), và quản lý tồn kho sản phẩm.

### C. Huấn luyện viên (`PT`) — Mobile App
- **Lịch dạy & Xác nhận buổi tập**: Duyệt lịch hẹn của hội viên, xem giáo án (`WorkoutLog`), và bấm **Xác nhận kết thúc** buổi tập (cơ chế xác nhận 2 chiều giữa PT & Hội viên).
- **Quản lý Học viên & Chỉ số InBody**: Nhập các chỉ số cân nặng, BMI, tỷ lệ mỡ/cơ cho học viên.
- **Thu nhập & KPI**: Theo dõi số buổi đã dạy, hoa hồng và tiến độ KPI tháng.

### D. Hội viên (`MEMBER`) — Mobile App
- **Thẻ QR Check-in**: Mã QR định danh dùng để check-in tại quầy lễ tân.
- **Đặt lịch & Hoàn thành buổi học**: Đặt lịch tập 1-1 với PT hoặc lớp Group X, hủy lịch trước giờ tập, và bấm **Hoàn thành buổi học** để xác nhận 2 chiều với PT.
- **Gói tập & Thanh toán**: Xem gói đang hoạt động, ví buổi PT, lịch sử hóa đơn điện tử, và gia hạn/mua gói mới.
- **Theo dõi Sức khỏe**: Xem biểu đồ InBody và nhật ký tập luyện.

---

## 3. Khởi chạy nhanh (Development)

```bash
# 1. Backend API
cd API
npm install
npx prisma generate
npm run dev

# 2. Admin Web
cd admin-web
npm install
npm run dev

# 3. Mobile App
cd mobile-app
npm install
npx expo start
```

> Chi tiết phân tích nghiệp vụ và cấu trúc bảng cơ sở dữ liệu xem tại [Nghiệp_vụ.txt](./Nghiệp_vụ.txt).
