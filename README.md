# ⚔️ Đấu Trường Sinh Tử (TikTok Live Interactive Game)

**Đấu Trường Sinh Tử** là tựa game đối kháng tương tác trực tiếp dành cho nền tảng **TikTok Live** (khung hình dọc **1080 × 1920**), tích hợp hệ thống bình luận viên AI tiếng Việt tự động đọc tên người chơi và tường thuật diễn biến trận đấu theo thời gian thực bằng công nghệ **VieNeu-TTS**.

---

## ✨ Tính năng nổi bật

* **Tương tác TikTok Live trực tiếp:** Tự động tiếp nhận người xem tham gia sàn đấu qua bình luận và áp dụng hiệu ứng sức mạnh/hỗ trợ từ quà tặng TikTok.
* **Cơ chế đấu trường chia bảng:** Hỗ trợ tối đa **100 võ sĩ** mỗi sàn; người vào sau tự động xếp vào các bảng tiếp theo và người thắng mỗi bảng sẽ tiến vào vòng chung kết.
* **Bình luận viên AI tiếng Việt (VieNeu Turbo):** Hỗ trợ **25 giọng đọc** nam/nữ chuẩn 3 miền Bắc – Trung – Nam. Tự động đọc tên người chơi, gộp thông báo hạ gục thông minh và hỗ trợ **đọc tên mới ngay cả khi mất mạng (Offline)**.
* **5 Bản đồ & Phông nền đa dạng:** Thành phố Cyberpunk, Đỉnh núi tuyết, Cổ tự hoàng hôn, Hẻm núi sa mạc và Trạm vũ trụ (tự động đổi màu giao diện theo bản đồ và tối ưu hiệu năng khi đông người).
* **Tối ưu cho OBS Studio:** Cung cấp đường dẫn Overlay chuyên biệt (`1080 × 1920`) với vùng an toàn hiển thị trực quan và chế độ giảm chuyển động (`?quality=low`).

---

## 💻 Yêu cầu hệ thống

* **Hệ điều hành:** Windows 10 / 11 (64-bit).
* **Phần cứng:** Hỗ trợ tăng tốc GPU **NVIDIA (CUDA)** nếu có trình điều khiển tương thích, hoặc tự động chạy bằng **CPU (ONNX)** trên các máy tính thông thường.
* **Phần mềm bổ trợ:** Microsoft Visual C++ Runtime (trình khởi chạy sẽ tự kiểm tra và yêu cầu cài đặt nếu máy chưa có).
* **Kết nối mạng:** Cần Internet ở lần chạy đầu tiên để tải thư viện, mô hình giọng nói và khi kết nối phiên TikTok Live.

---

## 🚀 Hướng dẫn cài đặt & Khởi chạy

1. **Tải và giải nén:** Tải toàn bộ mã nguồn (hoặc giải nén tệp ZIP) vào một thư mục mới trên máy tính (ví dụ: `C:\Code\ARENA`). *(Lưu ý: Đóng cửa sổ `START_GAME.bat` cũ nếu đang chạy trước khi cập nhật bản mới).*
2. **Chạy khởi động 1 chạm:** Bấm đúp vào tệp **`START_GAME.bat`**.
3. **Chờ tải tài nguyên (lần đầu):** Ở lần mở đầu tiên, hệ thống sẽ tự động tải các thư viện cần thiết và mô hình giọng nói vào thư mục `%LOCALAPPDATA%\ARENA-LIVE-VietHoa-VieNeu`.
4. **Hoàn tất:** Khi tải xong, game sẽ phát thử 2 giọng MC mặc định (*Adam* và *Ngọc Huyền*), kích hoạt MC và tự động mở bảng điều khiển tại địa chỉ `http://127.0.0.1:3000`.

---

## 🎥 Tích hợp vào OBS Studio

1. Mở **OBS Studio**, tại mục **Sources** bấm dấu `+` -> chọn **Browser**.
2. Nhập đường dẫn URL:
   ```text
   http://127.0.0
   ```
3. Thiết lập kích thước khung hình chuẩn dọc: **Width: `1080`** | **Height: `1920`**.
4. Bật **Desktop Audio** trong OBS để thu âm thanh bình luận từ máy tính.
5. **Mẹo tối ưu:**
   * Nếu OBS vẫn lưu giao diện bản cũ, bấm chuột phải vào Browser Source -> chọn **Refresh cache of current page**.
   * Nếu muốn giữ nền tĩnh để giảm tải CPU/GPU khi livestream, thêm tham số `?quality=low` vào cuối URL (`http://127.0.0`).

---

## 🎮 Hướng dẫn sử dụng Bảng điều khiển

Giao diện quản lý tại `http://127.0.0.1:3000` được chia thành 3 khu vực chính:

### 1. Tab Trực tiếp
* Quản lý kết nối với phòng **TikTok Live**, theo dõi trạng thái OBS và xem nhật ký sự kiện (người vào phòng, quà tặng, lượt hạ gục).
* Nút bật/tắt **MC** nhanh cho toàn bộ cửa sổ (khi tắt, MC sẽ đọc nốt câu đang phát rồi mới dừng).

### 2. Tab Đấu trường
* **Giọng MC VieNeu Turbo:** Chọn riêng giọng MC nam và MC nữ trong danh sách 25 giọng Bắc – Trung – Nam và bấm **Nghe thử** ngay bên cạnh.
* **Âm lượng & Phông nền:** Điều chỉnh riêng biệt âm lượng MC (áp dụng từ câu tiếp theo) và âm lượng hiệu ứng (áp dụng tức thì), đồng thời chuyển đổi nhanh giữa 5 bản đồ chiến đấu.
* **Danh sách võ sĩ & Vùng an toàn:** Bật/tắt khung hướng dẫn vùng an toàn TikTok và theo dõi bảng xếp hạng võ sĩ (tên, ảnh đại diện, thanh máu, số mạng hạ gục).

### 3. Tab Mô phỏng
* Thêm/xóa **Bot** (xóa cả bot trên sàn lẫn trong hàng chờ), gửi quà thử nghiệm hoặc đặt lại toàn bộ trận đấu.
* **Thử đọc tên Offline:** Nhập tên bất kỳ và bấm **Thử đọc tên** (hoặc **Thêm võ sĩ**) để MC tổng hợp giọng đọc trực tiếp trên máy mà không cần kết nối Internet.

---

## 📁 Cấu trúc dự án

```text
dau-truong-sinh-tu/
├── public/              # Giao diện web, tài nguyên hình ảnh, icon và overlay OBS
├── START_GAME.bat       # Tệp khởi chạy tự động toàn bộ hệ thống trên Windows
├── bootstrap.py         # Kiểm tra môi trường, cài đặt thư viện và tải mô hình AI
├── server.js            # Máy chủ trung tâm xử lý logic game, WebSocket và TikTok Live
├── commentary.js        # Bộ điều phối kịch bản bình luận và gộp sự kiện hạ gục
├── mc_vieneu.py         # Động cơ tổng hợp giọng nói tiếng Việt VieNeu-TTS
├── speech.py            # Xử lý hàng đợi phát âm thanh và điều khiển luồng đọc
├── voices.json          # Danh sách cấu hình 25 giọng đọc MC Bắc - Trung - Nam
└── package.json         # Khai báo các gói phụ thuộc Node.js
```
