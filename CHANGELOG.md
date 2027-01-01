# Lịch sử phát hành

## 3.0.1

- Sửa kết nối League Client và dữ liệu trong trận trên máy dùng thiết lập TLS cũ của .NET. Ứng dụng dùng giao thức mặc định của Windows qua .NET Framework 4.8.
- Giữ bảng chọn tướng khi cửa sổ phụ nhận tiêu điểm và khi chuyển tiêu điểm trong thời gian ngắn. Giữ túi đồ qua lần đọc bị gián đoạn khi đổi chế độ hiển thị.
- Tái sử dụng tên lõi đã xác nhận khi dòng chữ xê dịch nhẹ. Kiểm tra lại khi đổi tên dù hình giống nhau. Loại thêm cảnh nền sáng trước khi gửi ảnh sang WebView.
- Phân biệt trận đã hủy với thắng/thua, bỏ qua các trận đã hủy khi tính số liệu cá nhân.
- Thêm tùy chọn kiểm tra kết nối thật bằng `--self-test --client`.

## 3.0.0

- Đồng bộ lịch sử Hỗn Loạn theo tài khoản League Client, hiển thị Riot ID và loại trùng theo mã trận. Cho phép lưu tối đa 100 trận trên máy cá nhân.
- Xem thống kê theo tướng, kết quả, KDA, sát thương, bộ đồ và tỉ lệ thắng với lõi đã chọn. Giữ lịch sử trong phiên theo mặc định.
- Bổ sung số đo thời gian từ lúc chụp đến khi đặt nhãn trong Cài đặt. Hỗ trợ nhận diện chiêu cường hóa từ hình Q/W/E/R của tướng sau khi đọc tên lõi.

## 2.7.0

- Thiết lập nhanh, chọn chu kỳ quét 40/60/120 ms, góc riêng cho sảnh, khóa vị trí, giữ phím để xem và tự thoát sau khi mất kết nối.
- Nhập và xuất cấu hình JSON. Tệp không bật các thao tác tự động và không chứa tài khoản, ảnh hay lịch sử.

## 2.6.0

- Xác nhận lõi vừa chọn bằng một lần nhấn. Đánh dấu combo theo tướng và lõi đang cầm, giữ nguyên tier gốc.
- Bộ đồ lưu riêng từng tướng. Thu gọn được bảng lên đồ, kiểm tra món đã mua và gợi ý món tiếp theo theo túi đồ và số vàng từ Live Client. Giá là ước tính theo công thức trang bị.

## 2.5.0

- Nhãn gọn, chữ lớn hoặc đầy đủ. Giữ Shift để xem số trận và thứ hạng. Có chế độ viền tương phản cao.
- Sảnh có đánh dấu tướng yêu thích, âm báo tùy chọn, viền mới xuất hiện một lần và chế độ thu gọn. Rê chuột để xem chênh lệch tỉ lệ thắng, hai lõi nổi bật và ba món đầu.

## 2.4.0

- Tích hợp bộ đọc tên Việt và Anh, hoạt động khi máy không có Windows OCR. Windows OCR hỗ trợ thêm khi chưa rõ chữ.
- So lại vùng tên khi đổi thẻ trùng biểu tượng. Không dùng lại tier hoặc lựa chọn sửa tay của tên cũ khi chữ thay đổi. Tái sử dụng kết quả của từng ô còn nguyên.
- Trong Cài đặt có thể bật **Phím lưu mẫu lỗi**. Nhấn **Alt + Shift + F9** trong trận để lưu vùng trên của dãy thẻ tại máy. Có nút mở thư mục mẫu. Hãy kiểm tra ảnh trước khi chia sẻ và xóa ảnh trên máy dùng chung.

## 2.3.0

- **Sảnh chọn tướng** giữ nguyên ô khi client gửi lại danh sách theo thứ tự khác. Đội đã chọn và ghế chờ ở hai vùng riêng, có tên, bậc và tỉ lệ thắng. Viền vàng đánh dấu bạn, viền xanh đánh dấu tối đa ba tướng có hạng cao nhất trên ghế chờ. Tắt quét ảnh tự động ở sảnh. Nếu mất kết nối LCU, nhấn **Alt + F9** để quét thủ công.
- **Lõi → Q W E R** hiển thị bậc và tỉ lệ thắng theo tướng. Phân biệt HEAVY, POWER, THRASH và DOOM cùng các lõi dùng chung hình bằng tên thẻ. Tên của một số lõi gắn với chiêu cố định có thể nhận diện ngoại tuyến khi không có Windows OCR.
- **Gói chỉ số** được đối chiếu với 35 biểu tượng mảnh chỉ số. Chế độ gọn không tự mở bảng so sánh khi còn tên chưa xác định. Khi một thẻ thay đổi, ứng dụng kiểm tra lại trước khi thay kết quả cũ.
- **Lên đồ** có tab riêng trong trận. Chọn bộ để xem thứ tự mua, tên món, tỉ lệ thắng, đồ khởi đầu, giày, phép bổ trợ và kỹ năng. Nút xuất sử dụng đúng bộ đang xem.

## 2.2.0

