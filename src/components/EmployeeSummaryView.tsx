import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { ComputedAttendanceRow } from '../types/attendance';
import { summarizeByEmployee } from '../utils/attendanceEngine';

interface EmployeeSummaryViewProps {
  rows: ComputedAttendanceRow[];
  sheetName: string;
  decimalPlaces: number;
}

function formatHour(val: number, decimalPlaces: number): string {
  if (val === 0) return '0';
  const digits = decimalPlaces >= 0 ? decimalPlaces : 2;
  return Number(val.toFixed(digits)).toString();
}

export const EmployeeSummaryView: React.FC<EmployeeSummaryViewProps> = ({
  rows,
  sheetName,
  decimalPlaces,
}) => {
  const [search, setSearch] = useState('');

  const summaries = useMemo(
    () => summarizeByEmployee(rows, decimalPlaces),
    [rows, decimalPlaces]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return summaries;
    return summaries.filter(
      (s) =>
        s.employeeCode.toLowerCase().includes(q) ||
        s.employeeName.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q) ||
        s.note.toLowerCase().includes(q)
    );
  }, [summaries, search]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, item) => {
        acc.c1 += item.c1Count;
        acc.c2 += item.c2Count;
        acc.c3 += item.c3Count;
        acc.hc += item.hcCount;
        acc.actualDays += item.actualWorkDays;
        acc.nightAllowance += item.nightShiftAllowanceDays;
        acc.overtime += item.totalOvertimeHours;
        acc.lateEarly += item.totalLateEarlyHours;
        return acc;
      },
      {
        c1: 0,
        c2: 0,
        c3: 0,
        hc: 0,
        actualDays: 0,
        nightAllowance: 0,
        overtime: 0,
        lateEarly: 0,
      }
    );
  }, [filtered]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Sheet Tổng hợp nhân viên — {sheetName}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Đầy đủ 22 cột chuẩn (A → V) · Tự động xuất thành sheet Tổng hợp riêng cho từng Tháng khi tải file Excel
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mã NV, họ tên, bộ phận..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-100/90 font-semibold text-slate-700">
              <th className="py-3 px-3 whitespace-nowrap border-r border-slate-200 sticky left-0 bg-slate-100 z-10">
                Mã NV
              </th>
              <th className="py-3 px-3 whitespace-nowrap border-r border-slate-200 sticky left-[84px] bg-slate-100 z-10">
                Tên nhân viên
              </th>
              <th className="py-3 px-3 whitespace-nowrap border-r border-slate-200">
                Bộ phận
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 bg-teal-50/70 text-teal-950">
                C1
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 bg-teal-50/70 text-teal-950">
                C2
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 bg-teal-50/70 text-teal-950">
                C3
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 bg-teal-50/70 text-teal-950">
                HC
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 text-slate-500">
                Lễ
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 text-slate-500">
                Phép
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 text-slate-500">
                Ốm, VR, TS
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 text-slate-500">
                Công lễ+ Phép
              </th>
              <th className="py-3 px-3 text-center whitespace-nowrap border-r border-slate-200 bg-teal-50/90 text-teal-950">
                Tổng công thực tế
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 text-slate-500">
                Tổng công
              </th>
              <th className="py-3 px-3 text-center whitespace-nowrap border-r border-slate-200 bg-teal-50/70 text-teal-950">
                Phụ cấp làm đêm 30%
              </th>
              <th className="py-3 px-3 text-right whitespace-nowrap border-r border-slate-200 bg-teal-50/70 text-teal-950">
                Tăng ca
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 text-slate-500">
                Tăng ca 150%
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 text-slate-500">
                Tăng ca 200%
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 text-slate-500">
                Tăng ca 270%
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 text-slate-500">
                Tăng ca 300%
              </th>
              <th className="py-3 px-2.5 text-center whitespace-nowrap border-r border-slate-200 text-slate-500">
                Tăng ca 390%
              </th>
              <th className="py-3 px-3 text-right whitespace-nowrap border-r border-slate-200 bg-teal-50/70 text-teal-950">
                Đi muộn về sớm (giờ)
              </th>
              <th className="py-3 px-3 whitespace-nowrap bg-teal-50/70 text-teal-950">
                Ghi chú
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={22} className="py-10 text-center text-slate-500 text-sm">
                  Không tìm thấy nhân viên nào khớp với từ khóa.
                </td>
              </tr>
            ) : (
              filtered.map((emp) => (
                <tr
                  key={emp.employeeCode || emp.employeeName}
                  className="hover:bg-slate-50/90 transition-colors"
                >
                  <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap border-r border-slate-100 sticky left-0 bg-white">
                    {emp.employeeCode}
                  </td>
                  <td className="py-2.5 px-3 font-medium text-slate-900 whitespace-nowrap border-r border-slate-100 sticky left-[84px] bg-white">
                    {emp.employeeName}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap border-r border-slate-100">
                    {emp.department}
                  </td>
                  <td className="py-2.5 px-2.5 font-mono text-center tabular-nums border-r border-slate-100 text-slate-800">
                    {emp.c1Count}
                  </td>
                  <td className="py-2.5 px-2.5 font-mono text-center tabular-nums border-r border-slate-100 text-slate-800">
                    {emp.c2Count}
                  </td>
                  <td className="py-2.5 px-2.5 font-mono text-center tabular-nums border-r border-slate-100 text-slate-800">
                    {emp.c3Count}
                  </td>
                  <td className="py-2.5 px-2.5 font-mono text-center tabular-nums border-r border-slate-100 text-slate-800">
                    {emp.hcCount}
                  </td>
                  {/* Empty columns for manual HR entry */}
                  <td className="py-2.5 px-2.5 border-r border-slate-100"></td>
                  <td className="py-2.5 px-2.5 border-r border-slate-100"></td>
                  <td className="py-2.5 px-2.5 border-r border-slate-100"></td>
                  <td className="py-2.5 px-2.5 border-r border-slate-100"></td>

                  {/* Tổng công thực tế */}
                  <td className="py-2.5 px-3 font-mono text-center tabular-nums font-bold text-teal-900 bg-teal-50/30 border-r border-slate-100">
                    {emp.actualWorkDays}
                  </td>

                  {/* Tổng công (trống) */}
                  <td className="py-2.5 px-2.5 border-r border-slate-100"></td>

                  {/* Phụ cấp làm đêm 30% = C3 */}
                  <td
                    className={`py-2.5 px-3 font-mono text-center tabular-nums border-r border-slate-100 ${
                      emp.nightShiftAllowanceDays > 0
                        ? 'text-sky-700 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {emp.nightShiftAllowanceDays}
                  </td>

                  {/* Tăng ca */}
                  <td
                    className={`py-2.5 px-3 font-mono text-right tabular-nums border-r border-slate-100 ${
                      emp.totalOvertimeHours > 0
                        ? 'text-teal-700 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {formatHour(emp.totalOvertimeHours, decimalPlaces)}
                  </td>

                  {/* Tăng ca 150% -> 390% (trống) */}
                  <td className="py-2.5 px-2.5 border-r border-slate-100"></td>
                  <td className="py-2.5 px-2.5 border-r border-slate-100"></td>
                  <td className="py-2.5 px-2.5 border-r border-slate-100"></td>
                  <td className="py-2.5 px-2.5 border-r border-slate-100"></td>
                  <td className="py-2.5 px-2.5 border-r border-slate-100"></td>

                  {/* Đi muộn về sớm (giờ) */}
                  <td
                    className={`py-2.5 px-3 font-mono text-right tabular-nums border-r border-slate-100 ${
                      emp.totalLateEarlyHours > 0
                        ? 'text-amber-700 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {formatHour(emp.totalLateEarlyHours, decimalPlaces)}
                  </td>

                  {/* Ghi chú */}
                  <td className="py-2.5 px-3 whitespace-nowrap text-amber-700 font-medium">
                    {emp.note}
                  </td>
                </tr>
              ))
            )}
          </tbody>

          {filtered.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold text-slate-900">
                <td
                  colSpan={3}
                  className="py-2.5 px-3 border-r border-slate-200 text-right"
                >
                  Tổng cộng ({filtered.length} nhân viên)
                </td>
                <td className="py-2.5 px-2.5 font-mono text-center tabular-nums border-r border-slate-200">
                  {totals.c1}
                </td>
                <td className="py-2.5 px-2.5 font-mono text-center tabular-nums border-r border-slate-200">
                  {totals.c2}
                </td>
                <td className="py-2.5 px-2.5 font-mono text-center tabular-nums border-r border-slate-200">
                  {totals.c3}
                </td>
                <td className="py-2.5 px-2.5 font-mono text-center tabular-nums border-r border-slate-200">
                  {totals.hc}
                </td>
                <td className="border-r border-slate-200"></td>
                <td className="border-r border-slate-200"></td>
                <td className="border-r border-slate-200"></td>
                <td className="border-r border-slate-200"></td>
                <td className="py-2.5 px-3 font-mono text-center tabular-nums text-teal-900 bg-teal-50/50 border-r border-slate-200">
                  {totals.actualDays}
                </td>
                <td className="border-r border-slate-200"></td>
                <td className="py-2.5 px-3 font-mono text-center tabular-nums border-r border-slate-200">
                  {totals.nightAllowance}
                </td>
                <td className="py-2.5 px-3 font-mono text-right tabular-nums text-teal-800 border-r border-slate-200">
                  {formatHour(totals.overtime, decimalPlaces)}
                </td>
                <td className="border-r border-slate-200"></td>
                <td className="border-r border-slate-200"></td>
                <td className="border-r border-slate-200"></td>
                <td className="border-r border-slate-200"></td>
                <td className="border-r border-slate-200"></td>
                <td className="py-2.5 px-3 font-mono text-right tabular-nums text-amber-800 border-r border-slate-200">
                  {formatHour(totals.lateEarly, decimalPlaces)}
                </td>
                <td></td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
};
