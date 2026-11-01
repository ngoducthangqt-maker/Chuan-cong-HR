import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import {
  AttendanceStatus,
  CalculationConfig,
  ProcessedSheet,
} from '../types/attendance';
import { summarizeByEmployee } from './attendanceEngine';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function makeUniqueSheetName(
  desiredName: string,
  usedNames: Set<string>,
  fallbackIndex: number
): string {
  const cleaned = desiredName.replace(/[\\/?*[\]:]/g, '-').trim() || `Sheet_${fallbackIndex}`;
  let candidate = cleaned.slice(0, 31);
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = `_${counter}`;
    candidate = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
    counter++;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

const SUMMARY_HEADERS = [
  'Mã NV',
  'Tên nhân viên',
  'Bộ phận',
  'C1',
  'C2',
  'C3',
  'HC',
  'Lễ',
  'Phép',
  'Ốm, VR, TS',
  'Công lễ+ Phép',
  'Tổng công thực tế',
  'Tổng công',
  'Phụ cấp làm đêm 30%',
  'Tăng ca',
  'Tăng ca 150%',
  'Tăng ca 200%',
  'Tăng ca 270%',
  'Tăng ca 300%',
  'Tăng ca 390%',
  'Đi muộn về sớm (giờ)',
  'Ghi chú',
];

export async function exportProcessedWorkbook(
  sheets: ProcessedSheet[],
  config: CalculationConfig,
  sourceFileName: string
): Promise<void> {
  const baseName = sourceFileName.replace(/\.(xlsx|xls|csv)$/i, '') || 'Bang_Cham_Cong';
  const outputFileName = `${baseName}_KetQua_TinhCong.xlsx`;

  try {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Chuẩn Công HR';
    workbook.created = new Date();

    const numFmt =
      config.decimalPlaces > 0
        ? `0.${'0'.repeat(config.decimalPlaces)}`
        : '0.##';

    const usedNames = new Set<string>();

    for (let idx = 0; idx < sheets.length; idx++) {
      const sheetData = sheets[idx];
      const safeDetailName = makeUniqueSheetName(sheetData.sheetName, usedNames, idx + 1);

      // 1. Attendance Detail Sheet (Columns A -> L)
      const ws = workbook.addWorksheet(safeDetailName, {
        views: [{ state: 'frozen', ySplit: 1 }],
      });

      ws.columns = [
        { header: 'Mã nhân viên', key: 'empCode', width: 15 },
        { header: 'Tên nhân viên', key: 'empName', width: 24 },
        { header: 'Mã bộ phận', key: 'deptCode', width: 16 },
        { header: 'Tên bộ phận', key: 'deptName', width: 20 },
        { header: 'Ngày', key: 'date', width: 14 },
        { header: 'Giờ vào', key: 'checkIn', width: 12 },
        { header: 'Giờ ra', key: 'checkOut', width: 12 },
        { header: 'Ca làm việc', key: 'shift', width: 14 },
        { header: 'Tổng giờ HC', key: 'regHours', width: 14 },
        { header: 'Đi muộn', key: 'late', width: 13 },
        { header: 'Về sớm', key: 'early', width: 13 },
        { header: 'Giờ tăng ca', key: 'overtime', width: 15 },
      ];

      const headerRow = ws.getRow(1);
      headerRow.height = 28;
      headerRow.eachCell((cell, colNumber) => {
        const isCalculatedCol = colNumber >= 8;
        cell.font = {
          name: 'Arial',
          size: 10,
          bold: true,
          color: { argb: 'FFFFFFFF' },
        };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isCalculatedCol ? 'FF0F766E' : 'FF1E293B' },
        };
        cell.alignment = {
          vertical: 'middle',
          horizontal: colNumber >= 5 ? 'center' : 'left',
          wrapText: false,
        };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        };
      });

      for (const r of sheetData.rows) {
        const rowValues = [
          r.employeeCode,
          r.employeeName,
          r.deptCode,
          r.deptName,
          r.dateStr,
          r.checkInDisplay,
          r.checkOutDisplay,
          r.shiftColumnValue === '' ? null : r.shiftColumnValue,
          r.regularHours,
          r.lateHours,
          r.earlyLeaveHours,
          r.overtimeHours,
        ];

        const excelRow = ws.addRow(rowValues);
        excelRow.height = 21;

        for (let col = 1; col <= 12; col++) {
          const cell = excelRow.getCell(col);
          cell.font = {
            name: 'Arial',
            size: 10,
            color: { argb: 'FF0F172A' },
          };
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          };

          if (col >= 5 && col <= 8) {
            cell.alignment = { vertical: 'middle', horizontal: 'center' };
          } else if (col >= 9) {
            cell.alignment = { vertical: 'middle', horizontal: 'right' };
            if (typeof cell.value === 'number') {
              cell.numFmt = numFmt;
            }
          } else {
            cell.alignment = { vertical: 'middle', horizontal: 'left' };
          }

          if (col === 8 && r.status === AttendanceStatus.MISSING_PUNCH) {
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFFEF3C7' },
            };
            cell.font = {
              name: 'Arial',
              size: 10,
              bold: true,
              color: { argb: 'FFB45309' },
            };
          } else if (col >= 8 && r.status === AttendanceStatus.NORMAL) {
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFF8FAFC' },
            };
          }
        }
      }

      ws.autoFilter = {
        from: { row: 1, column: 1 },
        to: { row: Math.max(1, sheetData.rows.length + 1), column: 12 },
      };

      // 2. Per-Month Summary Sheet (22 Columns A -> V)
      if (config.includeSummarySheet) {
        const desiredSummaryName =
          sheets.length === 1
            ? 'Tổng hợp'
            : `Tổng hợp ${sheetData.sheetName}`;
        const safeSummaryName = makeUniqueSheetName(
          desiredSummaryName,
          usedNames,
          idx + 100
        );

        const sumWs = workbook.addWorksheet(safeSummaryName, {
          views: [{ state: 'frozen', xSplit: 2, ySplit: 1 }],
        });

        sumWs.columns = [
          { header: 'Mã NV', key: 'empCode', width: 13 },
          { header: 'Tên nhân viên', key: 'empName', width: 24 },
          { header: 'Bộ phận', key: 'dept', width: 18 },
          { header: 'C1', key: 'c1', width: 8 },
          { header: 'C2', key: 'c2', width: 8 },
          { header: 'C3', key: 'c3', width: 8 },
          { header: 'HC', key: 'hc', width: 8 },
          { header: 'Lễ', key: 'le', width: 9 },
          { header: 'Phép', key: 'phep', width: 9 },
          { header: 'Ốm, VR, TS', key: 'om', width: 13 },
          { header: 'Công lễ+ Phép', key: 'congLePhep', width: 15 },
          { header: 'Tổng công thực tế', key: 'actualDays', width: 18 },
          { header: 'Tổng công', key: 'totalDays', width: 13 },
          { header: 'Phụ cấp làm đêm 30%', key: 'nightAllowance', width: 20 },
          { header: 'Tăng ca', key: 'overtime', width: 12 },
          { header: 'Tăng ca 150%', key: 'ot150', width: 14 },
          { header: 'Tăng ca 200%', key: 'ot200', width: 14 },
          { header: 'Tăng ca 270%', key: 'ot270', width: 14 },
          { header: 'Tăng ca 300%', key: 'ot300', width: 14 },
          { header: 'Tăng ca 390%', key: 'ot390', width: 14 },
          { header: 'Đi muộn về sớm (giờ)', key: 'lateEarly', width: 20 },
          { header: 'Ghi chú', key: 'note', width: 28 },
        ];

        const sumHeader = sumWs.getRow(1);
        sumHeader.height = 30;
        // Columns automatically populated from attendance sheet vs left blank for manual HR entry
        const autoFilledCols = new Set([1, 2, 3, 4, 5, 6, 7, 12, 14, 15, 21, 22]);

        sumHeader.eachCell((cell, colNum) => {
          const isAuto = autoFilledCols.has(colNum);
          cell.font = {
            name: 'Arial',
            size: 10,
            bold: true,
            color: { argb: 'FFFFFFFF' },
          };
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isAuto ? 'FF0F766E' : 'FF334155' },
          };
          cell.alignment = {
            vertical: 'middle',
            horizontal: colNum <= 3 || colNum === 22 ? 'left' : 'center',
            wrapText: true,
          };
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
            right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          };
        });

        const summaries = summarizeByEmployee(sheetData.rows, config.decimalPlaces);

        for (const emp of summaries) {
          const rowVals: (string | number | null)[] = [
            emp.employeeCode,
            emp.employeeName,
            emp.department,
            emp.c1Count,
            emp.c2Count,
            emp.c3Count,
            emp.hcCount,
            null, // Lễ
            null, // Phép
            null, // Ốm, VR, TS
            null, // Công lễ+ Phép
            emp.actualWorkDays,
            null, // Tổng công
            emp.nightShiftAllowanceDays,
            emp.totalOvertimeHours,
            null, // Tăng ca 150%
            null, // Tăng ca 200%
            null, // Tăng ca 270%
            null, // Tăng ca 300%
            null, // Tăng ca 390%
            emp.totalLateEarlyHours,
            emp.note || null,
          ];

          const exRow = sumWs.addRow(rowVals);
          exRow.height = 22;

          for (let col = 1; col <= 22; col++) {
            const cell = exRow.getCell(col);
            cell.font = {
              name: 'Arial',
              size: 10,
              bold: col === 12,
              color: {
                argb:
                  col === 22 && emp.missingPunchDays > 0
                    ? 'FFB45309'
                    : 'FF0F172A',
              },
            };
            cell.border = {
              top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            };

            if (col <= 3 || col === 22) {
              cell.alignment = { vertical: 'middle', horizontal: 'left' };
            } else if (col === 15 || col === 21) {
              cell.alignment = { vertical: 'middle', horizontal: 'right' };
              if (typeof cell.value === 'number') {
                cell.numFmt = numFmt;
              }
            } else {
              cell.alignment = { vertical: 'middle', horizontal: 'center' };
            }

            if (col === 12) {
              cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FFF0FDFA' },
              };
            }
          }
        }

        sumWs.autoFilter = {
          from: { row: 1, column: 1 },
          to: { row: Math.max(1, summaries.length + 1), column: 22 },
        };
      }
    }

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    triggerDownload(blob, outputFileName);
  } catch {
    // Resilient fallback via SheetJS
    const wb = XLSX.utils.book_new();
    const usedNames = new Set<string>();

    for (let idx = 0; idx < sheets.length; idx++) {
      const s = sheets[idx];
      const detailName = makeUniqueSheetName(s.sheetName, usedNames, idx + 1);
      const aoa: (string | number | null)[][] = [
        [
          'Mã nhân viên',
          'Tên nhân viên',
          'Mã bộ phận',
          'Tên bộ phận',
          'Ngày',
          'Giờ vào',
          'Giờ ra',
          'Ca làm việc',
          'Tổng giờ HC',
          'Đi muộn',
          'Về sớm',
          'Giờ tăng ca',
        ],
      ];
      for (const r of s.rows) {
        aoa.push([
          r.employeeCode,
          r.employeeName,
          r.deptCode,
          r.deptName,
          r.dateStr,
          r.checkInDisplay,
          r.checkOutDisplay,
          r.shiftColumnValue === '' ? null : r.shiftColumnValue,
          r.regularHours,
          r.lateHours,
          r.earlyLeaveHours,
          r.overtimeHours,
        ]);
      }
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      XLSX.utils.book_append_sheet(wb, ws, detailName);

      if (config.includeSummarySheet) {
        const desiredSummaryName =
          sheets.length === 1 ? 'Tổng hợp' : `Tổng hợp ${s.sheetName}`;
        const summaryName = makeUniqueSheetName(desiredSummaryName, usedNames, idx + 100);
        const summaries = summarizeByEmployee(s.rows, config.decimalPlaces);
        const sumAoa: (string | number | null)[][] = [SUMMARY_HEADERS];

        for (const emp of summaries) {
          sumAoa.push([
            emp.employeeCode,
            emp.employeeName,
            emp.department,
            emp.c1Count,
            emp.c2Count,
            emp.c3Count,
            emp.hcCount,
            null,
            null,
            null,
            null,
            emp.actualWorkDays,
            null,
            emp.nightShiftAllowanceDays,
            emp.totalOvertimeHours,
            null,
            null,
            null,
            null,
            null,
            emp.totalLateEarlyHours,
            emp.note || null,
          ]);
        }
        const sumWs = XLSX.utils.aoa_to_sheet(sumAoa);
        XLSX.utils.book_append_sheet(wb, sumWs, summaryName);
      }
    }
    XLSX.writeFile(wb, outputFileName);
  }
}
