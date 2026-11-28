# Triển khai Web Admin trên VPS

## Chuẩn bị

- VPS chạy Docker và Docker Compose, có hai checkout `Uni-class-backend` và `Uni-class-admin` theo phiên bản dự định bàn giao.
- Tên miền Web Admin trỏ tới VPS. Chuẩn bị chuỗi chứng chỉ TLS và private key ở đường dẫn tuyệt đối trên VPS. Dành cổng 80 và 443 cho Nginx hoặc xác định cổng phù hợp với cấu hình đang chạy trên VPS.
- Cấu hình backend ở VPS có kết nối PostgreSQL, `JWT_SECRET` và `OTP_HMAC_SECRET` do nhóm cấp. Kiểm tra hoặc đổi mật khẩu khởi tạo admin đang lưu trong DB và dùng tài khoản thử riêng khi kiểm tra.
- Backend trong container lắng nghe cổng 8080. Docker Compose backend tạo mạng `uniclass-edge`. Nếu dùng tên khác, đặt cùng `UNICLASS_EDGE_NETWORK` ở cả hai checkout.

## Build và chạy qua SSH

Ghi lại commit hiện đang chạy của hai repo. Qua SSH, checkout hai phiên bản đã duyệt. Khởi động backend trước để tạo mạng Docker dùng chung.

```bash
cd ~/Uni-class-backend
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

Trong checkout Admin, đặt `ADMIN_HOSTNAME`, `ADMIN_TLS_FULLCHAIN` và `ADMIN_TLS_KEY` trong môi trường shell hoặc tệp `.env` cục bộ. Hai biến TLS chứa đường dẫn đến tệp trên VPS. Mặc định Nginx dùng cổng công khai 80/443 và cổng chuyển hướng HTTP local `127.0.0.1:18081`. Có thể cấu hình `ADMIN_PUBLIC_HTTP_PORT`, `ADMIN_HTTPS_PORT` và `ADMIN_HTTP_PORT` theo nhu cầu của máy chủ.

```bash
cd ~/Uni-class-admin
docker compose -f compose.yml -f compose.vps.yml config --quiet
docker compose -f compose.yml -f compose.vps.yml up -d --build
docker compose -f compose.yml -f compose.vps.yml ps
```

Nginx nhận HTTPS và gửi API cùng origin đến `edulens-backend:8080`. Truy cập trực tiếp route web như `/classes` dùng entry point của SPA.

## Gắn tệp Firebase khi có bật FCM

Đặt tệp Firebase service account ngoài hai checkout và cấp quyền đọc cho user chạy backend trong container. Thêm đường dẫn tuyệt đối bằng biến `FIREBASE_CREDENTIALS_FILE`. Đặt `COMPOSE_FILE=docker-compose.yml:docker-compose.firebase.yml` vào `.env` của backend để dùng cấu hình bổ sung khi chạy Compose. Tệp được gắn chỉ đọc vào container lúc chạy.

Sau khi khởi động, dùng `docker compose exec -T edulens-backend test -r /run/secrets/uniclass-firebase.json` để kiểm tra quyền đọc và kiểm tra thông báo FCM bằng thiết bị demo. Với backend local chạy từ Maven, cấp đường dẫn tệp riêng qua `FIREBASE_CONFIG_PATH`.

## Smoke test và cập nhật

1. Mở `https://<tên-miền-web>/classes`. Xác nhận trình duyệt vào trang đăng nhập và trở lại danh sách lớp sau khi đăng nhập admin.
2. Gọi `GET /api/v1/admin/overview` qua hostname web khi chưa đăng nhập. Kỳ vọng HTTP 401 và JSON. Khi đăng nhập admin từ web, cùng API trả 200 và các thẻ dashboard hiện số liệu.
3. Kiểm tra dashboard, tìm kiếm, khóa/mở khóa tài khoản thử và lưu trữ lớp thử theo checklist demo. Xem lỗi bằng `docker compose -f compose.yml -f compose.vps.yml logs --tail=100 admin-web`.
4. Khi thay chứng chỉ trên VPS, chạy lại Compose với `--force-recreate admin-web` và kiểm tra HTTPS. Khi rollback, checkout các commit đã ghi và chạy lại `up -d --build`, backend trước, web sau.

## Kiểm tra riêng trên máy phát triển

Chạy backend trước. Sau đó trong repo Admin dùng `docker compose up -d --build` và mở `http://127.0.0.1:18081`. Cấu hình local phục vụ HTTP qua loopback cho kiểm thử.

Test giao dịch lưu trữ và mở phiên chạy trên PostgreSQL local dùng một lần. Từ checkout backend, tạo database test riêng tên `uniclass_admin_test` và đặt `ADMIN_TEST_DB_URL` theo dạng `jdbc:postgresql://127.0.0.1:<port>/uniclass_admin_test`. Đặt `ADMIN_TEST_DB_USERNAME` và `ADMIN_TEST_DB_PASSWORD` tương ứng rồi chạy `bash ./mvnw -B -Dtest=AdminClassArchivePostgresIT test`. Test này khởi tạo lại schema trong database test.
