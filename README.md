# Phòng Thi Số — Ngân hàng đề & Thi Toán THPT

Hệ thống **Ngân hàng câu hỏi LaTeX (`ex_test`)**, **Trình chiếu giảng dạy** và **Phòng thi trực tuyến chuẩn GDPT 2025** (Phần I Trắc nghiệm, Phần II Đúng/Sai tính điểm lũy tiến `0.1 / 0.25 / 0.5 / 1.0`, Phần III Trả lời ngắn).

## Tính năng chính
- **Nhập đề `.tex` thông minh**: Tự động tách câu hỏi, lời giải, bảng `tabular`, macro Toán VN và biên dịch hình vẽ TikZ / bảng biến thiên (`tkz-tab`) sang SVG/PNG.
- **Ngân hàng câu hỏi & Đề thi**: Phân loại theo Khối lớp, Chuyên đề, Mức độ (NB, TH, VD, VDC), chống trùng lặp câu hỏi, bốc đề ngẫu nhiên theo ma trận.
- **Phòng thi trực tuyến (Firebase Firestore)**: Xuất bản đề lấy link & mã QR gửi Zalo cho học sinh làm bài, đếm ngược thời gian, chống mất bài khi F5, thống kê điểm và xuất Excel (CSV).
- **Trình chiếu trên lớp**: Chế độ Slide phóng to, bảng trắng viết vẽ trực tiếp, mở đáp án/lời giải 1 click.

## Chạy cục bộ (Local)
```bash
npm install
npm run dev
```

## Triển khai (Deploy Vercel)
1. Đẩy mã nguồn lên GitHub và Import vào [Vercel](https://vercel.com/new).
2. Cấu hình 6 biến môi trường `VITE_FIREBASE_*` (xem mẫu tại `.env.example`).
3. Bấm **Deploy**.
