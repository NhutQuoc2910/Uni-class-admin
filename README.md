# Uni-Class Web Admin

Cổng quản trị Uni-Class dùng chung API Spring Boot và cơ sở dữ liệu với Android. Admin quản lý vòng đời tài khoản sinh viên và giảng viên, danh mục học vụ, học kỳ, lớp và ghi danh. Tài khoản do admin cấp đăng nhập Android bằng Gmail và mật khẩu đã cấp.

Chi tiết lớp có lịch ngoại lệ và điểm đã công bố. Nhật ký quản trị và điểm danh ở chế độ chỉ đọc. Phiên điểm danh tự chốt khi hết giờ buổi học hoặc được giảng viên phụ trách chốt sớm.

## Triển khai

Nhóm tự triển khai trên VPS qua SSH. Dùng Docker Compose chạy Nginx để phục vụ bản build Vite và chuyển tiếp API đến Spring Boot.

Cập nhật Backend có Flyway V13 trước khi cập nhật Web Admin. Trong đợt phát hành, kiểm tra một tài khoản thử, danh mục học vụ, nhật ký quản trị, lịch và điểm đã công bố. Một tab Admin cũ gọi chốt phiên sẽ nhận `403` từ Backend mới.
