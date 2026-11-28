import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { detectColumnMappings } from '../src/services/headerDetector.js';
import { validateColumnMappings } from '../src/services/columnMapper.js';
import { parseTimestamp } from '../src/services/timestampParser.js';
import {
  detectDuplicates,
  applyManualOverride,
  RECORD_STATUS,
} from '../src/services/duplicateDetector.js';
import {
  generateCleanWorkbookBuffer,
  generateDuplicateWorkbookBuffer,
  generateProcessingReportBuffer,
} from '../src/services/excelExporter.js';
import { parseWorkbookBuffer } from '../src/services/excelReader.js';

describe('Dynamic Header Detection (Any Column Position)', () => {
  it('detects Format A, Format B, and Format C regardless of column order', () => {
    const formatA = ['Roll Number', 'Student Name', 'Department', 'Updated Time'];
    const resA = detectColumnMappings(formatA);
    expect(resA.mappings).toMatchObject({
      rollNumber: 'Roll Number',
      studentName: 'Student Name',
      department: 'Department',
      updatedAt: 'Updated Time',
    });

    const formatB = ['Updated Time', 'Department', 'Student Name', 'University Roll Number'];
    const resB = detectColumnMappings(formatB);
    expect(resB.mappings).toMatchObject({
      rollNumber: 'University Roll Number',
      studentName: 'Student Name',
      department: 'Department',
      updatedAt: 'Updated Time',
    });

    const formatC = [
      'Student Name',
      'Mobile Number',
      'Updated Date',
      'Department',
      'University Registration Number',
    ];
    const resC = detectColumnMappings(formatC);
    expect(resC.mappings).toMatchObject({
      rollNumber: 'University Registration Number',
      studentName: 'Student Name',
      department: 'Department',
      updatedAt: 'Updated Date',
    });
  });

  it('prevents mapping one column to multiple required fields', () => {
    const validation = validateColumnMappings(
      {
        rollNumber: 'ColA',
        studentName: 'ColA',
        department: 'ColB',
        updatedAt: 'ColC',
      },
      ['ColA', 'ColB', 'ColC']
    );
    expect(validation.valid).toBe(false);
    expect(validation.duplicateColumns).toContain('ColA');
  });
});

describe('Intelligent Timestamp Processing', () => {
  it('parses Excel serial dates, ISO dates, and time-only strings accurately', () => {
    const serial = parseTimestamp(45321.5); // 2024-01-30 12:00:00 UTC
    expect(serial.valid).toBe(true);
    expect(new Date(serial.ms).getUTCFullYear()).toBe(2024);

    const iso = parseTimestamp('2025-02-14T10:30:00Z');
    expect(iso.valid).toBe(true);

    const t1 = parseTimestamp('10:00 AM');
    const t2 = parseTimestamp('12:00 PM');
    expect(t1.valid).toBe(true);
    expect(t2.valid).toBe(true);
    expect(t2.ms).toBeGreaterThan(t1.ms);
  });

  it('flags ambiguous DD/MM vs MM/DD dates in AUTO mode and resolves when preference is set', () => {
    const ambig = parseTimestamp('05/06/2025', 'AUTO');
    expect(ambig.valid).toBe(false);
    expect(ambig.ambiguous).toBe(true);

    const dmy = parseTimestamp('05/06/2025', 'DD/MM/YYYY');
    expect(dmy.valid).toBe(true);
    expect(new Date(dmy.ms).getUTCMonth()).toBe(5); // June (0-indexed)
    expect(new Date(dmy.ms).getUTCDate()).toBe(5);

    const mdy = parseTimestamp('05/06/2025', 'MM/DD/YYYY');
    expect(mdy.valid).toBe(true);
    expect(new Date(mdy.ms).getUTCMonth()).toBe(4); // May (0-indexed)
    expect(new Date(mdy.ms).getUTCDate()).toBe(6);
  });
});