- Tự mở lớp phủ ở sảnh chọn tướng khi kết nối được League Client. Nhận sự kiện đổi tướng và ghế chờ qua WebSocket, có kiểm tra định kỳ dự phòng. Lớp phủ bám theo cửa sổ LoL khi chọn vị trí neo góc.
- Đưa tối đa ba tướng có thứ hạng cao nhất trên ghế chờ lên hàng nút **Đổi**. Bấm một lần để gửi yêu cầu. Khi chỉ ghế chờ thay đổi, giữ nguyên danh sách lõi bên dưới.
- Thêm nút **Bật tự quét** trên thanh chính. Trong trận, chu kỳ kiểm tra mục tiêu là 60 ms. Tái sử dụng bộ nhớ, bỏ qua ảnh trùng và chỉ xử lý vùng chứa thẻ khi tự quét.
- Hiện sớm số liệu các lõi đã nhận ra. Đọc tên lõi trùng biểu tượng bằng các gói ngôn ngữ Windows OCR sẵn có trên máy. Bỏ kết quả cũ khi người chơi đổi thẻ.
- Bổ sung kiểm thử tốc độ, trường hợp chỉ đổi một thẻ, OCR trả kết quả muộn và hiển thị nhãn khi bảng phụ đang ẩn.

## 2.1.0

- Thêm nhãn nhấp xuyên trên từng thẻ lõi trong cửa sổ LoL. Chọn **Gọn trong trận**, **Nhãn và bảng** hoặc **Chỉ bảng**. Nhãn ẩn khi rời game.
- So sánh được cả bốn thẻ từ lúc nhận diện đến khi tính gợi ý. Có thể **Thêm lõi thứ tư** khi nhập tay.
- Đối chiếu tên các lõi dùng chung biểu tượng bằng Windows OCR cục bộ. Nếu không phân biệt chắc chắn, bảng cho phép chọn lại tên.
- Đổi phím tắt trong Cài đặt. Tổ hợp mặc định là Alt + F8, Alt + F9 và Alt + F10.
- Giữ cách xếp tướng ghế chờ theo bậc và thứ hạng của v2.0.1. Sửa trường hợp hai cửa sổ cùng gửi yêu cầu đặt phép bổ trợ.

## 2.0.1

- Gợi ý tướng ở ghế chờ (bench) giờ **chỉ xếp theo bậc (`S/A/B/C/D`) và thứ hạng/tỉ lệ thắng**, bỏ cảnh báo thiếu vai trò và điểm cộng theo vai trò vì trong ARAM Hỗn Loạn mỗi tướng có thể lên nhiều lối chơi khác nhau.

## 2.0.0

**Kết nối LCU + Live Client Data API (127.0.0.1:2999), phân tích đội hình/khắc chế & nâng cấp overlay kiểu OP.GG**

- Tích hợp **LCU API (`lockfile`)** tự nhận diện sảnh chọn tướng (tướng đang cầm, đồng đội, ghế chờ `benchChampions`), không phụ thuộc skin hay độ phân giải. Phân tích đội hình ta (thiếu Đỡ đòn, Phép, Vật lý, Hỗ trợ...) và gợi ý đổi tướng từ ghế chờ (có nút **Đổi** trực tiếp khi đang trong sảnh chọn tướng).
- Tích hợp **Live Client Data API (`127.0.0.1:2999`)** đọc 10 tướng và trang bị trong trận để **gợi ý đồ khắc chế đội địch** (Chống hồi máu, Kháng Phép, Giáp, Xuyên Giáp/KP) và **đếm ngược hồi sinh nhà lính** (`InhibKilled`).
- Thêm tùy chọn **Vị trí Tốc Biến (`F`/`D`)**, nút **Đặt phép** (hoặc tự đặt phép khi bật trong Cài đặt) và **Xuất Item Set** trực tiếp vào cửa hàng LoL (`Config\Champions\<Code>\Recommended\ARAM-Mayhem-VN.json`).
- Thêm **System Tray (khay hệ thống)**, tùy chọn thu gọn xuống khay khi bấm `×`, tự ẩn lớp phủ khi `Alt + Tab`, 3 cỡ lớp phủ (`Gọn`/`Vừa`/`Lớn`), 4 vị trí neo góc, nút đổi nhanh độ đậm nền trên thanh tiêu đề overlay, và nút **Khởi động lại ngay** khi đã tải bản cập nhật mới.
- Thêm **nhãn bậc lõi (`S/A/B/C/D`)**, **theo dõi lõi đang cầm (X/4)** để báo ngay combo `arammayhem.com` đang đủ hoặc thiếu 1 lõi, sắp xếp và lọc nâng cao ở **Thư viện lõi** (`Tỉ lệ thắng`, `Số trận / lượt`, `Tỉ lệ chọn chung`, `Biến động bản`, `≥ 3.000 trận`, `Chỉ +pp > 0`).
- Chặn tự cập nhật/tải lại giao diện khi đang ở sảnh chọn tướng hoặc trong trận. Báo chi tiết phím tắt bị trùng và hỗ trợ cờ gỡ lỗi `debug.txt`.
- Sửa lỗi bản Windows `.exe` bỏ qua `references.js` trên `https://aramvn.invalid/`, tối ưu tái sử dụng canvas và hỗ trợ nhận diện khung 4 thẻ; sửa lệch hiển thị `Δ hiệu chỉnh` trên overlay và lỗi bỏ sót `rawChampionName` khi `code` rỗng.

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
