# ARAM Mayhem VN

Trợ lý tiếng Việt cho chế độ ARAM Hỗn Loạn trong Liên Minh Huyền Thoại. Chọn tướng, so sánh ba lõi, tra trang bị và xem thứ tự nâng kỹ năng ngay trên lớp phủ Windows.

[**Tải ứng dụng Windows x64**](https://github.com/quang196728/aram-mayhem-vn/releases/latest/download/ARAM-Mayhem-VN.exe) · [Bản ZIP](https://github.com/quang196728/aram-mayhem-vn/releases/latest/download/ARAM-Mayhem-VN-win-x64.zip) · [Các bản phát hành](https://github.com/quang196728/aram-mayhem-vn/releases)

![Giao diện trợ lý với Yasuo](docs/giao-dien.png)

## Bắt đầu

1. Trên Windows 10 hoặc 11 x64, chạy `ARAM-Mayhem-VN.exe`. Nếu dùng ZIP, giải nén **toàn bộ** rồi mở file cùng tên ở thư mục ngoài cùng. Ứng dụng dùng [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) và .NET Framework 4.8. Bộ phát hành đã kèm Python cho trình cập nhật.
2. Nhấn `/`, gõ tên tướng không dấu hoặc danh hiệu rồi nhấn Enter. Chọn ngôi sao để lưu tướng hay chơi. Bấm vào biểu tượng đồ hoặc kỹ năng để xem mô tả.
3. Đặt trò chơi ở chế độ **Không viền** hoặc **Cửa sổ**. Để ứng dụng chạy, có thể thu nhỏ cửa sổ chính.
4. Nhấn **Alt + F8** để bật lớp phủ. Kéo thanh trên cùng để đặt lại vị trí. Trong **Cài đặt**, bạn có thể đổi độ đậm và bật **Tự nhận diện trong LoL**.

| Phím | Thao tác |
| --- | --- |
| Alt + F8 | Bật hoặc ẩn lớp phủ |
| Alt + F9 | Quét ảnh cửa sổ LoL đang ở phía trước để tìm các thẻ lõi hoặc tướng |
| Alt + F10 | Bật hoặc tắt nhấp xuyên lớp phủ để thao tác chuột trong game |
| / | Chọn tướng trong ứng dụng |
| C | So sánh tối đa ba lõi |
| Ctrl + V | Đọc ảnh chụp đã sao chép khi cửa sổ công cụ đang được chọn |
| Esc | Đóng hộp thoại hoặc ẩn lớp phủ |

## Sử dụng trong trận

- **Chọn tướng** cho phép xem bậc (S/A/B/C/D), tỉ lệ thắng, tỉ lệ chọn, thứ hạng và số trận. Bảng xếp hạng có bộ lọc vai trò, tướng yêu thích và nhóm người chơi.
- **Kết nối LCU & Live Client Data (`127.0.0.1:2999`)**: Tự bắt sảnh chọn tướng (đồng đội, ghế chờ `benchChampions`), xếp **gợi ý tướng ghế chờ theo bậc (`S/A/B/C/D`) và tỉ lệ thắng** (có nút **Đổi** trực tiếp), đọc trang bị đội địch để gợi ý đồ khắc chế, và **đếm ngược hồi sinh nhà lính** (`InhibKilled`). Hỗ trợ chọn vị trí **Tốc Biến (`F`/`D`)**, đặt phép bổ trợ và **xuất Item Set** vào cửa hàng LoL. Không inject DLL hay đọc bộ nhớ game.
- **Lõi đang cầm & Combo**: Đánh dấu tối đa 4 lõi đang cầm trong trận để báo ngay combo `arammayhem.com` đã đủ hoặc chỉ còn thiếu 1 lõi.
- **Thư viện lõi nâng cao**: Sắp xếp theo tỉ lệ thắng, số trận/lượt, tỉ lệ chọn chung hoặc biến động bản trước; lọc nhanh `≥ 3.000 trận` và `Chỉ +pp > 0`.
- **Khay hệ thống & tùy chỉnh lớp phủ**: Có biểu tượng khay hệ thống (System Tray), 3 cỡ lớp phủ (`Gọn`/`Vừa`/`Lớn`), 4 vị trí neo góc, nút đổi nhanh độ đậm nền, tự ẩn khi `Alt + Tab`, chặn tự cập nhật khi đang chọn tướng hoặc trong trận, và nút **Khởi động lại ngay** khi đã tải bản mới.
- **Lõi nâng cấp** chia theo Kim Cương, Vàng và Bạc. Mỗi dòng hiển thị tỉ lệ thắng khi tướng giữ lõi lúc kết thúc, chênh lệch theo điểm phần trăm (pp) so với tỉ lệ thắng của tướng, số trận và thứ hạng cùng bậc. Có thể đổi nhóm người chơi ngay trên ảnh tướng hoặc lớp phủ và sắp xếp theo tỉ lệ thắng, Δ hiệu chỉnh hoặc số trận. Mẫu dưới 3.000 trận được xếp sau. Chi tiết lõi có bảng đối chiếu 4 nhóm người chơi và tỉ lệ sở hữu; nếu một nhóm thiếu mẫu sẽ ghi rõ `Tất cả`.
- **So sánh 3 lõi** giữ nguyên thứ tự các thẻ, hiển thị tỉ lệ thắng, chênh lệch, số trận, thứ hạng cùng bậc, cảnh báo mẫu ít và gợi ý (`Ưu tiên`, `Có thể chọn`, `Nên đổi`, `Tham khảo`, `Tốt nhất nhóm`) dựa trên Δ hiệu chỉnh. Gõ tên Việt hoặc Anh, dán ảnh hay chọn **Nhập ảnh**. Nếu nhận diện sai, bỏ thẻ bằng dấu × hoặc đổi tên trong danh sách các lõi có cùng biểu tượng.
- **Lối lên đồ** có các bộ ba, giày, phép bổ trợ, trang bị tình huống và ưu tiên kỹ năng kèm tỉ lệ thắng và số trận. Chi tiết bao gồm các món đầu cho lõi Vũ Khí Định Mệnh nếu đủ dữ liệu.
- **Combo** lọc theo tướng, tên lõi và kiểu kết hợp. Một số bộ liệt kê nhiều lựa chọn thay thế. Mở đường dẫn gốc để xem cách phối hợp.

### Nhận diện màn hình

Tự nhận diện mặc định tắt. Khi bật, ứng dụng chỉ phân tích định kỳ vùng cửa sổ LoL đang ở phía trước. Lúc chọn tướng, công cụ so khớp ảnh chân dung và màu dòng của bạn. Trong trận, công cụ so khớp các biểu tượng trên ba thẻ. Xử lý cục bộ trong RAM. Ứng dụng không ghi ảnh ra đĩa, gửi ảnh, đọc bộ nhớ, can thiệp tiến trình game hay mô phỏng phím.

Đã thử nhận diện với ảnh mẫu. Trang phục khác ảnh mặc định, HUD tùy chỉnh, hiệu ứng chuyển cảnh, cửa sổ bị che, thẻ có biểu tượng trùng và độ phân giải lạ có thể gây nhầm. Nếu quét không ra, hãy chụp cả ba thẻ rồi nhập ảnh, hoặc gõ tay. Lớp phủ có thể không hiển thị trong chế độ toàn màn hình độc quyền. Phím tắt toàn hệ thống chỉ hoạt động khi ứng dụng đang chạy và không trùng chương trình khác.

## Cập nhật tự động

Mặc định kiểm tra lúc mở và mỗi **3 giờ** khi ứng dụng đang chạy. Có thể đổi chu kỳ thành 1, 3, 6, 12 hoặc 24 giờ, chỉ kiểm tra thủ công hoặc chọn **Kiểm tra ngay**. Ứng dụng hoạt động ngoại tuyến với bộ dữ liệu đi kèm.

- Thống kê được kiểm tra theo phiên bản, mã phát hành và thay đổi của từng nguồn. Khi dữ liệu mới đồng bộ, trình cập nhật kiểm tra SHA-256 do AramHex cung cấp, tải ảnh còn thiếu rồi thay tệp dữ liệu sau khi kiểm tra. Nếu các nguồn chưa khớp hoặc mất mạng, ứng dụng giữ dữ liệu cũ.
- Phần mềm lấy bản ổn định từ mục Releases của chính kho này. Trình cập nhật đối chiếu dung lượng, SHA-256 của GitHub và phiên bản trong ZIP rồi giải nén sang thư mục mới. Mở lại ứng dụng để dùng bản mới. Bạn có thể xóa `active.txt` ở thư mục chạy để quay về bản gốc nếu có lỗi.
- Bản EXE tự giải nén vào `%LOCALAPPDATA%\ARAMMayhemVN\App`. Bản ZIP lưu dữ liệu trong thư mục đã giải nén. Cả hai dùng `%LOCALAPPDATA%\ARAMMayhemVN` cho thiết lập, bộ nhớ đệm, WebView2 và nhật ký lỗi. Để gỡ, đóng ứng dụng rồi xóa các thư mục này nếu không còn cần tùy chọn đã lưu.

## Dữ liệu

Bản 2.0.1 đi kèm dữ liệu **26.24**, gồm 173 tướng, 239 lõi, 425 combo đã lọc và 64.451.257 trận trong mẫu TQ. Mã dữ liệu của client là 16.24.1. Số lượng có thể đổi theo đợt cập nhật.

- Dữ liệu từ [arammayhem.com](https://arammayhem.com/data/) theo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Dùng tỉ lệ chọn chung của lõi và danh mục combo. Đã ghép tên tiếng Việt và lọc các combo thiếu lõi.
- [czgreat/aramhex-data](https://github.com/czgreat/aramhex-data) theo [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Dùng cho mục đích **phi thương mại**. Tỉ lệ thắng, tỉ lệ chọn và xếp hạng tướng, số trận và số trận thắng của lõi, phép bổ trợ và trang bị lấy từ một mẫu máy chủ Trung Quốc. Kết quả có thể khác máy chủ Việt Nam. Nhóm người chơi do nguồn ước tính, không phải bậc xếp hạng Riot.
- Cách tính Δ hiệu chỉnh, thứ hạng và gợi ý so sánh 3 lõi tham khảo [AramHex](https://aramhex.com/) (`recommend.py`, giấy phép MIT). Tỉ lệ thắng hiển thị giữ nguyên số liệu quan sát. Tỉ lệ sở hữu nằm trong phần chi tiết lõi. Tỉ lệ chọn chung ở Thư viện lõi có mẫu và cách tính riêng.
- Tham khảo [AramHex](https://aramhex.com/), [mã nguồn](https://github.com/czgreat/aramhex) và [bản phát hành](https://github.com/czgreat/aramhex/releases). Hình ảnh và dữ liệu tĩnh © Riot Games qua Data Dragon và [CommunityDragon](https://www.communitydragon.org/). Chi tiết trong [NOTICE.md](NOTICE.md).

## Chạy từ mã nguồn

Cần Python 3.10 trở lên, Node.js 22, npm và Chrome. Trong PowerShell tại thư mục dự án, chạy lần lượt

```powershell
npm.cmd ci
npm.cmd run assets
python tools/build_data.py
node tools/reference.cjs
npm.cmd test
python tests/test_update.py
npm.cmd run test:ui
python tools/package_windows.py
```

Quy trình đóng gói Windows dùng trình biên dịch .NET Framework x64 trên máy và tải WebView2 SDK cùng Python Embeddable có kiểm tra SHA-256. Các tệp phát hành ở `dist`. Mở `app/index.html` sau khi tạo dữ liệu để dùng riêng phần tra cứu trên trình duyệt. Lớp phủ, phím tắt toàn hệ thống và cập nhật nền thuộc bản Windows.

Khi nâng phiên bản, cập nhật `package.json` và `package-lock.json` cùng nhau. Tạo GitHub Release dạng `vX.Y.Z` và đính kèm `ARAM-Mayhem-VN-win-x64.zip`, `ARAM-Mayhem-VN.exe`, `SHA256SUMS.txt`. Nếu tạo bản phân nhánh, hãy đổi địa chỉ kho phát hành trong `tools/release_update.py` và tài liệu.

ARAM Mayhem VN is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