describe('Duplicate Detection & Manual Override', () => {
  const mappings = {
    rollNumber: 'University Roll No',
    studentName: 'Name',
    department: 'Department',
    updatedAt: 'Updated At',
  };

  it('groups by Roll No + Department, keeps latest, separates different departments', () => {
    const rows = [
      {
        rowNumber: 2,
        data: {
          'University Roll No': '220101',
          Name: 'Rahul',
          Department: 'CSE',
          'Updated At': '10:00 AM',
          Email: 'rahul@old.edu',
        },
      },
      {
        rowNumber: 3,
        data: {
          'University Roll No': ' 220101 ',
          Name: 'Rahul Kumar',
          Department: 'cse',
          'Updated At': '12:00 PM',
          Email: 'rahul@new.edu',
        },
      },
      {
        rowNumber: 4,
        data: {
          'University Roll No': '220101',
          Name: 'Amit',
          Department: 'ECE',
          'Updated At': '11:00 AM',
          Email: 'amit@ece.edu',
        },
      },
      {
        rowNumber: 5,
        data: {
          'University Roll No': '220102',
          Name: 'Priya',
          Department: 'CSE',
          'Updated At': '09:00 AM',
          Email: 'priya@cse.edu',
        },
      },
    ];

    const result = detectDuplicates(rows, mappings, 'AUTO');
    expect(result.summary.totalRecords).toBe(4);
    expect(result.summary.uniqueStudents).toBe(3);
    expect(result.summary.duplicateGroups).toBe(1);
    expect(result.summary.recordsToKeep).toBe(3);
    expect(result.summary.recordsToRemove).toBe(1);

    expect(result.records[0].status).toBe(RECORD_STATUS.DUPLICATE);
    expect(result.records[1].status).toBe(RECORD_STATUS.LATEST_RECORD);
    expect(result.records[2].status).toBe(RECORD_STATUS.UNIQUE);
    expect(result.records[3].status).toBe(RECORD_STATUS.UNIQUE);

    // Manual override: keep row 2 instead of row 3
    const overridden = applyManualOverride(
      result.records,
      result.duplicateGroups,
      result.records[0].id,
      'KEEP'
    );
    expect(overridden.records[0].status).toBe(RECORD_STATUS.LATEST_RECORD);
    expect(overridden.records[1].status).toBe(RECORD_STATUS.DUPLICATE);
    expect(overridden.summary.recordsToKeep).toBe(3);
  });

  it('flags equal timestamps and missing timestamps for manual review', () => {
    const rows = [
      {
        rowNumber: 2,
        data: {
          'University Roll No': '220105',
          Name: 'Neha',
          Department: 'IT',
          'Updated At': '2025-03-01 10:00:00',
        },
      },
      {
        rowNumber: 3,
        data: {
          'University Roll No': '220105',
          Name: 'Neha S',
          Department: 'IT',
          'Updated At': '2025-03-01 10:00:00',
        },
      },
    ];

    const result = detectDuplicates(rows, mappings, 'AUTO');
    expect(result.summary.needsReviewRecords).toBe(2);
    expect(result.records[0].status).toBe(RECORD_STATUS.NEEDS_REVIEW);
    expect(result.records[1].status).toBe(RECORD_STATUS.NEEDS_REVIEW);
  });
});

