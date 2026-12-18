# Toán 11 Studio

Ứng dụng Vite + React cho giáo viên và học sinh. Mở `Toan11-Studio.html` bằng Chrome hoặc Edge để dùng trực tiếp nếu đã có bản ngoại tuyến. Bản HTML tự chứa cả mã, công thức và phông chữ.

## Dùng trên lớp

1. Chọn **Hình học 3D → Thư viện bài mẫu**. Mở từng bước giải để xem phần hình liên quan. Chọn công cụ phía dưới rồi chạm lần lượt các điểm. Kéo để xoay và dùng hai ngón để thu phóng.
2. Khi nhập đề, ghi rõ tên khối và các điểm theo đúng mẫu. Thử “Cho hình chóp S.ABCD có SA vuông góc đáy. M là trung điểm SC, nối AM.” Bấm **Dựng hình từ đề** rồi đối chiếu phần nhận diện. Ứng dụng không tự giải đề tự do.
3. Dùng **Ghi chú** để soạn công thức giữa hai dấu $. Ví dụ `$SA vuong (ABCD)$` và `$can(3)/2$`. Có thể tải hình SVG, bản vẽ PNG hoặc ghi chú TXT từ bảng tương ứng.
4. **Đồ thị** chấp nhận biến x và tham số m. Ví dụ `(x^2-4)/(x-2)`, `sin(x)/x`, `x^3-3x+m`. Dùng số gần đúng để quan sát trước khi chứng minh.
5. Trong **Luyện tập**, chọn chủ đề, chọn đáp án và bấm **Kiểm tra**. Tiến độ lưu riêng cho từng chủ đề trên trình duyệt hiện tại.

P bật bút, L bật laser, C xóa mực tạm, F trình chiếu, Esc thoát, Ctrl+Z/Y hoàn tác và làm lại phép dựng 3D. Mở nút dấu hỏi để xem lại.

## Phát triển và kiểm tra

Dùng Node.js 24 và npm. Cài thư viện bằng `npm ci`. Chạy `npm run dev` rồi mở [bảng dạy](http://127.0.0.1:5174/). Dữ liệu người dùng chỉ nằm trong trình duyệt.

- `npm test` chạy kiểm thử Vitest.
- `npm run build` kiểm tra TypeScript và tạo thư mục tĩnh `dist`.
- `npm run offline` tạo lại `Toan11-Studio.html` ở thư mục gốc.
- Khi máy chủ phát triển đang chạy, `npm run qa` chạy Playwright và axe. Có thể đặt biến môi trường URL để chọn máy chủ thử nghiệm khác. Cần Chrome hoặc Chromium của Playwright.
- `node qa/final.mjs` kiểm tra thêm chế độ tối, cảm ứng và lúc tải. `node qa/baseline.mjs` chỉ đọc trang gốc để chụp ảnh đối chiếu. Không chạy kịch bản ghi dữ liệu với máy chủ thật.
- [Bảng điểm và giới hạn](DANH-GIA.md) liên kết tới ảnh và kết quả trong `qa`. Ảnh và kết quả cục bộ được bỏ qua khi commit.

Vercel dùng lệnh dựng `npm run build`, thư mục xuất `dist`. Không cần biến môi trường hay dịch vụ lưu trữ ngoài.
