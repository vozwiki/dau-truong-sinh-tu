

- Giải nén toàn bộ ZIP vào thư mục mới. Đóng cửa sổ START_GAME.bat cũ nếu đang chạy, sau đó bấm đúp ARENA\START_GAME.bat trên Windows x64.
- Lần đầu cần Internet để tải các thư viện và mô hình. Các tệp cài đặt, âm thanh thử và arena.log nằm trong %LOCALAPPDATA%\ARENA-LIVE-VietHoa-VieNeu.

- Game phát thử hai giọng MC đã chọn (mặc định Adam rồi Ngọc Huyền), bật MC và mở http://127.0.0.1:3000.
- Nút MC trên trang điều khiển bật hoặc tắt bình luận cho mọi cửa sổ. Khi tắt, câu đang phát được đọc hết.
- NVIDIA dùng CUDA nếu trình điều khiển và GPU tương thích. Các máy khác dùng CPU ONNX. Nếu Windows thiếu Microsoft Visual C++ Runtime, trình cài có thể yêu cầu xác nhận.

- Trong OBS, thêm http://127.0.0.1:3000/overlay làm Browser Source (1080 × 1920). Nếu OBS còn hiện giao diện cũ, dùng Refresh Browser Source sau khi mở bản mới. Dùng Desktop Audio để thu bình luận phát từ máy chạy game.

# ÂM LƯỢNG VÀ BÌNH LUẬN

- Trong bảng điều khiển, mục Âm lượng và phông nền có hai thanh chỉnh 0–100%.
- Âm lượng MC áp dụng từ câu kế tiếp. Âm lượng hiệu ứng áp dụng ngay ở cửa sổ đang chỉnh và đồng bộ với các cửa sổ khác khi thả thanh trượt.
- MC gộp các lượt hạ gục gần nhau. Khi hiện kết quả, hệ thống dừng câu hạ gục đang đọc và bỏ các câu hạ gục còn chờ. Lời bình đã quá thời điểm sẽ được bỏ qua.

## VÕ SĨ VÀ PHÔNG NỀN

- Nút Xóa bot nằm trong mục Mô phỏng trận đấu. Nút xóa bot trên sàn và trong danh sách chờ.
- Mỗi sàn có tối đa 100 võ sĩ. Người vào sau được xếp vào các bảng tiếp theo. Người thắng bảng vào chung kết. Quà dành cho người đang chờ được áp dụng khi họ vào sàn.
- Có năm phông nền gồm Thành phố Cyberpunk, Đỉnh núi tuyết, Cổ tự hoàng hôn, Hẻm núi sa mạc và Trạm vũ trụ.
- Bốn phông mới chỉ được vẽ lại khi đổi nền hoặc đổi khung hình. Nền Cyberpunk giảm chuyển động khi sàn đông. Thêm ?quality=low vào URL để giữ nền tĩnh trong OBS.

### BẢNG ĐIỀU KHIỂN VÀ BẢN ĐỒ

- Trực tiếp chứa kết nối TikTok, OBS và nhật ký sự kiện.
- Đấu trường chứa âm lượng, bản đồ, hướng dẫn vùng an toàn và danh sách võ sĩ đầy đủ.
- Mô phỏng chứa thêm hoặc xóa bot, quà thử và thao tác đặt lại trận.
- Đổi bản đồ sẽ đổi cảnh, mặt sàn và màu giao diện. Bảng Võ sĩ trên sàn nhỏ bằng bảng Vô địch và nằm ở góc trái vùng an toàn. Khi có từ ba võ sĩ, bảng hiển thị đủ ba hàng đầu. Cuộn bảng để xem ảnh võ sĩ, tên, thanh máu, trạng thái bị hạ và số đối thủ bị hạ.
- Icon và emoji của game được nạp từ tệp đi kèm.

#### ĐỌC TÊN KHI OFFLINE

- Lần đầu, mở START_GAME.bat khi có Internet và đợi hai giọng MC báo sẵn sàng. Giữ nguyên thư mục cài đặt trong %LOCALAPPDATA% để dùng lại thư viện và mô hình.
- Sau khi tải xong, có thể mất mạng hoặc mở lại game offline. Trong tab Mô phỏng, nhập một tên mới và bấm Thử đọc tên. Chọn Thêm võ sĩ nếu muốn đưa tên vào trận. MC tổng hợp âm thanh ngay trên máy từ tên vừa nhập.
- Khi nhiều người vào cùng lúc, MC đọc theo lượt hoặc gộp tối đa ba tên một câu. Nếu sàn đầy, tên được đọc khi người chơi vào sàn ở bảng của họ.
- TikTok Live cần Internet để nhận người chơi và quà mới. Nhập tên thủ công vẫn dùng được khi offline.
- Trước khi cập nhật, đóng cửa sổ START_GAME.bat cũ. Bản mới dùng lại mô hình đã tải và các thư viện có cùng phiên bản.


##### CHỌN GIỌNG VIENEU TURBO

Mở Đấu trường → Giọng MC VieNeu Turbo. Chọn riêng MC nam và MC nữ từ 25 giọng theo miền Bắc, Trung, Nam.
Nút Nghe thử đọc bằng đúng giọng bên cạnh. Lựa chọn được lưu và áp dụng khi đến lượt phát tiếp theo.
Cần tải mô hình Turbo một lần khi có Internet. Sau khi tải xong, có thể đổi giọng và đọc tên mới khi offline.