describe('Excel Export & Round-Trip Verification', () => {
  it('generates valid Clean, Duplicate, and Report workbooks preserving original columns', async () => {
    const headers = ['Student Name', 'Mobile', 'Department', 'Roll No', 'Updated At'];
    const rows = [
      {
        rowNumber: 2,
        data: {
          'Student Name': 'Aarav',
          Mobile: '9876543210',
          Department: 'ME',
          'Roll No': '220201',
          'Updated At': '2025-01-10 09:00',
        },
      },
      {
        rowNumber: 3,
        data: {
          'Student Name': 'Aarav Sharma',
          Mobile: '9876543210',
          Department: 'ME',
          'Roll No': '220201',
          'Updated At': '2025-01-11 14:00',
        },
      },
    ];

    const mappings = {
      rollNumber: 'Roll No',
      studentName: 'Student Name',
      department: 'Department',
      updatedAt: 'Updated At',
    };

    const { records, summary } = detectDuplicates(rows, mappings, 'AUTO');
    const cleanBuf = await generateCleanWorkbookBuffer(records, headers);
    const dupBuf = await generateDuplicateWorkbookBuffer(records, headers);
    const reportBuf = await generateProcessingReportBuffer(summary, records);

    const parsedClean = parseWorkbookBuffer(cleanBuf, 'Clean_Student_Records.xlsx');
    const cleanSheet = parsedClean.sheets[parsedClean.sheetNames[0]];
    expect(cleanSheet.headers).toEqual(headers);
    expect(cleanSheet.rows).toHaveLength(1);
    expect(cleanSheet.rows[0].data['Student Name']).toBe('Aarav Sharma');
    expect(cleanSheet.rows[0].data['Mobile']).toBe('9876543210');

    const parsedDup = XLSX.read(dupBuf, { type: 'array' });
    expect(parsedDup.SheetNames).toContain('Duplicate Records');

    const parsedReport = XLSX.read(reportBuf, { type: 'array' });
    expect(parsedReport.SheetNames).toContain('Processing Summary');
  });
});

