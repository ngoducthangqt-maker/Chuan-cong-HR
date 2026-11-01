/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Layers,
  Upload,
} from 'lucide-react';
import { AttendanceTable } from './components/AttendanceTable';
import { EmployeeSummaryView } from './components/EmployeeSummaryView';
import { LogicGuideView } from './components/LogicGuideView';
import { ShiftConfigView } from './components/ShiftConfigView';
import {
  CalculationConfig,
  ProcessedSheet,
  SheetRawData,
  ShiftCode,
} from './types/attendance';
import {
  createMultiShiftSampleSheets,
  DEFAULT_CALCULATION_CONFIG,
  parseCsvString,
  parseWorkbookBuffer,
  processSheet,
} from './utils/attendanceEngine';
import { exportProcessedWorkbook } from './utils/excelExporter';

type ActiveTab = 'attendance' | 'summary' | 'config' | 'guide';

const ATTACHED_SAMPLE_URL = '/assets/aistudio/Ch_m_c_ng_Audit_HC_T1-26_27eb2687';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('attendance');
  const [config, setConfig] = useState<CalculationConfig>(DEFAULT_CALCULATION_CONFIG);
  const [rawSheets, setRawSheets] = useState<SheetRawData[]>([]);
  const [activeSheetIndex, setActiveSheetIndex] = useState<number>(0);
  const [sourceFileName, setSourceFileName] = useState<string>('Cham_cong_Audit_HC_T1-26.xlsx');
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadAttachedSample = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch(ATTACHED_SAMPLE_URL);
      if (!res.ok) throw new Error('Sample not found');
      const text = await res.text();
      const parsed = parseCsvString(text, 'Tháng 01-2026');
      if (parsed.length > 0) {
        setRawSheets(parsed);
        setActiveSheetIndex(0);
        setSourceFileName('Cham_cong_Audit_HC_T1-26.xlsx');
      } else {
        setRawSheets(createMultiShiftSampleSheets());
        setActiveSheetIndex(0);
        setSourceFileName('Mau_Cham_Cong_4_Ca.xlsx');
      }
    } catch {
      setRawSheets(createMultiShiftSampleSheets());
      setActiveSheetIndex(0);
      setSourceFileName('Mau_Cham_Cong_4_Ca.xlsx');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAttachedSample();
  }, [loadAttachedSample]);

  const handleLoadFourShiftDemo = () => {
    setErrorMessage(null);
    setRawSheets(createMultiShiftSampleSheets());
    setActiveSheetIndex(0);
    setSourceFileName('Mau_Cham_Cong_4_Ca_Da_Thang.xlsx');
    setActiveTab('attendance');
  };

  const handleFileUpload = async (file: File) => {
    setErrorMessage(null);
    setExportNotice(null);
    setIsLoading(true);

    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      let parsed: SheetRawData[] = [];

      if (ext === 'csv') {
        const text = await file.text();
        const cleanSheetName = file.name.replace(/\.csv$/i, '').slice(0, 31) || 'Sheet1';
        parsed = parseCsvString(text, cleanSheetName);
      } else {
        const buffer = await file.arrayBuffer();
        parsed = parseWorkbookBuffer(buffer);
      }

      if (parsed.length === 0) {
        setErrorMessage(
          'Không tìm thấy dữ liệu chấm công hợp lệ (cột A đến cột G) trong file vừa chọn. Vui lòng kiểm tra lại định dạng file Excel.'
        );
      } else {
        setRawSheets(parsed);
        setActiveSheetIndex(0);
        setSourceFileName(file.name);
        setActiveTab('attendance');
      }
    } catch {
      setErrorMessage(
        'Không thể đọc file vừa tải lên. Vui lòng chọn file Excel (.xlsx, .xls) hoặc .csv hợp lệ từ máy chấm công.'
      );
    } finally {
      setIsLoading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const onDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const processedSheets: ProcessedSheet[] = useMemo(
    () => rawSheets.map((s) => processSheet(s, config)),
    [rawSheets, config]
  );

  const safeSheetIdx = Math.min(
    activeSheetIndex,
    Math.max(0, processedSheets.length - 1)
  );
  const currentSheet: ProcessedSheet | undefined = processedSheets[safeSheetIdx];

  const handleOverrideShift = useCallback(
    (rowId: string, shift: ShiftCode | null) => {
      setRawSheets((prev) =>
        prev.map((sheet, idx) => {
          if (idx !== safeSheetIdx) return sheet;
          return {
            ...sheet,
            rows: sheet.rows.map((r) =>
              r.id === rowId ? { ...r, manualShift: shift } : r
            ),
          };
        })
      );
    },
    [safeSheetIdx]
  );

  const handleResetOverrides = useCallback(() => {
    setRawSheets((prev) =>
      prev.map((sheet, idx) => {
        if (idx !== safeSheetIdx) return sheet;
        return {
          ...sheet,
          rows: sheet.rows.map((r) => ({ ...r, manualShift: null })),
        };
      })
    );
  }, [safeSheetIdx]);

  const handleExportExcel = async () => {
    if (processedSheets.length === 0 || isExporting) return;
    setIsExporting(true);
    setErrorMessage(null);
    try {
      await exportProcessedWorkbook(processedSheets, config, sourceFileName);
      setExportNotice(
        config.includeSummarySheet
          ? `Đã xuất thành công file Excel gồm ${processedSheets.length} sheet Chấm công (A → L) và ${processedSheets.length} sheet Tổng hợp (22 cột A → V).`
          : `Đã xuất thành công file Excel gồm ${processedSheets.length} sheet Chấm công (cột A → L).`
      );
      setTimeout(() => setExportNotice(null), 5000);
    } catch {
      setErrorMessage('Có lỗi xảy ra khi tạo file Excel. Vui lòng thử lại.');
    } finally {
      setIsExporting(false);
    }
  };

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'attendance', label: 'Bảng chấm công' },
    { id: 'summary', label: 'Tổng hợp nhân viên' },
    { id: 'config', label: 'Cấu hình ca' },
    { id: 'guide', label: 'Quy tắc & Vercel' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('attendance');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Chuẩn Công HR
        </a>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === item.id
                  ? 'text-slate-900 border-teal-700 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={processedSheets.length === 0 || isExporting}
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {isExporting ? 'Đang tạo Excel...' : 'Xuất file Excel (.xlsx)'}
          </button>
        </div>
      </header>

      {/* Mobile Navigation Strip */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`py-1 whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === item.id
                ? 'text-teal-800 border-teal-700 font-semibold'
                : 'text-slate-600 border-transparent'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Upload & Workbook Context Header */}
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDropFile}
          className={`bg-white border rounded-xl p-5 transition-colors ${
            isDragging
              ? 'border-teal-700 bg-teal-50/40'
              : 'border-slate-200'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileUpload(f);
            }}
            className="hidden"
          />

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 text-balance">
                Tự động phân ca & tính công từ file Excel máy chấm công
              </h1>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span className="font-medium text-slate-700 inline-flex items-center gap-1.5">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-teal-700" />
                  {sourceFileName}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{processedSheets.length} sheet (Tháng)</span>
                {currentSheet && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {currentSheet.stats.totalRows.toLocaleString('vi-VN')} dòng dữ liệu
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      HC: {currentSheet.stats.shiftCounts.HC} / C1: {currentSheet.stats.shiftCounts.C1} / C2:{' '}
                      {currentSheet.stats.shiftCounts.C2} / C3: {currentSheet.stats.shiftCounts.C3}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-teal-700" />
                Tải file Excel lên (.xlsx, .xls)
              </button>

              <button
                type="button"
                onClick={loadAttachedSample}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderOpen className="w-3.5 h-3.5 text-slate-400" />
                File đính kèm (T1/2026)
              </button>

              <button
                type="button"
                onClick={handleLoadFourShiftDemo}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-slate-400" />
                Mẫu thử đủ 4 ca (2 Tháng)
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-400 mt-3">
            Mẹo: Kéo thả trực tiếp file Excel nhiều sheet vào khung này. Hệ thống giữ nguyên cột A → G và tự động điền kết quả chuẩn vào cột H → L trên tất cả các sheet.
          </p>
        </section>

        {/* Feedback Banners */}
        {errorMessage && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800">
            {errorMessage}
          </div>
        )}

        {exportNotice && (
          <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-xl text-sm text-teal-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0" />
            <span>{exportNotice}</span>
          </div>
        )}

        {/* Multi-Sheet Selector (Monthly Tabs) */}
        {processedSheets.length > 0 && (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <span className="text-xs font-medium text-slate-500 mr-1 whitespace-nowrap">
                Sheet trong file:
              </span>
              {processedSheets.map((s, idx) => (
                <button
                  key={`${s.sheetName}-${idx}`}
                  type="button"
                  onClick={() => setActiveSheetIndex(idx)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    idx === safeSheetIdx
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  {s.sheetName}{' '}
                  <span className="opacity-70 font-mono tabular-nums">
                    ({s.stats.totalRows})
                  </span>
                </button>
              ))}
            </div>

            <div className="text-xs text-slate-500">
              Quy tắc hiện hành: Tổng giờ HC = Giờ ra − Giờ vào · Giờ tăng ca = Phần dư (HC trừ{' '}
              <span className="font-mono font-semibold text-slate-700">
                {config.shifts.HC.overtimeThresholdHours}h
              </span>
              , C1/C2/C3 trừ{' '}
              <span className="font-mono font-semibold text-slate-700">
                {config.shifts.C1.overtimeThresholdHours}h
              </span>
              )
            </div>
          </div>
        )}

        {/* KPI Strip for Current Sheet */}
        {currentSheet && !isLoading && (
          <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-4">
              <div className="text-xs text-slate-500">Lượt chấm công hợp lệ</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {currentSheet.stats.presentRows.toLocaleString('vi-VN')}
              </div>
              <div className="text-xs text-slate-500 mt-1 tabular-nums">
                Vắng: {currentSheet.stats.absentRows} · Quên chấm:{' '}
                <span
                  className={
                    currentSheet.stats.missingPunchRows > 0
                      ? 'text-amber-700 font-semibold'
                      : ''
                  }
                >
                  {currentSheet.stats.missingPunchRows}
                </span>
              </div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">Tổng giờ HC (Cột I)</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {currentSheet.stats.totalRegularHours.toLocaleString('vi-VN', {
                  maximumFractionDigits: 2,
                })}
                <span className="text-sm font-normal text-slate-500 ml-1">h</span>
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Tính bằng (Giờ ra − Giờ vào)
              </div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">Lượt Đi muộn / Về sớm</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                {currentSheet.stats.lateCount}
                <span className="text-slate-300 mx-1.5 font-normal">/</span>
                {currentSheet.stats.earlyLeaveCount}
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Đi muộn (Cột J) / Về sớm (Cột K)
              </div>
            </div>

            <div className="p-4">
              <div className="text-xs text-slate-500">Tổng Giờ tăng ca (Cột L)</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-teal-700 mt-1">
                {currentSheet.stats.totalOvertimeHours.toLocaleString('vi-VN', {
                  maximumFractionDigits: 2,
                })}
                <span className="text-sm font-normal text-slate-500 ml-1">h</span>
              </div>
              <div className="text-xs text-slate-500 mt-1">
                HC: Tổng giờ HC − {config.shifts.HC.overtimeThresholdHours} · C1, C2, C3: Tổng giờ HC − {config.shifts.C1.overtimeThresholdHours}
              </div>
            </div>
          </section>
        )}

        {/* Loading Skeleton */}
        {isLoading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
            <div className="h-5 w-64 bg-slate-100 rounded animate-pulse" />
            <div className="space-y-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-9 w-full bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'attendance' && currentSheet && (
              <AttendanceTable
                rows={currentSheet.rows}
                decimalPlaces={config.decimalPlaces}
                onOverrideShift={handleOverrideShift}
                onResetAllOverrides={handleResetOverrides}
              />
            )}

            {activeTab === 'summary' && currentSheet && (
              <EmployeeSummaryView
                rows={currentSheet.rows}
                sheetName={currentSheet.sheetName}
                decimalPlaces={config.decimalPlaces}
              />
            )}

            {activeTab === 'config' && (
              <ShiftConfigView config={config} onChange={setConfig} />
            )}

            {activeTab === 'guide' && <LogicGuideView />}
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white px-4 sm:px-8 py-4 text-xs text-slate-500">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Chuẩn Công HR · Hệ thống xử lý dữ liệu máy chấm công Hành chính Nhân sự
          </span>
          <span>
            Xử lý cục bộ trên trình duyệt · Sẵn sàng triển khai trên Vercel
          </span>
        </div>
      </footer>
    </div>
  );
}
