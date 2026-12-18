# Chấm giao diện và tính năng Toán 11 Studio

Đối chiếu [trang gốc](https://toan11-studio.vercel.app/) với bản sửa trên nhánh `feature/teaching-studio` từ [kho GitHub](https://github.com/oanhvocungsi/toan11-studio). Ngày kiểm tra 18/12/2026.

## Kết quả

Trên 11 hạng mục có ở cả hai phiên bản, điểm giao diện tăng từ **5,7 lên 8,4/10** và tính năng tăng từ **6,3 lên 8,3/10**. Nếu tính cả ba hạng mục mới, bản sửa đạt **8,4/10 về giao diện** và **8,2/10 về tính năng**. Trung bình hai phần là **8,3/10**.

Đây là đánh giá của người thực hiện qua quan sát, đọc mã và thử thao tác. Mỗi hạng mục có trọng số bằng nhau. Điểm giao diện gồm độ dễ đọc, cách tổ chức, thao tác trên màn hình nhỏ, phản hồi và tính nhất quán. Điểm tính năng gồm độ đúng, khả năng hoàn thành tác vụ, xử lý sai, độ tiện dụng khi dạy và phục hồi. Mỗi tiêu chí tối đa 2 điểm. Dấu “—” chỉ hạng mục chưa có luồng riêng ở bản gốc và được loại khỏi trung bình bản gốc.

| Hạng mục | Giao diện cũ | Tính năng cũ | Giao diện mới | Tính năng mới | Quan sát |
|---|---:|---:|---:|---:|---|
| Điều hướng và bố cục | 6 | 7 | 9 | 9 | Nhãn cũ dài, co thành ba hàng. Thanh điều hướng mới tách công cụ lớp học, có trợ giúp và thẻ hiện hành. |
| Dựng hình 3D | 7 | 8 | 9 | 9 | Giữ sáu khối. Hình chiếu có cạnh khuất, tên điểm và dấu vuông. Xoay, sửa đoạn và tải SVG. Tự dựng giao điểm đoạn với đoạn, đoạn với mặt phẳng và phần giao tuyến nằm trong khối. |
| Phép dựng và thiết diện | 6 | 7 | 9 | 8 | Tách tám phép dựng, hướng dẫn theo thao tác, chặn chọn trùng và ba điểm thẳng hàng. Có làm lại và đặt lại mặt cắt. |
| Nhập đề tiếng Việt | 6 | 5 | 8 | 7 | Bản cũ nhận cả văn bản lạ thành chóp mặc định. Nay báo khi không nhận dạng được và liệt kê chi tiết đã hiểu. Chỉ hỗ trợ các mẫu có sẵn. |
| Bài giảng và lời giải | — | — | 9 | 8 | Sáu đề có gợi ý, ba bước giải và hình minh họa. Có thể mở riêng từng bước hoặc mở tất cả. Chưa có trình soạn bộ bài riêng. |
| Bảng vẽ 2D và 3D | 6 | 7 | 8 | 8 | Tự căn ô, chia đoạn, dựng vuông góc, sửa cạnh, xoay 2D và 3D, điều chỉnh độ sâu và tải PNG. Bản vẽ dùng tọa độ theo kích cỡ bảng. |
| Lượng giác | 6 | 7 | 8 | 9 | Đường tròn và đồ thị sóng có chỗ riêng. Đã sửa đổi radian 360°, hiển thị số gần đúng và các giá trị đặc biệt. |
| Đồ thị, giới hạn, tiếp tuyến | 6 | 6 | 8 | 8 | Bảng kết quả xuống dưới đồ thị trên điện thoại. Cảnh báo cú pháp, biến lạ và điểm không có tiếp tuyến hữu hạn. Ước lượng bằng cách lấy mẫu vẫn có giới hạn. |
| Ghi chú và công thức | 5 | 5 | 8 | 9 | Đã bỏ đoạn minh họa bị tính như ghi chú. Ký hiệu nhanh, xem trước, sửa từng dòng, lưu cục bộ và xuất TXT. |
| Bút, laser và trình chiếu | 7 | 7 | 9 | 8 | Công cụ cạnh bảng, màu nét, chế độ tập trung khi bị chặn toàn màn hình. Mực chú thích chỉ dùng tạm, không lưu chung với tệp hình. |
| Luyện tập và chấm bài | — | — | 8 | 8 | 24 câu trên tám chủ đề. Chấm sau khi chọn, giải thích, xem lại và lưu riêng tiến độ từng chủ đề trên thiết bị. |
| Điện thoại và máy tính bảng | 3 | 4 | 8 | 8 | Trên khung 375 × 812, vùng hình học cũ chỉ cao 128 px. Nay phần bài giảng nằm dưới hình. Không còn bảng ghi chú cao 0 px ở thẻ lượng giác. |
| Giao diện sáng, tối và bàn phím | 5 | 6 | 8 | 8 | Màu chữ phù hợp nền, viền tiêu điểm rõ, thoát bằng Esc và có hỗ trợ giảm chuyển động. Chưa có kiểm tra bằng trình đọc màn hình. |
| Lưu, khôi phục và dùng ngoại tuyến | — | — | 8 | 8 | Có bản HTML mở trực tiếp. Hình, ghi chú, bảng vẽ và tiến độ lưu theo trình duyệt. Chưa đồng bộ giữa các thiết bị. |

## Những gì đã thử

- Kiểm thử toán và xử lý đề đạt 46/46. Các bài thử bao gồm sáu đề mẫu, cú pháp công thức, tính hình chiếu, thiết diện, nghiệm lượng giác, đạo hàm, giới hạn và biểu thức không hợp lệ.
- Dùng Chrome qua Playwright để thao tác cả năm thẻ. Đã thử tải tệp SVG, vẽ và hoàn tác, bút và laser, lưu lại sau khi tải trang, chọn bài, hiện lời giải, xem kết quả 24 câu và thoát trình chiếu khi trình duyệt từ chối toàn màn hình.
- So sánh ảnh tại 375 × 812, 768 × 1024, 1440 × 900. Vùng xoay hình ở khung 375 px tăng từ 128 lên 433 px. Đã thử thêm cảm ứng giả lập, Tab, Enter, Esc, Ctrl+Z/Y, giảm chuyển động và 13 chiều rộng từ 320 đến 1920 px.
- Không có lỗi JavaScript hoặc yêu cầu HTTP 4xx/5xx trong lượt chụp bản sửa. Không có vi phạm trong các quy tắc axe đã chạy ở 15 tổ hợp màn hình và một lượt chế độ tối. Chưa thử trên thiết bị di động thật hoặc trình đọc màn hình.
- Bản dựng chạy trên máy cục bộ ở 1366 × 768 ghi nhận LCP 2,93 giây, CLS 0 khi đang chạy đồng thời các lượt thử trình duyệt. Sự kiện tương tác dài nhất quan sát được là 216 ms. Mẫu này chưa đại diện cho INP hoặc tốc độ trên Vercel.

## Giới hạn cần biết khi đứng lớp

- Hai đoạn chỉ tạo điểm nếu giao nhau trên cả hai đoạn. Hai mặt phẳng có thể cho một giao tuyến. Bảng vẽ dùng z = 0 cho nét phẳng ban đầu. Đổi độ sâu để minh họa hai đoạn chéo nhau. Khi chọn xoay 2D, xoay một hình riêng lẻ giữ các điểm chia trên cạnh của hình. Các đoạn vẽ riêng vẫn độc lập. Dùng xoay cả bảng để giữ vị trí tương đối.

- Kiểm tra lại nhãn đỉnh và dữ kiện khi nhập đề tự do. Sáu mô hình là hình minh họa, không tự đổi kích thước theo toàn bộ số đo trong đề. Lời giải được soạn cho sáu bài mẫu.
- Đồ thị lấy mẫu số thực. Giá trị gần đúng có thể sai với hàm dao động nhanh, điểm kỳ dị hoặc chênh lệch quá nhỏ. Nên dùng lập luận toán học để kết luận.
- Hình, ghi chú, bảng vẽ và tiến độ lưu trong trình duyệt. Tệp HTML và đường dẫn máy chủ có vùng lưu riêng. Xóa dữ liệu trình duyệt có thể làm mất nội dung. Mực khoanh tạm hết khi đổi thẻ.
- Phạm vi là bảng hỗ trợ dạy tại lớp và tự luyện. Chưa có tài khoản, phân quyền lớp, giao bài từ xa hay đồng bộ tiến độ.

## Ảnh đối chiếu

Ảnh và bảng đo nằm trong thư mục `qa` ở bản làm việc. Có thể tạo lại bằng các lệnh trong README. Trang gốc chỉ được xem và chuyển thẻ để chụp ảnh.

| Khu vực | Bản cũ | Bản sửa |
|---|---|---|
| Hình 3D | [375](qa/old-geo-375.png) · [768](qa/old-geo-768.png) · [1440](qa/old-geo-1440.png) | [375](qa/geo-375.png) · [768](qa/geo-768.png) · [1440](qa/geo-1440.png) |
| Bảng vẽ | [375](qa/old-sketch-375.png) · [768](qa/old-sketch-768.png) · [1440](qa/old-sketch-1440.png) | [375](qa/sketch-375.png) · [768](qa/sketch-768.png) · [1440](qa/sketch-1440.png) |
| Lượng giác | [375](qa/old-trig-375.png) · [768](qa/old-trig-768.png) · [1440](qa/old-trig-1440.png) | [375](qa/trig-375.png) · [768](qa/trig-768.png) · [1440](qa/trig-1440.png) |
| Đồ thị | [375](qa/old-graph-375.png) · [768](qa/old-graph-768.png) · [1440](qa/old-graph-1440.png) | [375](qa/graph-375.png) · [768](qa/graph-768.png) · [1440](qa/graph-1440.png) |
| Luyện tập | — | [375](qa/quiz-375.png) · [768](qa/quiz-768.png) · [1440](qa/quiz-1440.png) |
| Chế độ tối và lời giải | — | [375](qa/dark-375.png) · [768](qa/dark-768.png) · [1440](qa/dark-1440.png) |

[Phép dựng](qa/constructions.png) · [Phương trình lượng giác](qa/trig-solved.png) · [Laptop](qa/laptop.png) · [Kết quả quét](qa/screens.json) · [Thao tác](qa/interactions.json) · [Đo cục bộ](qa/final.json)