describe('Real-World Edge Cases (University vs Class Roll, Formatting & Banner Rows)', () => {
  it('always selects University Roll Number over Class Roll Number when both exist', () => {
    const headers = ['Class Roll No', 'Student Name', 'Department', 'University Roll Number', 'Updated At'];
    const detection = detectColumnMappings(headers);
    expect(detection.mappings.rollNumber).toBe('University Roll Number');
    expect(detection.details.rollNumber.status).toBe('CONFIDENT');
  });

  it('matches roll numbers with hyphens, slashes, leading zeros, and dotted departments', () => {
    const mappings = {
      rollNumber: 'University Roll No',
      studentName: 'Name',
      department: 'Department',
      updatedAt: 'Updated At',
    };
    const rows = [
      {
        rowNumber: 2,
        data: {
          'University Roll No': '22-0101',
          Name: 'Rohan Das',
          Department: 'C.S.E.',
          'Updated At': '2025-03-01 09:00',
        },
      },
      {
        rowNumber: 3,
        data: {
          'University Roll No': '0220101',
          Name: 'Rohan Das',
          Department: 'CSE',
          'Updated At': '2025-03-01 11:00',
        },
      },
    ];

    const result = detectDuplicates(rows, mappings, 'AUTO');
    expect(result.summary.duplicateGroups).toBe(1);
    expect(result.summary.recordsToKeep).toBe(1);
    expect(result.summary.recordsToRemove).toBe(1);
    expect(result.records[1].status).toBe(RECORD_STATUS.LATEST_RECORD);
  });

  it('flags same-name + same-dept students with suffix/typo roll formats for manual review', () => {
    const mappings = {
      rollNumber: 'Roll No',
      studentName: 'Name',
      department: 'Department',
      updatedAt: 'Updated At',
    };
    const rows = [
      {
        rowNumber: 2,
        data: {
          'Roll No': '22CSE12',
          Name: 'Sneha Roy',
          Department: 'CSE',
          'Updated At': '2025-03-01 09:00',
        },
      },
      {
        rowNumber: 3,
        data: {
          'Roll No': '12',
          Name: 'Sneha Roy',
          Department: 'CSE',
          'Updated At': '2025-03-01 10:00',
        },
      },
      {
        rowNumber: 4,
        data: {
          'Roll No': '22CSE99',
          Name: 'Sneha Roy',
          Department: 'CSE',
          'Updated At': '2025-03-01 10:00',
        },
      },
    ];

    const result = detectDuplicates(rows, mappings, 'AUTO');
    // Row 2 & 3 (22CSE12 vs 12) flagged for review; Row 4 (22CSE99) stays UNIQUE
    expect(result.summary.needsReviewRecords).toBe(2);
    expect(result.records[0].status).toBe(RECORD_STATUS.NEEDS_REVIEW);
    expect(result.records[1].status).toBe(RECORD_STATUS.NEEDS_REVIEW);
    expect(result.records[2].status).toBe(RECORD_STATUS.UNIQUE);
  });

  it('skips college title banner rows above the actual table headers', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['ABC Institute of Technology - Student Attendance'],
      ['Academic Year 2025-26'],
      ['University Roll No', 'Student Name', 'Department', 'Updated At'],
      ['220501', 'Kiran', 'ECE', '2025-04-01 10:00'],
    ]);
    XLSX.utils.book_append_sheet(wb, ws, 'Students');
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' });

    const parsed = parseWorkbookBuffer(buf, 'banner.xlsx');
    const sheet = parsed.sheets.Students;
    expect(sheet.headers).toEqual(['University Roll No', 'Student Name', 'Department', 'Updated At']);
    expect(sheet.rows).toHaveLength(1);
    expect(sheet.rows[0].data['Student Name']).toBe('Kiran');
  });

  it('prioritizes Registration No. as primary key when present, with Examination Roll No as backup', () => {
    const headers = [
      'Timestamp',
      'Email',
      'Class Roll No. (BTECH/CSE/23/...)',
      'Examination Roll No',
      'Registration No.',
      'Student Name',
      'Department',
    ];
    const detection = detectColumnMappings(headers);
    expect(detection.mappings.rollNumber).toBe('Registration No.');
    expect(detection.details.rollNumber.status).toBe('CONFIDENT');
    expect(detection.mappings.registrationNo).toBe('Examination Roll No');
    expect(detection.mappings.studentName).toBe('Student Name');
    expect(detection.mappings.department).toBe('Department');
    expect(detection.mappings.updatedAt).toBe('Timestamp');
  });

  it('uses Examination Roll No as primary key when Registration No. is absent', () => {
    const headers = [
      'Timestamp',
      'Class Roll No. (BTECH/CSE/23/...)',
      'Examination Roll No',
      'Student Name',
      'Department',
    ];
    const detection = detectColumnMappings(headers);
    expect(detection.mappings.rollNumber).toBe('Examination Roll No');
    expect(detection.details.rollNumber.status).toBe('CONFIDENT');
    expect(detection.mappings.registrationNo).toBe('');
  });

  it('flags duplicate students when Examination Roll No differs but optional Registration No + Dept match', () => {
    const mappings = {
      rollNumber: 'Examination Roll No',
      registrationNo: 'Registration No.',
      studentName: 'Student Name',
      department: 'Department',
      updatedAt: 'Timestamp',
    };
    const rows = [
      {
        rowNumber: 2,
        data: {
          'Examination Roll No': '2300101',
          'Registration No.': 'REG-2023-889',
          'Student Name': 'Ankit Kumar',
          Department: 'CSE',
          Timestamp: '2026-04-01 10:00',
        },
      },
      {
        rowNumber: 3,
        data: {
          'Examination Roll No': '2300199', // typo in exam roll
          'Registration No.': 'REG-2023-889',
          'Student Name': 'Ankit Kumar',
          Department: 'CSE',
          Timestamp: '2026-04-01 12:00',
        },
      },
    ];

    const result = detectDuplicates(rows, mappings, 'AUTO');
    expect(result.summary.needsReviewRecords).toBe(2);
    expect(result.records[0].status).toBe(RECORD_STATUS.NEEDS_REVIEW);
    expect(result.records[1].status).toBe(RECORD_STATUS.NEEDS_REVIEW);
  });
});
