# TITAN GYM — Hệ thống Quản lý Phòng Gym

Hệ thống quản lý phòng tập gym đa nền tảng gồm **Backend API**, **Web Quản trị & Lễ tân (Admin Web)** và **Ứng dụng Di động (Mobile App)** cho Hội viên & Huấn luyện viên (PT).

## Kiến trúc dự án

| Thành phần | Thư mục | Công nghệ |
| :--- | :--- | :--- |
| **Core API** | `API/` | Node.js, Express, TypeScript, Prisma ORM |
| **Admin Web & POS** | `admin-web/` | Next.js (App Router), TypeScript, Tailwind CSS |
| **Mobile App** | `mobile-app/` | React Native, Expo Router, TypeScript |

## Khởi chạy nhanh

```bash
# 1. Backend API
cd API && npm install && npx prisma generate && npm run dev

# 2. Admin Web
cd admin-web && npm install && npm run dev

# 3. Mobile App
cd mobile-app && npm install && npx expo start
```

## Tài liệu nghiệp vụ & Database

Xem chi tiết đặc tả nghiệp vụ các phân hệ (`ADMIN`, `RECEPTIONIST`, `PT`, `MEMBER`) và cấu trúc cơ sở dữ liệu tại **[SPEC.md](./SPEC.md)**.
