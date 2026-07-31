# 🧩 Smart Cross Trainer

Ứng dụng web luyện tập Cross cho Rubik với kết nối Smart Cube (GAN / QiYi).

## ✨ Tính năng

- Kết nối Smart Cube GAN và QiYi qua Web Bluetooth
- Sinh scramble Cross tối ưu (2-7 bước)
- Hiển thị cube 3D real-time
- Theo dõi số bước, TPS, thời gian
- Tự động nhận biết Cross hoàn thành

## 🚀 Cách dùng

1. Mở `index.html` trên trình duyệt hỗ trợ Web Bluetooth (Chrome, Edge)
2. Nhấn **"Kết nối Cube"** → chọn GAN hoặc QiYi
3. Nhấn **"Scramble mới"** → bắt đầu giải Cross
4. Xoay cube thật, ứng dụng sẽ tự động theo dõi

## 📦 Công nghệ

- [gan-web-bluetooth](https://github.com/afedotov/gan-web-bluetooth) - Kết nối GAN
- [qysc-web](https://github.com/simonkellly/qysc-web) - Kết nối QiYi
- [cubing.js](https://github.com/cubing/cubing.js) - Hiển thị 3D
- [rubiks-cross-trainer](https://www.npmjs.com/package/rubiks-cross-trainer) - Sinh scramble Cross

## 🔧 Yêu cầu

- Trình duyệt Chrome/Edge (có Web Bluetooth API)
- Smart Cube GAN hoặc QiYi
- Kết nối HTTPS (hoặc localhost)

## 📝 Lưu ý

- Với QiYi Cube: cần nhập địa chỉ MAC (xem tại `chrome://bluetooth-internals/#devices`)
- Ứng dụng chạy hoàn toàn trên client, không cần server

## 📄 License

MIT
