import React from 'react';

export const LogicGuideView: React.FC = () => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 md:p-8 space-y-8">
      <div className="max-w-3xl">
        <h2 className="text-lg font-semibold text-slate-900">
          Quy chuẩn tính toán bảng chấm công (Cột H đến Cột L) & Triển khai Vercel
        </h2>
        <p className="text-sm text-slate-600 mt-1 leading-relaxed">
          Hệ thống xử lý trực tiếp trên trình duyệt cho file Excel nhiều sheet (tương ứng các Tháng), bảo mật tuyệt đối dữ liệu nhân sự và không giới hạn dung lượng hàm Serverless khi deploy lên Vercel.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-200">
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">
            01. Cột H — Tự động nhận diện Ca làm việc (HC, C1, C2, C3)
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Hệ thống đối chiếu đồng thời <strong>Giờ vào</strong> và <strong>Giờ ra</strong> trên trục thời gian vòng 24 giờ để gán vào khung ca gần nhất: Ca Hành chính (<code>HC: 08:00–17:00</code>), Ca 1 (<code>C1: 06:00–14:00</code>), Ca 2 (<code>C2: 14:00–22:00</code>), Ca 3 qua đêm (<code>C3: 22:00–06:00</code>). Dòng vắng mặt để trống; dòng chỉ có 1 đầu giờ vào/ra tự động ghi <code>Quên chấm</code>.
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">
            02. Cột I — Tổng giờ HC (Giờ ra − Giờ vào)
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tính trực tiếp bằng <code>Giờ ra − Giờ vào</code> (nếu ca đêm qua ngày hôm sau tự động tính <code>(Giờ ra + 24h) − Giờ vào</code>), quy đổi ra giờ thập phân.
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">
            03. Cột J & Cột K — Đi muộn & Về sớm (Giờ thập phân)
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            <strong>Đi muộn:</strong> Nếu <code>Giờ vào &gt; Giờ bắt đầu ca</code>, lấy số phút đi muộn chia 60 để quy đổi ra giờ thập phân (đến sớm hoặc đúng giờ = <code>0</code>).<br />
            <strong>Về sớm:</strong> Nếu <code>Giờ ra &lt; Giờ kết thúc ca</code>, lấy số phút về trước giờ kết thúc ca chia 60 ra giờ thập phân (về đúng hoặc sau giờ kết thúc ca = <code>0</code>).
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">
            04. Cột L — Giờ tăng ca
          </h3>
          <p className="text-sm text-slate-600 leading-relaxed">
            Tính phần giờ làm dư vượt mốc chuẩn của từng ca (nếu nhỏ hơn hoặc bằng mốc chuẩn thì bằng <code>0</code>):<br />
            · Đối với ca <strong>HC</strong>: lấy phần dư của <code>Tổng giờ HC − 9</code>.<br />
            · Đối với các ca <strong>C1, C2, C3</strong>: lấy phần dư của <code>Tổng giờ HC − 8</code>.
          </p>
        </div>
      </div>

      <div className="pt-6 border-t border-slate-200 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">
          Hướng dẫn đưa ứng dụng lên Vercel (Deploy trong 1 phút)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-slate-600">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="font-semibold text-slate-900 mb-1">Bước 1 · Tải mã nguồn / GitHub</div>
            Đẩy dự án này lên kho lưu trữ GitHub cá nhân hoặc tổ chức của anh (đã tích hợp sẵn cấu hình <code>vercel.json</code>).
          </div>
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="font-semibold text-slate-900 mb-1">Bước 2 · Kết nối Vercel</div>
            Đăng nhập <code>vercel.com</code>, chọn <strong>Add New Project</strong> và chọn repository vừa tạo. Framework Preset tự nhận diện là <strong>Vite</strong>.
          </div>
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
            <div className="font-semibold text-slate-900 mb-1">Bước 3 · Bấm Deploy</div>
            Không cần cài đặt biến môi trường hay máy chủ phụ. Nhấn <strong>Deploy</strong> để nhận đường dẫn web sử dụng lâu dài cho phòng HCNS.
          </div>
        </div>
      </div>
    </div>
  );
};
