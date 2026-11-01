import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
} from 'lucide-react';
import {
  AttendanceStatus,
  ComputedAttendanceRow,
  ShiftCode,
} from '../types/attendance';

interface AttendanceTableProps {
  rows: ComputedAttendanceRow[];
  decimalPlaces: number;
  onOverrideShift: (rowId: string, shift: ShiftCode | null) => void;
  onResetAllOverrides: () => void;
}

type FilterMode =
  | 'all'
  | 'HC'
  | 'C1'
  | 'C2'
  | 'C3'
  | 'late_early'
  | 'overtime'
  | 'missing'
  | 'absent';

function formatHourCell(val: number | null, decimalPlaces: number): string {
  if (val === null || val === undefined) return '';
  if (val === 0) return '0';
  const digits = decimalPlaces >= 0 ? decimalPlaces : 2;
  return Number(val.toFixed(digits)).toString();
}

function formatMinutesHint(hours: number | null): string {
  if (!hours || hours <= 0) return '';
  const mins = Math.round(hours * 60);
  return `${mins} phút`;
}

export const AttendanceTable: React.FC<AttendanceTableProps> = ({
  rows,
  decimalPlaces,
  onOverrideShift,
  onResetAllOverrides,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDept, setSelectedDept] = useState<string>('ALL');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 50;

  const departments = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) {
      const dept = (r.deptName || r.deptCode).trim();
      if (dept) set.add(dept);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [rows]);

  const manualOverrideCount = useMemo(
    () => rows.filter((r) => Boolean(r.manualShift)).length,
    [rows]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rows.filter((r) => {
      if (q) {
        const matchText =
          r.employeeCode.toLowerCase().includes(q) ||
          r.employeeName.toLowerCase().includes(q) ||
          r.dateStr.toLowerCase().includes(q);
        if (!matchText) return false;
      }

      if (selectedDept !== 'ALL') {
        const dept = (r.deptName || r.deptCode).trim();
        if (dept !== selectedDept) return false;
      }

      switch (filterMode) {
        case 'HC':
        case 'C1':
        case 'C2':
        case 'C3':
          return r.assignedShift === filterMode;
        case 'late_early':
          return (r.lateHours ?? 0) > 0 || (r.earlyLeaveHours ?? 0) > 0;
        case 'overtime':
          return (r.overtimeHours ?? 0) > 0;
        case 'missing':
          return r.status === AttendanceStatus.MISSING_PUNCH;
        case 'absent':
          return r.status === AttendanceStatus.ABSENT;
        default:
          return true;
      }
    });
  }, [rows, searchQuery, selectedDept, filterMode]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRows.slice(start, start + pageSize);
  }, [filteredRows, safePage]);

  const handleFilterChange = (mode: FilterMode) => {
    setFilterMode(mode);
    setCurrentPage(1);
  };

  const filterButtons: { id: FilterMode; label: string }[] = [
    { id: 'all', label: 'Tất cả' },
    { id: 'HC', label: 'Ca HC' },
    { id: 'C1', label: 'Ca 1' },
    { id: 'C2', label: 'Ca 2' },
    { id: 'C3', label: 'Ca 3' },
    { id: 'late_early', label: 'Đi muộn / Về sớm' },
    { id: 'overtime', label: 'Có tăng ca' },
    { id: 'missing', label: 'Quên chấm' },
    { id: 'absent', label: 'Vắng mặt' },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-slate-200 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Tìm mã NV, họ tên hoặc ngày..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 transition-colors"
              />
            </div>

            <select
              value={selectedDept}
              onChange={(e) => {
                setSelectedDept(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Lọc theo bộ phận"
              className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              <option value="ALL">Tất cả bộ phận ({departments.length})</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="tabular-nums">
              Hiển thị {filteredRows.length.toLocaleString('vi-VN')} /{' '}
              {rows.length.toLocaleString('vi-VN')} dòng
            </span>
            {manualOverrideCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onResetAllOverrides}
                  className="inline-flex items-center gap-1 text-teal-700 hover:text-teal-800 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Đặt lại {manualOverrideCount} ca chỉnh tay
                </button>
              </>
            )}
          </div>
        </div>

        {/* Segmented Filter Controls */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {filterButtons.map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => handleFilterChange(btn.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterMode === btn.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Spreadsheet Grid (Columns A -> M) */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold">
              <th className="py-2.5 px-3 bg-slate-100/80 text-slate-600 whitespace-nowrap border-r border-slate-200/70">
                <div className="text-[10px] font-mono text-slate-400">Cột A</div>
                Mã NV
              </th>
              <th className="py-2.5 px-3 bg-slate-100/80 text-slate-600 whitespace-nowrap border-r border-slate-200/70">
                <div className="text-[10px] font-mono text-slate-400">Cột B</div>
                Tên nhân viên
              </th>
              <th className="py-2.5 px-3 bg-slate-100/80 text-slate-600 whitespace-nowrap border-r border-slate-200/70">
                <div className="text-[10px] font-mono text-slate-400">Cột C</div>
                Mã bộ phận
              </th>
              <th className="py-2.5 px-3 bg-slate-100/80 text-slate-600 whitespace-nowrap border-r border-slate-200/70">
                <div className="text-[10px] font-mono text-slate-400">Cột D</div>
                Tên bộ phận
              </th>
              <th className="py-2.5 px-3 bg-slate-100/80 text-slate-600 text-center whitespace-nowrap border-r border-slate-200/70">
                <div className="text-[10px] font-mono text-slate-400">Cột E</div>
                Ngày
              </th>
              <th className="py-2.5 px-3 bg-slate-100/80 text-slate-600 text-center whitespace-nowrap border-r border-slate-200/70">
                <div className="text-[10px] font-mono text-slate-400">Cột F</div>
                Giờ vào
              </th>
              <th className="py-2.5 px-3 bg-slate-100/80 text-slate-600 text-center whitespace-nowrap border-r border-slate-300">
                <div className="text-[10px] font-mono text-slate-400">Cột G</div>
                Giờ ra
              </th>

              {/* Calculated Columns H -> M */}
              <th className="py-2.5 px-3 bg-teal-50/70 text-teal-950 text-center whitespace-nowrap border-r border-teal-100">
                <div className="text-[10px] font-mono text-teal-700">Cột H</div>
                Ca làm việc
              </th>
              <th className="py-2.5 px-3 bg-teal-50/70 text-teal-950 text-right whitespace-nowrap border-r border-teal-100">
                <div className="text-[10px] font-mono text-teal-700">Cột I</div>
                Tổng giờ HC
              </th>
              <th className="py-2.5 px-3 bg-teal-50/70 text-teal-950 text-right whitespace-nowrap border-r border-teal-100">
                <div className="text-[10px] font-mono text-teal-700">Cột J</div>
                Đi muộn
              </th>
              <th className="py-2.5 px-3 bg-teal-50/70 text-teal-950 text-right whitespace-nowrap border-r border-teal-100">
                <div className="text-[10px] font-mono text-teal-700">Cột K</div>
                Về sớm
              </th>
              <th className="py-2.5 px-3 bg-teal-50/70 text-teal-950 text-right whitespace-nowrap">
                <div className="text-[10px] font-mono text-teal-700">Cột L</div>
                Giờ tăng ca
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={12} className="py-12 text-center text-slate-500">
                  Không có dòng chấm công nào khớp với bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              paginatedRows.map((row) => {
                const isAbsent = row.status === AttendanceStatus.ABSENT;
                const isMissing = row.status === AttendanceStatus.MISSING_PUNCH;
                const hasLate = (row.lateHours ?? 0) > 0;
                const hasEarly = (row.earlyLeaveHours ?? 0) > 0;
                const hasOT = (row.overtimeHours ?? 0) > 0;

                return (
                  <tr
                    key={row.id}
                    className={`hover:bg-slate-50/90 transition-colors ${
                      isAbsent ? 'text-slate-400 bg-slate-50/30' : 'text-slate-800'
                    }`}
                  >
                    <td className="py-2 px-3 font-mono text-xs whitespace-nowrap border-r border-slate-100">
                      {row.employeeCode || '—'}
                    </td>
                    <td className="py-2 px-3 font-medium whitespace-nowrap border-r border-slate-100">
                      {row.employeeName || '—'}
                    </td>
                    <td className="py-2 px-3 text-slate-600 whitespace-nowrap border-r border-slate-100">
                      {row.deptCode}
                    </td>
                    <td className="py-2 px-3 text-slate-600 whitespace-nowrap border-r border-slate-100">
                      {row.deptName}
                    </td>
                    <td className="py-2 px-3 font-mono text-xs text-center tabular-nums whitespace-nowrap border-r border-slate-100">
                      {row.dateStr}
                    </td>
                    <td className="py-2 px-3 font-mono text-xs text-center tabular-nums whitespace-nowrap border-r border-slate-100">
                      {row.checkInDisplay || ''}
                    </td>
                    <td className="py-2 px-3 font-mono text-xs text-center tabular-nums whitespace-nowrap border-r border-slate-300">
                      {row.checkOutDisplay || ''}
                    </td>

                    {/* Column H: Ca làm việc */}
                    <td className="py-1.5 px-2.5 text-center whitespace-nowrap border-r border-slate-100 bg-teal-50/15">
                      {isAbsent ? (
                        <span className="text-slate-300 text-xs"></span>
                      ) : isMissing ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          Quên chấm
                        </span>
                      ) : (
                        <select
                          value={row.manualShift ?? row.assignedShift ?? ShiftCode.HC}
                          onChange={(e) => {
                            const val = e.target.value as ShiftCode;
                            onOverrideShift(row.id, val);
                          }}
                          title="Tự động gán ca gần nhất (có thể chọn lại nếu cần ngoại lệ)"
                          className={`font-mono text-xs font-semibold px-2 py-1 rounded border transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-700 ${
                            row.manualShift
                              ? 'bg-amber-50 border-amber-300 text-amber-900'
                              : 'bg-white border-slate-200 text-slate-800 hover:border-slate-300'
                          }`}
                        >
                          <option value={ShiftCode.HC}>HC</option>
                          <option value={ShiftCode.C1}>C1</option>
                          <option value={ShiftCode.C2}>C2</option>
                          <option value={ShiftCode.C3}>C3</option>
                        </select>
                      )}
                    </td>

                    {/* Column I: Tổng giờ HC */}
                    <td className="py-2 px-3 font-mono text-xs text-right tabular-nums whitespace-nowrap border-r border-slate-100 bg-teal-50/15 font-medium text-slate-900">
                      {formatHourCell(row.regularHours, decimalPlaces)}
                    </td>

                    {/* Column J: Đi muộn */}
                    <td
                      title={formatMinutesHint(row.lateHours)}
                      className={`py-2 px-3 font-mono text-xs text-right tabular-nums whitespace-nowrap border-r border-slate-100 bg-teal-50/15 ${
                        hasLate ? 'text-amber-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {formatHourCell(row.lateHours, decimalPlaces)}
                    </td>

                    {/* Column K: Về sớm */}
                    <td
                      title={formatMinutesHint(row.earlyLeaveHours)}
                      className={`py-2 px-3 font-mono text-xs text-right tabular-nums whitespace-nowrap border-r border-slate-100 bg-teal-50/15 ${
                        hasEarly ? 'text-amber-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {formatHourCell(row.earlyLeaveHours, decimalPlaces)}
                    </td>

                    {/* Column L: Giờ tăng ca */}
                    <td
                      title={formatMinutesHint(row.overtimeHours)}
                      className={`py-2 px-3 font-mono text-xs text-right tabular-nums whitespace-nowrap bg-teal-50/15 ${
                        hasOT ? 'text-teal-700 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {formatHourCell(row.overtimeHours, decimalPlaces)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="px-4 py-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 bg-slate-50/60">
        <div className="tabular-nums">
          Trang {safePage} / {totalPages} · Mỗi trang {pageSize} dòng (Di chuột vào ô Đi muộn / Tăng ca để xem số phút quy đổi)
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Trang trước
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Trang sau
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
