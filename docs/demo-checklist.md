# Nghiệm thu Web Admin và Android

## Chuẩn bị

- [ ] Ghi commit của Web Admin, backend và APK Android dùng trong buổi demo.
- [ ] Chuẩn bị tài khoản thử theo ba vai trò admin, sinh viên và giảng viên. Chuẩn bị một lớp đã chốt điểm danh để biểu đồ có dữ liệu và một lớp thử để lưu trữ.
- [ ] Đối chiếu URL demo theo [hướng dẫn triển khai](deploy-vps.md). Android và web cần kết nối cùng backend của buổi demo.

## Kịch bản trình diễn

- [ ] Vào trực tiếp `/classes` bằng URL HTTPS. Đăng nhập tài khoản admin và xác nhận trang danh sách lớp mở đúng.
- [ ] Mở tổng quan, lọc học kỳ và kiểm tra lớp có tỷ lệ chuyên cần. Lớp chưa có lượt dự kiến hiển thị “Chưa có dữ liệu”.
- [ ] Đăng nhập trên điện thoại bằng tài khoản sinh viên thử. Trên web tìm tài khoản đó và xác nhận khóa.
- [ ] Trong Android xác nhận một yêu cầu mới bị từ chối. Thử đăng nhập lại trong lúc khóa, sau đó mở khóa trên web và đăng nhập lại.
- [ ] Tài khoản sinh viên và giảng viên nhận HTTP 403 khi truy vấn API quản trị.
- [ ] Giảng viên mở phiên điểm danh của lớp thử. Từ Web Admin thử lưu trữ và xác nhận thấy yêu cầu chốt phiên. Chốt phiên ở Android, lưu trữ trên web và tải lại danh sách lớp trên Android.
- [ ] Xác nhận lớp có trạng thái đã lưu trữ, giữ lịch sử và từ chối mở phiên hoặc tham gia mới. Kiểm tra đăng xuất khỏi Web Admin.

## Kết quả kiểm thử tại máy phát triển

| Kiểm tra | Kết quả |
|---|---|
| Backend Maven | 117 test qua. |
| PostgreSQL local | Ba ca tích hợp xác nhận lưu trữ đồng thời với mở phiên, giữ lịch sử, tính chuyên cần và giữ khóa khi hồ sơ cập nhật đồng thời. |
| Web Admin | 8 test qua và build Vite thành công. |
| Chrome với Spring Boot và PostgreSQL local | Đăng nhập, dashboard, tìm kiếm, khóa/mở khóa, lưu trữ sau khi chốt phiên. Các yêu cầu REST mà Android dùng được đối chiếu trong kịch bản này. |
| Docker và Nginx local | Hai image build thành công. Đã xác nhận route SPA, API JSON, JWT, chuyển hướng HTTP sang HTTPS và khôi phục proxy sau khi backend đổi IP. Kiểm tra thêm loại tệp Firebase khỏi JAR backend. |
| Android Gradle | 236 unit test qua và tạo APK debug. |
| Android giả lập với backend local | Xác nhận tài khoản đang đăng nhập trở về trang đăng nhập sau khi khóa, báo khóa khi đăng nhập lại, vào được sau mở khóa. Giảng viên thấy lớp do Admin lưu trữ trong tab Đã lưu trữ. |
| Demo trên HTTPS VPS và điện thoại thật | Chờ môi trường demo của nhóm. |

## Kết quả buổi demo

Ghi URL, commit, thiết bị, vai trò tài khoản thử và kết quả từng bước. Lưu thông tin đăng nhập trong cấu hình riêng của nhóm.
