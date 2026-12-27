# Lịch sử phát hành

## 1.1.0

**Hiển thị đầy đủ tỉ lệ thắng và số liệu theo kiểu AramHex**

- Đưa tỉ lệ thắng từng lõi theo tướng, chênh lệch theo điểm phần trăm (pp), số trận và thứ hạng cùng bậc lên màn hình chính, thư viện lõi và lớp phủ. Giữ tỉ lệ sở hữu trong phần chi tiết lõi.
- Thêm `Δ hiệu chỉnh` để giảm ảnh hưởng của mẫu nhỏ và kết hợp nhóm người chơi với mẫu tổng thể. Cho phép sắp xếp lõi theo tỉ lệ thắng, Δ hiệu chỉnh hoặc số trận.
- Thêm bậc tướng S/A/B/C/D, bảng so sánh lõi ở cả bốn nhóm người chơi và tỉ lệ thắng cho trang bị cốt lõi, giày, phép bổ trợ, trang bị tình huống và món đầu Vũ Khí Định Mệnh.
- Cho phép đổi nhóm người chơi ngay trên ảnh tướng và thanh tiêu đề lớp phủ. Hiển thị dấu `—` khi thiếu dữ liệu và ghi rõ `Tất cả` khi nhóm đang xem chưa có mẫu.
- Nâng cấp thẻ so sánh 3 lõi với nhãn gợi ý (`Ưu tiên`, `Có thể chọn`, `Nên đổi`, `Tham khảo`, `Tốt nhất nhóm`), cảnh báo mẫu ít và phần hiệu ứng có thể mở rộng.
- Khắc phục lỗi hiển thị `0 thắng` trong chi tiết lõi khi một nhóm người chơi phải dùng lại số liệu `Tất cả`.
- Cập nhật cấu trúc dữ liệu (`schema: 2`) và hiển thị phiên bản ứng dụng trong Cài đặt.

## 1.0.0

**Trợ lý ARAM Hỗn Loạn tiếng Việt cho Windows 10/11 x64**

- 173 tướng, 239 lõi và 425 combo cho bản 26.24. Tra cứu được khi ngoại tuyến.
- Chọn tướng, lọc vai trò, xem trang bị, kỹ năng và so sánh ba lõi.
- Nhận diện thử nghiệm từ biểu tượng trên màn hình, xử lý trên máy. Có thể chỉnh thủ công nếu các lõi dùng chung biểu tượng.
- Kiểm tra dữ liệu và bản phần mềm mới khi mở, sau đó mỗi 3 giờ. Thay đổi trong Cài đặt.

**Cách dùng** — Chạy `ARAM-Mayhem-VN.exe` hoặc giải nén toàn bộ `ARAM-Mayhem-VN-win-x64.zip` và mở file EXE ở thư mục ngoài cùng. Chọn chế độ không viền trong game.

| Phím | Thao tác |
| --- | --- |
| Alt + F8 | Bật hoặc ẩn lớp phủ |
| Alt + F9 | Quét cửa sổ LoL đang ở phía trước |
| Alt + F10 | Bật hoặc tắt nhấp xuyên |

Bản Windows chưa ký số. Đối chiếu tệp với `SHA256SUMS.txt` khi tải. Nhận diện đã được thử với ảnh mẫu, chưa được xác minh trong trận trực tiếp.

Dữ liệu từ [arammayhem.com](https://arammayhem.com/data/) và [czgreat/aramhex-data](https://github.com/czgreat/aramhex-data). Mẫu trận từ máy chủ Trung Quốc. Chỉ dùng phi thương mại. [Hướng dẫn](https://github.com/quang196728/aram-mayhem-vn#readme) · [Nguồn và giấy phép](https://github.com/quang196728/aram-mayhem-vn/blob/main/NOTICE.md).
