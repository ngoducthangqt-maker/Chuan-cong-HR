import * as XLSX from 'xlsx';
import {
  AttendanceStatus,
  CalculationConfig,
  ComputedAttendanceRow,
  EmployeeSummary,
  ProcessedSheet,
  RawAttendanceRow,
  SheetRawData,
  ShiftCode,
  ShiftDefinition,
} from '../types/attendance';

export const DEFAULT_CALCULATION_CONFIG: CalculationConfig = {
  shifts: {
    [ShiftCode.HC]: {
      code: ShiftCode.HC,
      label: 'Ca Hành chính (HC)',
      startTime: '08:00',
      endTime: '17:00',
      overtimeThresholdHours: 9,
      isOvernight: false,
    },
    [ShiftCode.C1]: {
      code: ShiftCode.C1,
      label: 'Ca 1 (Sáng)',
      startTime: '06:00',
      endTime: '14:00',
      overtimeThresholdHours: 8,
      isOvernight: false,
    },
    [ShiftCode.C2]: {
      code: ShiftCode.C2,
      label: 'Ca 2 (Chiều)',
      startTime: '14:00',
      endTime: '22:00',
      overtimeThresholdHours: 8,
      isOvernight: false,
    },
    [ShiftCode.C3]: {
      code: ShiftCode.C3,
      label: 'Ca 3 (Đêm)',
      startTime: '22:00',
      endTime: '06:00',
      overtimeThresholdHours: 8,
      isOvernight: true,
    },
  },
  decimalPlaces: -1, // Keep exact precision (rounded to 6 decimals to avoid float drift), format cleanly as 2 decimals
  includeSummarySheet: true,
};

function normalizeViText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

export function timeStringToSeconds(hhmm: string): number {
  const parts = hhmm.trim().split(':');
  const h = parseInt(parts[0] || '0', 10) || 0;
  const m = parseInt(parts[1] || '0', 10) || 0;
  const s = parseInt(parts[2] || '0', 10) || 0;
  return ((h * 3600 + m * 60 + s) % 86400 + 86400) % 86400;
}

export function secondsToDisplayTime(totalSeconds: number, forceSeconds = false): string {
  const normalized = ((Math.round(totalSeconds) % 86400) + 86400) % 86400;
  const h = Math.floor(normalized / 3600);
  const m = Math.floor((normalized % 3600) / 60);
  const s = normalized % 60;
  const hh = String(h).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  if (s > 0 || forceSeconds) {
    return `${hh}:${mm}:${String(s).padStart(2, '0')}`;
  }
  return `${hh}:${mm}`;
}

export function parseTimeValue(cell: XLSX.CellObject | undefined): {
  seconds: number | null;
  display: string;
} {
  if (!cell || cell.v === undefined || cell.v === null) {
    return { seconds: null, display: '' };
  }

  if (cell.t === 'n' && typeof cell.v === 'number') {
    if (Number.isNaN(cell.v)) return { seconds: null, display: '' };
    const fraction = ((cell.v % 1) + 1) % 1;
    const totalSec = Math.round(fraction * 86400) % 86400;
    return {
      seconds: totalSec,
      display: secondsToDisplayTime(totalSec),
    };
  }

  if (cell.v instanceof Date && !Number.isNaN(cell.v.getTime())) {
    const totalSec =
      cell.v.getHours() * 3600 + cell.v.getMinutes() * 60 + cell.v.getSeconds();
    return {
      seconds: totalSec,
      display: secondsToDisplayTime(totalSec),
    };
  }

  const rawStr = String(cell.w ?? cell.v ?? '').trim();
  if (!rawStr || rawStr === '-' || rawStr === '--' || rawStr === '--:--') {
    return { seconds: null, display: '' };
  }

  const timeRegex =
    /^(\d{1,2})\s*[:hH]\s*(\d{1,2})(?:\s*[:mM]\s*(\d{1,2}))?\s*(AM|PM|SA|CH)?$/i;
  const match = rawStr.match(timeRegex);
  if (match) {
    let h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const s = match[3] ? parseInt(match[3], 10) : 0;
    const meridiem = match[4]?.toUpperCase();

    if (meridiem === 'PM' || meridiem === 'CH') {
      if (h < 12) h += 12;
    } else if (meridiem === 'AM' || meridiem === 'SA') {
      if (h === 12) h = 0;
    }

    if (h >= 0 && h < 24 && m >= 0 && m < 60 && s >= 0 && s < 60) {
      const totalSec = h * 3600 + m * 60 + s;
      return {
        seconds: totalSec,
        display: secondsToDisplayTime(totalSec),
      };
    }
  }

  // Fallback if numeric string fraction like "0.333333"
  const asNum = Number(rawStr.replace(',', '.'));
  if (!Number.isNaN(asNum) && asNum >= 0 && asNum < 1 && rawStr.includes('.')) {
    const totalSec = Math.round(asNum * 86400) % 86400;
    return {
      seconds: totalSec,
      display: secondsToDisplayTime(totalSec),
    };
  }

  return { seconds: null, display: '' };
}

