import React from 'react';
import { RotateCcw } from 'lucide-react';
import { CalculationConfig, ShiftCode } from '../types/attendance';
import { DEFAULT_CALCULATION_CONFIG } from '../utils/attendanceEngine';

interface ShiftConfigViewProps {
  config: CalculationConfig;
  onChange: (next: CalculationConfig) => void;
}

export const ShiftConfigView: React.FC<ShiftConfigViewProps> = ({
  config,
  onChange,
}) => {
  const shiftList: ShiftCode[] = [
    ShiftCode.HC,
    ShiftCode.C1,
    ShiftCode.C2,
    ShiftCode.C3,
  ];

  const updateShiftField = (
    code: ShiftCode,
    field: 'startTime' | 'endTime' | 'overtimeThresholdHours',
    value: string | number
  ) => {
    onChange({
      ...config,
      shifts: {
        ...config.shifts,
        [code]: {
          ...config.shifts[code],
          [field]: value,
        },
      },
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Cấu hình thông số ca làm việc & quy tắc tính công
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            Mọi thay đổi được tự động áp dụng tức thì cho toàn bộ các sheet trong file Excel đang mở.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChange(DEFAULT_CALCULATION_CONFIG)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Khôi phục mặc định chuẩn
        </button>
      </div>

      {/* Shift Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
              <th className="py-3 pr-4">Ký hiệu ca</th>
              <th className="py-3 px-4">Tên ca làm việc</th>
              <th className="py-3 px-4">Giờ bắt đầu chuẩn</th>
              <th className="py-3 px-4">Giờ kết thúc chuẩn</th>
              <th className="py-3 px-4">Mốc giờ chuẩn trừ Tăng ca</th>
              <th className="py-3 pl-4">Công thức Cột L (Giờ tăng ca)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shiftList.map((code) => {
              const s = config.shifts[code];
              return (
                <tr key={code}>
                  <td className="py-3.5 pr-4 font-mono font-semibold text-teal-800">
                    {s.code}
                  </td>
                  <td className="py-3.5 px-4 font-medium text-slate-900">
                    {s.label}
                  </td>
                  <td className="py-3.5 px-4">
                    <input
                      type="time"
                      value={s.startTime}
                      onChange={(e) =>
                        updateShiftField(code, 'startTime', e.target.value)
                      }
                      className="font-mono text-sm px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
                    />
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={s.endTime}
                        onChange={(e) =>
                          updateShiftField(code, 'endTime', e.target.value)
                        }
                        className="font-mono text-sm px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
                      />
                      {s.isOvernight && (
                        <span className="text-xs text-slate-500">
                          (Sáng hôm sau)
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    <input
                      type="number"
                      step="0.5"
                      min="1"
                      max="16"
                      value={s.overtimeThresholdHours}
                      onChange={(e) =>
                        updateShiftField(
                          code,
                          'overtimeThresholdHours',
                          Math.max(1, parseFloat(e.target.value) || 8)
                        )
                      }
                      className="w-24 font-mono text-sm px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 text-right tabular-nums focus:outline-none focus:border-teal-700"
                    />
                  </td>
                  <td className="py-3.5 pl-4 font-mono text-xs text-slate-600">
                    Phần dư của (Tổng giờ HC − {s.overtimeThresholdHours})
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* General Calculation Settings */}
      <div className="pt-6 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Độ chính xác số thập phân khi xuất Excel
          </label>
          <select
            value={config.decimalPlaces}
            onChange={(e) =>
              onChange({
                ...config,
                decimalPlaces: parseInt(e.target.value, 10),
              })
            }
            className="w-full text-sm px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:border-teal-700"
          >
            <option value={-1}>
              Giữ số thực chính xác & hiển thị 2 số lẻ (Khuyên dùng cho hàm SUM)
            </option>
            <option value={2}>Làm tròn cứng 2 chữ số thập phân (0.00)</option>
            <option value={3}>Làm tròn cứng 3 chữ số thập phân (0.000)</option>
            <option value={4}>Làm tròn cứng 4 chữ số thập phân (0.0000)</option>
          </select>
          <p className="text-xs text-slate-500 mt-1.5">
            Giữ số thực giúp cộng tổng cuối tháng không bị sai lệch 1–2 phút do làm tròn từng ngày.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Tự động tạo Sheet Tổng hợp khi xuất Excel
          </label>
          <label className="flex items-start gap-2.5 p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={config.includeSummarySheet}
              onChange={(e) =>
                onChange({
                  ...config,
                  includeSummarySheet: e.target.checked,
                })
              }
              className="mt-0.5 accent-teal-700 w-4 h-4 rounded cursor-pointer"
            />
            <span className="text-xs text-slate-700 leading-relaxed">
              Tự động xuất kèm <strong>Sheet Tổng hợp (22 cột chuẩn A → V)</strong> riêng cho từng Tháng ngay trong file Excel tải về.
            </span>
          </label>
        </div>
      </div>
    </div>
  );
};
