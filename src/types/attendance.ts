export enum ShiftCode {
  HC = 'HC',
  C1 = 'C1',
  C2 = 'C2',
  C3 = 'C3',
}

export enum AttendanceStatus {
  NORMAL = 'normal',
  ABSENT = 'absent',
  MISSING_PUNCH = 'missing_punch',
}

export interface ShiftDefinition {
  code: ShiftCode;
  label: string;
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM" (if <= startTime, treated as next day)
  overtimeThresholdHours: number; // 9 for HC, 8 for C1, C2, C3
  isOvernight: boolean;
}

export interface CalculationConfig {
  shifts: Record<ShiftCode, ShiftDefinition>;
  decimalPlaces: number; // -1 for raw unrounded decimal, or 2 / 3 / 4
  includeSummarySheet: boolean;
}

export interface RawAttendanceRow {
  id: string;
  rowIndex: number;
  employeeCode: string;
  employeeName: string;
  deptCode: string;
  deptName: string;
  dateStr: string;
  checkInDisplay: string;
  checkOutDisplay: string;
  checkInSeconds: number | null;
  checkOutSeconds: number | null;
  manualShift?: ShiftCode | null;
}

export interface ComputedAttendanceRow extends RawAttendanceRow {
  status: AttendanceStatus;
  assignedShift: ShiftCode | null;
  shiftColumnValue: string;       // Col H: 'HC' | 'C1' | 'C2' | 'C3' | 'Quên chấm' | ''
  regularHours: number | null;    // Col I: Tổng giờ HC = Giờ ra - Giờ vào
  lateHours: number | null;       // Col J: Đi muộn (decimal hours)
  earlyLeaveHours: number | null; // Col K: Về sớm (decimal hours)
  overtimeHours: number | null;   // Col L: Giờ tăng ca = max(0, Tổng giờ HC - 9) for HC, max(0, Tổng giờ HC - 8) for C1/C2/C3
}

export interface SheetRawData {
  sheetName: string;
  rows: RawAttendanceRow[];
}

export interface ProcessedSheet {
  sheetName: string;
  rows: ComputedAttendanceRow[];
  stats: {
    totalRows: number;
    presentRows: number;
    absentRows: number;
    missingPunchRows: number;
    lateCount: number;
    earlyLeaveCount: number;
    overtimeCount: number;
    totalRegularHours: number;
    totalOvertimeHours: number;
    shiftCounts: Record<ShiftCode, number>;
  };
}

export interface EmployeeSummary {
  employeeCode: string;
  employeeName: string;
  department: string;
  c1Count: number;
  c2Count: number;
  c3Count: number;
  hcCount: number;
  actualWorkDays: number;          // C1 + C2 + C3 + HC
  nightShiftAllowanceDays: number; // = C3
  totalOvertimeHours: number;      // Sum of Giờ tăng ca
  totalLateEarlyHours: number;     // Sum of (Đi muộn + Về sớm) in hours
  missingPunchDays: number;
  note: string;                    // Ghi chú (e.g. Quên chấm count & dates)
}