function parseDateCell(cell: XLSX.CellObject | undefined): string {
  if (!cell || cell.v === undefined || cell.v === null) return '';

  if (cell.t === 'n' && typeof cell.v === 'number' && cell.v > 1000) {
    const parsed = XLSX.SSF.parse_date_code(cell.v);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${String(parsed.d).padStart(2, '0')}/${String(parsed.m).padStart(2, '0')}/${parsed.y}`;
    }
  }

  if (cell.v instanceof Date && !Number.isNaN(cell.v.getTime())) {
    const d = String(cell.v.getDate()).padStart(2, '0');
    const m = String(cell.v.getMonth() + 1).padStart(2, '0');
    const y = cell.v.getFullYear();
    return `${d}/${m}/${y}`;
  }

  return String(cell.w ?? cell.v ?? '').trim();
}

function normalizeSheetDateStrings(rows: RawAttendanceRow[]): void {
  // Detect if string dates in sheet follow US M/D/YYYY (e.g. 1/2/2026 .. 1/31/2026)
  let hasSecondPartOver12 = false;
  let allFirstPartUnderOrEqual12 = true;
  let slashDateCount = 0;

  for (const r of rows) {
    const m = r.dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) {
      slashDateCount++;
      const p1 = parseInt(m[1], 10);
      const p2 = parseInt(m[2], 10);
      if (p1 > 12) allFirstPartUnderOrEqual12 = false;
      if (p2 > 12) hasSecondPartOver12 = true;
    }
  }

  if (slashDateCount > 0 && hasSecondPartOver12 && allFirstPartUnderOrEqual12) {
    for (const r of rows) {
      const m = r.dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) {
        const month = m[1].padStart(2, '0');
        const day = m[2].padStart(2, '0');
        r.dateStr = `${day}/${month}/${m[3]}`;
      }
    }
  } else {
    for (const r of rows) {
      const m = r.dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (m) {
        r.dateStr = `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}`;
      }
    }
  }
}

function getCellText(ws: XLSX.WorkSheet, r: number, c: number): string {
  const addr = XLSX.utils.encode_cell({ r, c });
  const cell = ws[addr];
  if (!cell || cell.v === undefined || cell.v === null) return '';
  return String(cell.w ?? cell.v).trim();
}

function findHeaderRowIndex(ws: XLSX.WorkSheet, maxRow: number): number {
  const searchLimit = Math.min(maxRow, 30);
  const headerKeywords = [
    'ma nhan vien',
    'ma nv',
    'ten nhan vien',
    'ho va ten',
    'ho ten',
    'ma bo phan',
    'ten bo phan',
    'ngay',
    'gio vao',
    'gio ra',
  ];

  let bestRow = 0;
  let bestScore = 0;

  for (let r = 0; r <= searchLimit; r++) {
    let score = 0;
    for (let c = 0; c < 10; c++) {
      const normalized = normalizeViText(getCellText(ws, r, c));
      if (!normalized) continue;
      if (headerKeywords.some((kw) => normalized.includes(kw))) {
        score++;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestRow = r;
    }
  }

  return bestScore >= 2 ? bestRow : 0;
}

export function extractSheetRawData(ws: XLSX.WorkSheet, sheetName: string): SheetRawData {
  const ref = ws['!ref'];
  if (!ref) return { sheetName, rows: [] };

  const range = XLSX.utils.decode_range(ref);
  const headerRow = findHeaderRowIndex(ws, range.e.r);
  const rows: RawAttendanceRow[] = [];

  for (let r = headerRow + 1; r <= range.e.r; r++) {
    const employeeCode = getCellText(ws, r, 0);
    const employeeName = getCellText(ws, r, 1);
    const deptCode = getCellText(ws, r, 2);
    const deptName = getCellText(ws, r, 3);
    const dateCell = ws[XLSX.utils.encode_cell({ r, c: 4 })];
    const inCell = ws[XLSX.utils.encode_cell({ r, c: 5 })];
    const outCell = ws[XLSX.utils.encode_cell({ r, c: 6 })];

    const dateStr = parseDateCell(dateCell);
    const parsedIn = parseTimeValue(inCell);
    const parsedOut = parseTimeValue(outCell);

    // Skip completely empty rows across A..G
    if (
      !employeeCode &&
      !employeeName &&
      !deptCode &&
      !deptName &&
      !dateStr &&
      parsedIn.seconds === null &&
      parsedOut.seconds === null
    ) {
      continue;
    }

    rows.push({
      id: `${sheetName}-${r}`,
      rowIndex: rows.length + 1,
      employeeCode,
      employeeName,
      deptCode,
      deptName,
      dateStr,
      checkInDisplay: parsedIn.display,
      checkOutDisplay: parsedOut.display,
      checkInSeconds: parsedIn.seconds,
      checkOutSeconds: parsedOut.seconds,
      manualShift: null,
    });
  }

  normalizeSheetDateStrings(rows);
  return { sheetName, rows };
}

export function parseWorkbookBuffer(buffer: ArrayBuffer): SheetRawData[] {
  const wb = XLSX.read(buffer, { type: 'array', cellDates: false });
  const result: SheetRawData[] = [];

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    if (!ws) continue;
    const extracted = extractSheetRawData(ws, sheetName);
    if (extracted.rows.length > 0) {
      result.push(extracted);
    }
  }

  return result;
}

export function parseCsvString(csvText: string, defaultSheetName = 'Tháng 01-2026'): SheetRawData[] {
  const wb = XLSX.read(csvText, { type: 'string', raw: true });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return [];
  const extracted = extractSheetRawData(wb.Sheets[firstSheetName], defaultSheetName);
  return extracted.rows.length > 0 ? [extracted] : [];
}

function alignShiftTimeline(
  checkInSec: number,
  checkOutSec: number,
  shift: ShiftDefinition
): {
  startSec: number;
  shiftEndTimeline: number;
  alignedIn: number;
  alignedOut: number;
  rawSpanSec: number;
  score: number;
} {
  const startSec = timeStringToSeconds(shift.startTime);
  const endSecRaw = timeStringToSeconds(shift.endTime);
  const shiftEndTimeline = endSecRaw <= startSec ? endSecRaw + 86400 : endSecRaw;

  // Signed circular difference in [-43200, +43200) seconds (-12h to +12h)
  const deltaIn = (((checkInSec - startSec + 43200) % 86400) + 86400) % 86400 - 43200;
  const alignedIn = startSec + deltaIn;

  const rawSpanSec =
    checkOutSec >= checkInSec
      ? checkOutSec - checkInSec
      : checkOutSec + 86400 - checkInSec;

  const alignedOut = alignedIn + rawSpanSec;

  // Score calculation combining check-in proximity and check-out fit
  // Arriving more than 90m early is penalized slightly higher than normal early arrival
  const absDeltaIn = Math.abs(deltaIn);
  const inPenalty = deltaIn < -5400 ? absDeltaIn * 1.45 : absDeltaIn * 1.0;

  const outDelta = alignedOut - shiftEndTimeline;
  // Overtime (outDelta >= 0) is common in factories so weight is light (0.25);
  // Early leave (outDelta < 0) has moderate weight (0.65) to disambiguate C1 (6h-14h) vs HC (8h-17h)
  const outPenalty = outDelta >= 0 ? outDelta * 0.25 : Math.abs(outDelta) * 0.65;

  return {
    startSec,
    shiftEndTimeline,
    alignedIn,
    alignedOut,
    rawSpanSec,
    score: inPenalty + outPenalty,
  };
}

function formatPrecision(val: number, decimalPlaces: number): number {
  if (val <= 0) return 0;
  if (decimalPlaces >= 0) {
    const factor = Math.pow(10, decimalPlaces);
    return Math.round(val * factor) / factor;
  }
  // Keep 6 decimal places so Excel SUMs are exact without IEEE-754 noise
  return Math.round(val * 1_000_000) / 1_000_000;
}

export function computeAttendanceRow(
  raw: RawAttendanceRow,
  config: CalculationConfig
): ComputedAttendanceRow {
  const hasIn = raw.checkInSeconds !== null;
  const hasOut = raw.checkOutSeconds !== null;

  // Case 1: Absent (both empty) -> leave H..L empty
  if (!hasIn && !hasOut) {
    return {
      ...raw,
      status: AttendanceStatus.ABSENT,
      assignedShift: null,
      shiftColumnValue: '',
      regularHours: null,
      lateHours: null,
      earlyLeaveHours: null,
      overtimeHours: null,
    };
  }

  // Case 2: Missing 1 punch -> mark "Quên chấm" in Col H, leave I..L empty
  if (!hasIn || !hasOut) {
    return {
      ...raw,
      status: AttendanceStatus.MISSING_PUNCH,
      assignedShift: null,
      shiftColumnValue: 'Quên chấm',
      regularHours: null,
      lateHours: null,
      earlyLeaveHours: null,
      overtimeHours: null,
    };
  }

  const checkInSec = raw.checkInSeconds!;
  const checkOutSec = raw.checkOutSeconds!;

  const shiftOrder: ShiftCode[] = [
    ShiftCode.HC,
    ShiftCode.C1,
    ShiftCode.C2,
    ShiftCode.C3,
  ];

  let chosenCode: ShiftCode = ShiftCode.HC;
  let bestTimeline = alignShiftTimeline(
    checkInSec,
    checkOutSec,
    config.shifts[ShiftCode.HC]
  );

  if (raw.manualShift && config.shifts[raw.manualShift]) {
    chosenCode = raw.manualShift;
    bestTimeline = alignShiftTimeline(
      checkInSec,
      checkOutSec,
      config.shifts[chosenCode]
    );
  } else {
    for (const code of shiftOrder) {
      const candidate = alignShiftTimeline(
        checkInSec,
        checkOutSec,
        config.shifts[code]
      );
      if (candidate.score < bestTimeline.score) {
        bestTimeline = candidate;
        chosenCode = code;
      }
    }
  }

  const shiftDef = config.shifts[chosenCode];
  // Cột I (Tổng giờ HC) = Giờ ra - Giờ vào
  const totalHcHoursRaw = Math.max(0, bestTimeline.rawSpanSec / 3600);

  // Cột L (Giờ tăng ca): HC lấy phần dư (Tổng giờ HC - 9), C1/C2/C3 lấy phần dư (Tổng giờ HC - 8)
  const overtimeRaw = Math.max(0, totalHcHoursRaw - shiftDef.overtimeThresholdHours);

  const lateSec = Math.max(0, bestTimeline.alignedIn - bestTimeline.startSec);
  const earlySec = Math.max(0, bestTimeline.shiftEndTimeline - bestTimeline.alignedOut);

  const regularHours = formatPrecision(totalHcHoursRaw, config.decimalPlaces);
  const lateHours = formatPrecision(lateSec / 3600, config.decimalPlaces);
  const earlyLeaveHours = formatPrecision(earlySec / 3600, config.decimalPlaces);
  const overtimeHours = formatPrecision(overtimeRaw, config.decimalPlaces);

  return {
    ...raw,
    status: AttendanceStatus.NORMAL,
    assignedShift: chosenCode,
    shiftColumnValue: chosenCode,
    regularHours,
    lateHours,
    earlyLeaveHours,
    overtimeHours,
  };
}

export function processSheet(
  sheet: SheetRawData,
  config: CalculationConfig
): ProcessedSheet {
  const computedRows = sheet.rows.map((r) => computeAttendanceRow(r, config));

  let presentRows = 0;
  let absentRows = 0;
  let missingPunchRows = 0;
  let lateCount = 0;
  let earlyLeaveCount = 0;
  let overtimeCount = 0;
  let totalRegularHours = 0;
  let totalOvertimeHours = 0;

  const shiftCounts: Record<ShiftCode, number> = {
    [ShiftCode.HC]: 0,
    [ShiftCode.C1]: 0,
    [ShiftCode.C2]: 0,
    [ShiftCode.C3]: 0,
  };

  for (const r of computedRows) {
    if (r.status === AttendanceStatus.ABSENT) {
      absentRows++;
    } else if (r.status === AttendanceStatus.MISSING_PUNCH) {
      missingPunchRows++;
    } else {
      presentRows++;
      if (r.assignedShift) {
        shiftCounts[r.assignedShift]++;
      }
      if ((r.lateHours ?? 0) > 0) lateCount++;
      if ((r.earlyLeaveHours ?? 0) > 0) earlyLeaveCount++;
      if ((r.overtimeHours ?? 0) > 0) {
        overtimeCount++;
      }
      totalRegularHours += r.regularHours ?? 0;
      totalOvertimeHours += r.overtimeHours ?? 0;
    }
  }

  return {
    sheetName: sheet.sheetName,
    rows: computedRows,
    stats: {
      totalRows: computedRows.length,
      presentRows,
      absentRows,
      missingPunchRows,
      lateCount,
      earlyLeaveCount,
      overtimeCount,
      totalRegularHours,
      totalOvertimeHours,
      shiftCounts,
    },
  };
}

export function summarizeByEmployee(
  rows: ComputedAttendanceRow[],
  decimalPlaces = -1
): EmployeeSummary[] {
  const map = new Map<
    string,
    {
      summary: EmployeeSummary;
      missingDates: string[];
    }
  >();

  for (const r of rows) {
    const key = r.employeeCode || r.employeeName;
    if (!key) continue;

    let entry = map.get(key);
    if (!entry) {
      entry = {
        summary: {
          employeeCode: r.employeeCode,
          employeeName: r.employeeName,
          department: r.deptName || r.deptCode || '',
          c1Count: 0,
          c2Count: 0,
          c3Count: 0,
          hcCount: 0,
          actualWorkDays: 0,
          nightShiftAllowanceDays: 0,
          totalOvertimeHours: 0,
          totalLateEarlyHours: 0,
          missingPunchDays: 0,
          note: '',
        },
        missingDates: [],
      };
      map.set(key, entry);
    }

    // Update department if earlier row had empty dept
    if (!entry.summary.department && (r.deptName || r.deptCode)) {
      entry.summary.department = r.deptName || r.deptCode;
    }

    if (r.status === AttendanceStatus.MISSING_PUNCH) {
      entry.summary.missingPunchDays++;
      if (r.dateStr) {
        entry.missingDates.push(r.dateStr);
      }
    } else if (r.status === AttendanceStatus.NORMAL) {
      if (r.assignedShift === ShiftCode.C1) entry.summary.c1Count++;
      else if (r.assignedShift === ShiftCode.C2) entry.summary.c2Count++;
      else if (r.assignedShift === ShiftCode.C3) entry.summary.c3Count++;
      else if (r.assignedShift === ShiftCode.HC) entry.summary.hcCount++;

      entry.summary.totalOvertimeHours += r.overtimeHours ?? 0;
      entry.summary.totalLateEarlyHours +=
        (r.lateHours ?? 0) + (r.earlyLeaveHours ?? 0);
    }
  }

  const results: EmployeeSummary[] = [];
  for (const { summary, missingDates } of map.values()) {
    summary.actualWorkDays =
      summary.c1Count + summary.c2Count + summary.c3Count + summary.hcCount;
    summary.nightShiftAllowanceDays = summary.c3Count;
    summary.totalOvertimeHours = formatPrecision(
      summary.totalOvertimeHours,
      decimalPlaces
    );
    summary.totalLateEarlyHours = formatPrecision(
      summary.totalLateEarlyHours,
      decimalPlaces
    );

    if (summary.missingPunchDays > 0) {
      const previewDates = missingDates.slice(0, 4).join(', ');
      const suffix =
        missingDates.length > 4
          ? ` (${previewDates}, ...)`
          : previewDates
          ? ` (${previewDates})`
          : '';
      summary.note = `Quên chấm ${summary.missingPunchDays} lần${suffix}`;
    }

    results.push(summary);
  }

  return results;
}

export function createMultiShiftSampleSheets(): SheetRawData[] {
  const makeRow = (
    sheetName: string,
    idx: number,
    code: string,
    name: string,
    deptCode: string,
    deptName: string,
    dateStr: string,
    inTime: string,
    outTime: string
  ): RawAttendanceRow => ({
    id: `${sheetName}-${idx}`,
    rowIndex: idx,
    employeeCode: code,
    employeeName: name,
    deptCode,
    deptName,
    dateStr,
    checkInDisplay: inTime,
    checkOutDisplay: outTime,
    checkInSeconds: inTime ? timeStringToSeconds(inTime) : null,
    checkOutSeconds: outTime ? timeStringToSeconds(outTime) : null,
    manualShift: null,
  });

  const s1 = 'Tháng 01-2026';
  const s2 = 'Tháng 02-2026';

  return [
    {
      sheetName: s1,
      rows: [
        makeRow(s1, 1, 'NM003', 'Nguyễn Văn Tuyên', 'QLSX', 'Quản lý sản xuất', '02/01/2026', '07:54', '17:30'),
        makeRow(s1, 2, 'NM004', 'Trần Đức Long', 'KHSX', 'Kế hoạch SX', '02/01/2026', '08:15', '17:02'),
        makeRow(s1, 3, 'NM043', 'Nguyễn Đức Mạnh', 'CD', 'Cắt dán', '02/01/2026', '05:55', '15:30'),
        makeRow(s1, 4, 'NM050', 'Đinh Văn Hải', 'IV', 'In vải', '02/01/2026', '06:12', '14:05'),
        makeRow(s1, 5, 'NM006', 'Nguyễn Ngọc Hải', 'KHSX', 'Kế hoạch SX', '02/01/2026', '13:52', '21:05'),
        makeRow(s1, 6, 'NM129', 'Nguyễn Thị Hảo', 'TM', 'Tổ may', '02/01/2026', '13:56', '23:30'),
        makeRow(s1, 7, 'NM124', 'Nguyễn Duy Bắc', 'CDIEN', 'Cơ điện', '02/01/2026', '21:52', '06:08'),
        makeRow(s1, 8, 'NM126', 'Đào Tiến Dũng', 'CDIEN', 'Cơ điện', '02/01/2026', '21:55', '08:30'),
        makeRow(s1, 9, 'NM128', 'Đào Duy Bình', 'CDIEN', 'Cơ điện', '02/01/2026', '22:18', '06:02'),
        makeRow(s1, 10, 'NM029', 'Nguyễn Thị Hồng Hảo', 'HCNS', 'Hành chính nhân sự', '02/01/2026', '07:58', ''),
        makeRow(s1, 11, 'NM005', 'Đào Văn Tuyển', 'QLSX', 'Quản lý sản xuất', '02/01/2026', '', ''),
      ],
    },
    {
      sheetName: s2,
      rows: [
        makeRow(s2, 1, 'NM003', 'Nguyễn Văn Tuyên', 'QLSX', 'Quản lý sản xuất', '02/02/2026', '07:58', '18:30'),
        makeRow(s2, 2, 'NM043', 'Nguyễn Đức Mạnh', 'CD', 'Cắt dán', '02/02/2026', '05:58', '16:00'),
        makeRow(s2, 3, 'NM129', 'Nguyễn Thị Hảo', 'TM', 'Tổ may', '02/02/2026', '14:00', '23:15'),
        makeRow(s2, 4, 'NM124', 'Nguyễn Duy Bắc', 'CDIEN', 'Cơ điện', '02/02/2026', '21:50', '07:45'),
        makeRow(s2, 5, 'NM255', 'Ngô Đức Thắng', 'KHO', 'Trưởng kho', '02/02/2026', '07:55', '17:06'),
      ],
    },
  ];
}
