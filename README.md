# ARAM Mayhem VN

Trợ lý tiếng Việt cho chế độ ARAM Hỗn Loạn trong Liên Minh Huyền Thoại. Chọn tướng, so sánh tối đa bốn lõi, tra trang bị và xem thứ tự nâng kỹ năng ngay trên lớp phủ Windows.

[**Tải ứng dụng Windows x64**](https://github.com/quang196728/aram-mayhem-vn/releases/latest/download/ARAM-Mayhem-VN.exe) · [Bản ZIP](https://github.com/quang196728/aram-mayhem-vn/releases/latest/download/ARAM-Mayhem-VN-win-x64.zip) · [Các bản phát hành](https://github.com/quang196728/aram-mayhem-vn/releases)

![Giao diện trợ lý với Yasuo](docs/giao-dien.png)

## Dùng nhanh trên máy quán net

Mở **Cài đặt → Thiết lập nhanh** để bật tự quét, kết nối LoL và khóa bảng thu gọn vào góc trên phải. Cấu hình này tắt tự đặt phép, phím lưu mẫu lỗi, âm báo tướng yêu thích và tự thoát. Đặt LoL ở chế độ Không viền hoặc Cửa sổ. Có thể đổi chu kỳ quét giữa 40, 60 và 120 ms. Giữ Shift để hiện chi tiết trên nhãn. Cài đặt có lựa chọn giữ phím mở bảng thay cho chế độ bật/tắt mặc định.

**Xuất cấu hình** lưu tướng yêu thích, bộ đồ đã chọn, nhóm thống kê và tùy chọn hiển thị vào tệp JSON. Chọn **Nhập cấu hình** trên máy khác. Thao tác này không khôi phục lịch sử, ảnh, thông tin tài khoản hoặc tự kích hoạt chức năng quét ảnh. Tắt chế độ khóa vị trí trước khi kéo bảng. Nên giữ mặc định tắt tự thoát nếu kết nối không ổn định.

![Thiết lập nhanh](docs/quan-net.png)

## Lịch sử theo Riot ID

Mở tab **Lịch sử** khi đăng nhập League Client. Ứng dụng đọc tài khoản hiện tại qua [LCU](https://lcu.kebs.dev/), hiển thị Riot ID nếu có tên và TAG, đối chiếu người chơi theo PUUID hoặc mã người chơi do client trả về và loại bản ghi trùng mã trận. Chỉ lấy các trận Hỗn Loạn trong tối đa 20 trận gần nhất của tài khoản đang đăng nhập. Xem KDA, sát thương lên tướng, lính, bộ đồ, lõi và lọc theo tướng hoặc kết quả. Trận chưa rõ kết quả không được tính vào tỉ lệ thắng. Trận có cờ hủy từ client hiện **Đã hủy** và được bỏ qua khi tính thống kê, kể cả khi dữ liệu người chơi có ghi thắng/thua. Để theo dõi thêm trận, đồng bộ lại sau mỗi buổi chơi.

- Tải khi mở tab hoặc nhấn **Đồng bộ**, tạm hoãn trong sảnh chọn tướng và trong trận. Nếu client chưa có dữ liệu, mở lại tab khi kết thúc trận. Một số bản client có thể không trả lịch sử, thông tin lõi hoặc đầy đủ trang bị.
- Mặc định giữ trong RAM trong phiên hiện tại. Để lưu tối đa 100 trận, chọn **Lưu trên máy này** trên máy cá nhân. Chọn **Xóa bản lưu trên máy** để bỏ bản cục bộ của tài khoản hiện tại. Hành động này không ảnh hưởng đến lịch sử trong League Client.
- Tệp cấu hình không chứa dữ liệu trận. Bản lưu dùng khóa riêng cho mỗi tài khoản, không lưu Riot ID dạng chữ, không gửi lịch sử tới máy chủ ngoài. Bản lưu trên máy không được mã hóa. Hãy đóng ứng dụng sau khi dùng máy chung.

![Lịch sử minh họa bằng dữ liệu giả lập](docs/lich-su.png)

## Bắt đầu

1. Trên Windows 10 hoặc 11 x64, chạy `ARAM-Mayhem-VN.exe`. Nếu dùng ZIP, giải nén **toàn bộ** rồi mở file cùng tên ở thư mục ngoài cùng. Ứng dụng dùng [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) và .NET Framework 4.8. Bộ phát hành đã kèm Python cho trình cập nhật.
2. Nhấn `/`, gõ tên tướng không dấu hoặc danh hiệu rồi nhấn Enter. Chọn ngôi sao để lưu tướng hay chơi. Bấm vào biểu tượng đồ hoặc kỹ năng để xem mô tả.
3. Đặt trò chơi ở chế độ **Không viền** hoặc **Cửa sổ**. Để ứng dụng chạy, có thể thu nhỏ cửa sổ chính.
4. Lớp phủ tự mở ở sảnh chọn tướng khi kết nối được với League Client. Nhấn **Bật tự quét** trên thanh chính một lần để tự hiện số liệu trên từng thẻ lõi trong trận. Tùy chọn được lưu trên máy.
5. Nhấn **Alt + F8** để ẩn hoặc hiện lớp phủ. Kéo thanh trên cùng để đặt vị trí tự do, hoặc chọn góc trong Cài đặt để lớp phủ bám theo cửa sổ LoL.

| Phím | Thao tác |
| --- | --- |
| Alt + F8 | Bật hoặc ẩn lớp phủ |
| Alt + F9 | Quét lõi trong trận hoặc làm mới sảnh từ League Client. Nếu thiếu dữ liệu sảnh, dùng ảnh cửa sổ LoL |
| Alt + F10 | Bật hoặc tắt nhấp xuyên lớp phủ để thao tác chuột trong game |
| / | Chọn tướng trong ứng dụng |
| C | So sánh tối đa bốn lõi |
| Ctrl + V | Đọc ảnh chụp đã sao chép khi cửa sổ công cụ đang được chọn |
| Esc | Đóng hộp thoại hoặc ẩn lớp phủ |

## Sử dụng trong trận

- **Chọn tướng** cho phép xem bậc (S/A/B/C/D), tỉ lệ thắng, tỉ lệ chọn, thứ hạng và số trận. Bảng xếp hạng có bộ lọc vai trò, tướng yêu thích và nhóm người chơi.
- **Ở sảnh chọn tướng**, kết nối LCU hiển thị tướng đang cầm, đồng đội và ghế chờ. Gợi ý đổi tướng chỉ dựa vào bậc, thứ hạng và tỉ lệ thắng trong nhóm người chơi đã chọn. Nút **Đổi** thực hiện yêu cầu đổi tướng trên ghế chờ.
- **Trong trận**, Live Client Data (`127.0.0.1:2999`) cung cấp thông tin tướng, trang bị và sự kiện nhà lính để hiển thị gợi ý đồ tình huống và đếm ngược. Có thể đặt Tốc Biến ở D hoặc F, áp dụng phép bổ trợ và xuất bộ trang bị. Tự nhập phép mặc định tắt.
- **Lõi đang cầm** cho phép đánh dấu tối đa bốn lõi và xem combo đã đủ hoặc còn thiếu một lõi.
- **Thư viện lõi** hỗ trợ sắp xếp theo tỉ lệ thắng, số lượt, tỉ lệ chọn chung hoặc biến động so với bản trước. Dùng bộ lọc từ 3.000 trận và chênh lệch dương để thu gọn danh sách.
- **Khay hệ thống** có lối tắt để mở bảng, bật hoặc ẩn lớp phủ, quét và kiểm tra cập nhật. Có thể đổi kích thước, vị trí, độ đậm và tự ẩn khi chuyển cửa sổ.
- **Lõi nâng cấp** chia theo Kim Cương, Vàng và Bạc. Mỗi dòng hiển thị tỉ lệ thắng khi tướng giữ lõi lúc kết thúc, chênh lệch theo điểm phần trăm (pp) so với tỉ lệ thắng của tướng, số trận và thứ hạng cùng bậc. Có thể đổi nhóm người chơi ngay trên ảnh tướng hoặc lớp phủ và sắp xếp theo tỉ lệ thắng, Δ hiệu chỉnh hoặc số trận. Mẫu dưới 3.000 trận được xếp sau. Chi tiết lõi có bảng đối chiếu 4 nhóm người chơi và tỉ lệ sở hữu; nếu một nhóm thiếu mẫu sẽ ghi rõ `Tất cả`.
- **So sánh lõi** giữ nguyên thứ tự các thẻ, hiển thị tỉ lệ thắng, chênh lệch, số trận, thứ hạng cùng bậc, cảnh báo mẫu ít và gợi ý (`Ưu tiên`, `Có thể chọn`, `Nên đổi`, `Tham khảo`, `Tốt nhất nhóm`) dựa trên Δ hiệu chỉnh. Gõ tên Việt hoặc Anh, dán ảnh hay chọn **Nhập ảnh**. Nếu nhận diện sai, bỏ thẻ bằng dấu × hoặc đổi tên trong danh sách các lõi có cùng biểu tượng.
- **Lối lên đồ** có các bộ ba, giày, phép bổ trợ, trang bị tình huống và ưu tiên kỹ năng kèm tỉ lệ thắng và số trận. Chi tiết bao gồm các món đầu cho lõi Vũ Khí Định Mệnh nếu đủ dữ liệu.
- **Combo** lọc theo tướng, tên lõi và kiểu kết hợp. Một số bộ liệt kê nhiều lựa chọn thay thế. Mở đường dẫn gốc để xem cách phối hợp.

### Đổi tướng ngay trên lớp phủ

Rê chuột lên một ô tướng để xem so sánh với tướng đang cầm, hai lõi và ba món đầu. Tướng được yêu thích có dấu sao. Có thể bật âm báo và thu gọn ô trong Cài đặt. Ở sảnh, tab **Sảnh** hiển thị **Đội đã chọn** (viền vàng là bạn) và **Ghế chờ**. Viền xanh đánh dấu tối đa ba tướng có thứ hạng cao nhất đang chờ. Khi client đổi thứ tự gửi dữ liệu, mỗi tướng vẫn ở nguyên ô. Bấm tướng có chữ **Đổi** để gửi yêu cầu. Đồng đội có thể đã lấy tướng trước khi yêu cầu đến client. Nhấn **Alt + F10** nếu cần tắt chế độ nhấp xuyên.

![Đội đã chọn và ghế chờ trong sảnh giả lập](docs/sanh-chon-tuong.png)

Ứng dụng nhận thay đổi tướng và ghế chờ qua WebSocket cục bộ. Khi không có sự kiện gần đây, ứng dụng kiểm tra lại sảnh khoảng 120 ms một lần trong giai đoạn chọn tướng. Khi đang nhận sự kiện, vẫn có lần kiểm tra dự phòng khoảng nửa giây một lần. Ứng dụng chỉ quét ảnh sảnh khi bạn bấm **Alt + F9** và thiếu dữ liệu LCU. Trong trường hợp này, nút **Xem** dùng để tra cứu. Để tắt tự mở sảnh, vào **Cài đặt → Tự hiện bảng chọn tướng**.

### Xem trang bị và lõi cường hóa kỹ năng

Trong trận, **Alt + F8** mở hoặc ẩn bảng. Sau khi quét, nhấn tên trong **Đã chọn lõi nào?** để xác nhận lựa chọn. Công cụ không tự chọn lõi trong game. Chỉ báo combo dựa trên danh mục và lõi do bạn xác nhận. Chỉ báo này không sửa tỉ lệ thắng hoặc tier.

Khi [Live Client Data](https://developer.riotgames.com/docs/lol#game-client-api_live-client-data-api) cung cấp túi đồ và vàng, bảng đánh dấu món đã mua và gợi ý món hoặc thành phần tiếp theo. Giá là ước tính theo dữ liệu tĩnh, có thể khác giá trong trận. Tool ghi nhớ bộ theo từng tướng. Nhấn **Gọn** để rút ngắn bảng. Tab **Lên đồ** có nút chuyển bộ trang bị, thứ tự mua, tỉ lệ thắng, giày, phép, nâng chiêu và đồ khắc chế. Chọn **Xuất bộ** để xuất đúng bộ đang xem. Nhấn vào từng món để đọc chi tiết.

![Bộ trang bị trong trận giả lập](docs/len-do.png)

Ở **Lõi → Q W E R**, các lõi có chiêu cố định nằm cạnh tên chiêu tương ứng. Ví dụ HEAVY cường hóa Q, POWER cường hóa W, THRASH cường hóa E, DOOM cường hóa R. Các lõi có thể cường hóa những chiêu khác nhau nằm ở phần bên dưới khi tướng có dữ liệu. Khi một thẻ trong trận hiển thị hình kỹ năng của chính tướng, ứng dụng có thể đối chiếu hình để hiển thị phím tương ứng sau khi xác định được tên lõi. Hình chiêu đơn lẻ không xác định được tên lõi. Xếp bậc theo thứ hạng so với các lõi cùng độ hiếm trên chính tướng đó. Bậc S, A, B, C lần lượt đến các mốc 10%, 30%, 60%, 85% và phần còn lại là D. Nếu thiếu số liệu của cả tướng, bảng ghi **Thiếu mẫu**. Nhấn vào một dòng để xem các nhóm người chơi và số trận.

![Các lõi kỹ năng của Yasuo](docs/loi-ky-nang.png)

### Xem số liệu trên thẻ lõi

Khi hiện 3 hoặc 4 lựa chọn, nếu chưa bật tự quét, bấm **Alt + F9**. Nhãn trên thẻ hiển thị bậc, gợi ý, tỉ lệ thắng, chênh lệch theo điểm phần trăm, hạng và số trận. Với Vũ Khí Định Mệnh, nhãn có thể kèm biểu tượng món đầu. Nhãn cho phép nhấp xuyên, tự ẩn khi rời game hoặc đổi kích thước cửa sổ. Khi quét thủ công, nhãn tự tắt sau khoảng 9 giây. **Alt + F8** ẩn ngay lớp phủ.

| Cài đặt → Số liệu trên thẻ | Cách hiển thị |
| --- | --- |
| Gọn trong trận | Khi tự quét chỉ hiện nhãn. Nếu cần xác nhận tên, dùng Alt + F9 để mở bảng so sánh. |
| Nhãn và bảng | Hiện nhãn kèm bảng so sánh. Kéo bảng sang góc khác nếu che thẻ. |
| Chỉ bảng | Xem thông tin trong cửa sổ nhỏ. |

Tự quét ảnh mặc định tắt. Bật từ thanh chính hoặc **Cài đặt → Tự nhận diện thẻ lõi**. Khi cửa sổ trận đấu ở phía trước, ứng dụng đặt chu kỳ kiểm tra mặc định 60 ms, chỉ xử lý vùng trên chứa thẻ và bỏ qua các khung giống nhau. Đây là chu kỳ mục tiêu. Tổng thời gian còn phụ thuộc vào tải máy, thao tác chụp, nhận diện và hiển thị. Khi phải đọc tên, các nhãn đã rõ vẫn xuất hiện trước. Kết quả đọc chậm của lượt cũ được bỏ qua khi có lượt mới. Đổi ba phím tắt ở **Cài đặt → Phím tắt** với Alt và một phím từ F5 đến F11. Khi so sánh thủ công, thêm ba lõi rồi bấm **Thêm lõi thứ tư** nếu cần.

![Ví dụ so sánh bốn lựa chọn trong khung thử nghiệm](docs/so-sanh-4-loi.png)

**Đọc tên trên máy** dùng bộ phân loại tiếng Việt và Anh tích hợp, kể cả khi không có Windows OCR. Bộ đọc đối chiếu vùng tên với danh mục lõi. Khi tên thay đổi, thẻ cũ mất hiệu lực dù biểu tượng giống hệt. Windows OCR vẫn hỗ trợ khi bộ đọc tích hợp chưa chắc. Nếu không rõ, nhấn **Alt + F9** và chọn đúng tên. Dữ liệu thống kê theo tướng giúp xếp ứng viên, không đủ để kết luận tên.

**Lưu mẫu lỗi** mặc định tắt. Bật trong Cài đặt rồi nhấn **Alt + Shift + F9** khi các thẻ còn ở trên màn hình. Ứng dụng lưu vùng phía trên của hàng thẻ, có thể gồm cả lớp phủ, tại `%LOCALAPPDATA%\ARAMMayhemVN\MauLoi`. Có nút mở thư mục trong Cài đặt. Không tự gửi ảnh. Kiểm tra ảnh trước khi chia sẻ và xóa sau khi thử ở quán net. Quét thông thường chỉ xử lý trong RAM. Ứng dụng không đọc bộ nhớ hay can thiệp tiến trình game.

**Phạm vi kiểm tra** gồm WebView2, sảnh và trận giả lập, ảnh mẫu ba thẻ, khung thử nghiệm ba và bốn thẻ ở nhiều độ phân giải. Chưa xác minh trong trận LoL trực tiếp. Bản Windows chưa ký số. Lớp phủ có thể bị ẩn ở chế độ toàn màn hình độc quyền.

## Cập nhật tự động

Mặc định kiểm tra lúc mở và mỗi **3 giờ** khi ứng dụng đang chạy. Có thể đổi chu kỳ thành 1, 3, 6, 12 hoặc 24 giờ, chỉ kiểm tra thủ công hoặc chọn **Kiểm tra ngay**. Ứng dụng hoạt động ngoại tuyến với bộ dữ liệu đi kèm.

- Thống kê được kiểm tra theo phiên bản, mã phát hành và thay đổi của từng nguồn. Khi dữ liệu mới đồng bộ, trình cập nhật kiểm tra SHA-256 do AramHex cung cấp, tải ảnh còn thiếu rồi thay tệp dữ liệu sau khi kiểm tra. Nếu các nguồn chưa khớp hoặc mất mạng, ứng dụng giữ dữ liệu cũ.
- Phần mềm lấy bản ổn định từ mục Releases của chính kho này. Trình cập nhật đối chiếu dung lượng, SHA-256 của GitHub và phiên bản trong ZIP rồi giải nén sang thư mục mới. Mở lại ứng dụng để dùng bản mới. Bạn có thể xóa `active.txt` ở thư mục chạy để quay về bản gốc nếu có lỗi.
- Bản EXE tự giải nén vào `%LOCALAPPDATA%\ARAMMayhemVN\App`. Bản ZIP lưu dữ liệu trong thư mục đã giải nén. Cả hai dùng `%LOCALAPPDATA%\ARAMMayhemVN` cho thiết lập, bộ nhớ đệm, WebView2 và nhật ký lỗi. Để gỡ, đóng ứng dụng rồi xóa các thư mục này nếu không còn cần tùy chọn đã lưu.

## Dữ liệu

Bản 3.0.1 đi kèm dữ liệu **26.24**, gồm 173 tướng, 239 lõi, 425 combo đã lọc và 64.451.257 trận trong mẫu TQ. Mã dữ liệu của client là 16.24.1. Số lượng có thể đổi theo đợt cập nhật.

- Dữ liệu từ [arammayhem.com](https://arammayhem.com/data/) theo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Dùng tỉ lệ chọn chung của lõi và danh mục combo. Đã ghép tên tiếng Việt và lọc các combo thiếu lõi.
- [czgreat/aramhex-data](https://github.com/czgreat/aramhex-data) theo [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Dùng cho mục đích **phi thương mại**. Tỉ lệ thắng, tỉ lệ chọn và xếp hạng tướng, số trận và số trận thắng của lõi, phép bổ trợ và trang bị lấy từ một mẫu máy chủ Trung Quốc. Kết quả có thể khác máy chủ Việt Nam. Nhóm người chơi do nguồn ước tính, không phải bậc xếp hạng Riot.
- Cách tính Δ hiệu chỉnh, thứ hạng và gợi ý so sánh 3–4 lõi tham khảo [AramHex](https://aramhex.com/) (`recommend.py`, giấy phép MIT). Tỉ lệ thắng hiển thị giữ nguyên số liệu quan sát. Tỉ lệ sở hữu nằm trong phần chi tiết lõi. Tỉ lệ chọn chung ở Thư viện lõi có mẫu và cách tính riêng.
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
npm.cmd run bench
python tools/package_windows.py
```

Để tạo lại mẫu loại trừ mảnh chỉ số từ [CommunityDragon](https://raw.communitydragon.org/latest/game/maps/modespecificdata/statanvils.bin.json), chạy `python tools/stat_icons.py` rồi `node tools/reference.cjs --anvils`. Tệp `app/stat-icons.js` đã chứa các mẫu rút gọn. Các ảnh gốc trong bộ nhớ đệm được dùng thêm trong `tests/field.cjs` khi có sẵn.

Bộ kiểm tra giao diện có cả khung thẻ tổng hợp dùng biểu tượng hiện có. Lệnh `npm.cmd run bench` đo thời gian xử lý lần đầu, trung vị và phân vị 95 trong Chrome. Có thể truyền đường dẫn đến `bin/app` của bản cũ để so sánh. Bài thử ba thẻ và nhận diện sảnh qua ảnh dùng thêm các ảnh mẫu cục bộ `.cache/shot-yasuo.webp` và `.cache/shot-champ.webp` nếu có.

Khi League Client đã đăng nhập, chạy `ARAM-Mayhem-VN.exe --self-test --client` để kiểm tra thêm kết nối và đối chiếu số dòng lịch sử trên WebView2. Bài thử dùng hồ sơ riêng, chỉ đọc dữ liệu và ghi số lượng trận vào nhật ký, bỏ qua lịch sử khi đang chọn tướng hoặc chơi.

Bản Windows hỗ trợ `ARAM-Mayhem-VN.exe --self-test`. Đọc `%LOCALAPPDATA%\ARAMMayhemVN\test.log` để xem thời gian từ gói chọn tướng giả lập đến bố cục WebView2 và từ ảnh trong RAM đến khi đặt nhãn. Bài đo này loại trừ thời gian chờ LoL, chụp màn hình, Windows OCR và làm tươi màn hình. Có bài thử riêng cho bộ đọc ngoại tuyến. Mở Cài đặt để xem trung vị và phân vị 95 tính từ lúc bắt đầu chụp tới khi đặt nhãn trong tối đa 60 lần tự quét có kết quả gần nhất. Để ghi chi tiết, tạo tệp trống `%LOCALAPPDATA%\ARAMMayhemVN\debug.txt` trước khi mở công cụ, rồi tìm dòng `Capture to` trong `app.log`. Dòng này tính từ lúc bắt đầu quét tới khi đặt nhãn. Xóa tệp `debug.txt` và mở lại để tắt ghi chẩn đoán.

Có thể tắt Windows OCR riêng trong Cài đặt. Bộ đọc tích hợp nằm trong `app/title-model.js` và `app/title-reader.js`. Để huấn luyện lại sau khi cập nhật danh mục, dùng `python tools/train_titles.py` với PyTorch CPU, NumPy và Chrome sau khi tạo dữ liệu. `tools/title-samples.cjs` chỉ tạo mẫu chữ tổng hợp từ danh mục. Người dùng bản EXE không cần cài các công cụ huấn luyện.

Quy trình đóng gói Windows dùng trình biên dịch .NET Framework x64 trên máy và tải WebView2 SDK cùng Python Embeddable có kiểm tra SHA-256. Các tệp phát hành ở `dist`. Mở `app/index.html` sau khi tạo dữ liệu để dùng riêng phần tra cứu trên trình duyệt. Lớp phủ, phím tắt toàn hệ thống và cập nhật nền thuộc bản Windows.

Khi nâng phiên bản, cập nhật `package.json` và `package-lock.json` cùng nhau. Tạo GitHub Release dạng `vX.Y.Z` và đính kèm `ARAM-Mayhem-VN-win-x64.zip`, `ARAM-Mayhem-VN.exe`, `SHA256SUMS.txt`. Nếu tạo bản phân nhánh, hãy đổi địa chỉ kho phát hành trong `tools/release_update.py` và tài liệu.

ARAM Mayhem VN is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
