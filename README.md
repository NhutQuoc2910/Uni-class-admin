# Uni-Class Web Admin

Cổng quản trị Uni-Class dùng chung API Spring Boot và cơ sở dữ liệu với Android. Admin có thể xem tổng quan, theo dõi chuyên cần theo lớp, khóa/mở khóa tài khoản và lưu trữ lớp.

## Chạy phát triển

Yêu cầu Node 22 và backend đang chạy trên máy phát triển.

```bash
npm ci
npm run dev
```

Mở địa chỉ Vite in trong terminal. Vite chuyển tiếp `/api/v1` đến `http://127.0.0.1:8080`. Khi backend dùng địa chỉ khác, đặt `UNICLASS_API_TARGET` lúc khởi chạy Vite. Đăng nhập bằng tài khoản `ROLE_ADMIN` của môi trường đang sử dụng.

```bash
npm test -- --run
npm run build
```

Bản build nằm trong `dist/`. Dữ liệu dashboard và các thao tác quản trị đều đến từ API Spring Boot.

## Triển khai trên VPS

Nhóm tự triển khai qua SSH bằng Docker Compose. Nginx phục vụ bản build Vite qua HTTPS và chuyển tiếp `/api/v1` đến Spring Boot qua mạng Docker dùng chung. Xem [hướng dẫn triển khai lên VPS](docs/deploy-vps.md). Dùng [checklist nghiệm thu](docs/demo-checklist.md) để chuẩn bị demo.
