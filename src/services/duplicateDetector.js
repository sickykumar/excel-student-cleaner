import { normalizeRollNumber, normalizeDepartment, normalizeName, isEmptyValue } from '../utils/validators.js';
import { parseTimestamp } from './timestampParser.js';

export const RECORD_STATUS = {
  UNIQUE: 'UNIQUE',
  LATEST_RECORD: 'LATEST_RECORD',
  DUPLICATE: 'DUPLICATE',
  NEEDS_REVIEW: 'NEEDS_REVIEW',
  INVALID_DATA: 'INVALID_DATA',
};

/**
 * Run Map-based duplicate detection on parsed rows.
 *
 * Composite key: Normalized Roll Number + Normalized Department.
 * Preserves all original columns, row numbers, and cell values.
 *
 * @param {Array<{ rowNumber: number, data: Record<string, any>, sourceFile?: string, sourceSheet?: string }>} rows
 * @param {{ rollNumber: string, studentName: string, department: string, updatedAt: string }} mappings
 * @param {'AUTO' | 'DD/MM/YYYY' | 'MM/DD/YYYY'} dateFormatPreference
 */
export function detectDuplicates(rows, mappings, dateFormatPreference = 'AUTO') {
  const groupsMap = new Map();
  const processedRecords = [];
  let groupCounter = 0;

  // Step 1: Parse & normalize each record
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const data = row.data || row;
    const rowNumber = row.rowNumber ?? i + 2; // Excel 1-indexed + header row

    const rawRoll = data[mappings.rollNumber];
    const rawReg = mappings.registrationNo ? data[mappings.registrationNo] : '';
    const rawName = data[mappings.studentName];
    const rawDept = data[mappings.department];
    const rawUpdated = data[mappings.updatedAt];

    const normRoll = normalizeRollNumber(rawRoll);
    const normReg = normalizeRollNumber(rawReg);
    const normDept = normalizeDepartment(rawDept);
    const primaryId = normRoll || (normReg ? `REG_${normReg}` : '');
    const timestampInfo = parseTimestamp(rawUpdated, dateFormatPreference);

    const record = {
      id: `rec_${rowNumber}_${i}`,
      rowNumber,
      sourceFile: row.sourceFile || null,
      sourceSheet: row.sourceSheet || null,
      originalData: data,
      rollNumber: isEmptyValue(rawRoll) ? '' : String(rawRoll).trim(),
      normalizedRoll: normRoll,
      registrationNo: isEmptyValue(rawReg) ? '' : String(rawReg).trim(),
      normalizedReg: normReg,
      studentName: isEmptyValue(rawName) ? '' : String(rawName).trim(),
      department: isEmptyValue(rawDept) ? '' : String(rawDept).trim(),
      normalizedDept: normDept,
      rawTimestamp: rawUpdated,
      timestamp: timestampInfo,
      compositeKey: primaryId && normDept ? `${primaryId}:::${normDept}` : null,
      duplicateGroupId: null,
      autoStatus: null,
      status: null,
      reviewReason: null,
      latestRecordRowNumber: null,
      manualAction: null, // 'KEEP' | 'REMOVE' | null
    };

    if (!primaryId || !normDept) {
      record.autoStatus = RECORD_STATUS.INVALID_DATA;
      record.status = RECORD_STATUS.INVALID_DATA;
      record.reviewReason = !primaryId && !normDept
        ? 'Missing Roll Number / Registration No and Department'
        : !primaryId
          ? 'Missing University / Examination Roll Number'
          : 'Missing Department';
      processedRecords.push(record);
      continue;
    }

    if (!groupsMap.has(record.compositeKey)) {
      groupsMap.set(record.compositeKey, []);
    }
    groupsMap.get(record.compositeKey).push(record);
    processedRecords.push(record);
  }

  // Step 2: Classify each composite-key group
  const duplicateGroups = [];

  for (const [compositeKey, groupRecords] of groupsMap.entries()) {
    if (groupRecords.length === 1) {
      const rec = groupRecords[0];
      rec.autoStatus = RECORD_STATUS.UNIQUE;
      rec.status = RECORD_STATUS.UNIQUE;
      if (!rec.timestamp.valid) {
        rec.reviewReason = rec.timestamp.reason;
      }
      continue;
    }

    groupCounter++;
    const groupId = `GRP-${String(groupCounter).padStart(4, '0')}`;

    // Check if any record in the group has missing/invalid/ambiguous timestamp
    const invalidTsRecords = groupRecords.filter((r) => !r.timestamp.valid);
    const hasInvalidTimestamp = invalidTsRecords.length > 0;

    // Check if all timestamps are time-only vs full date-time mix
    const timeOnlyCount = groupRecords.filter((r) => r.timestamp.valid && r.timestamp.isTimeOnly).length;
    const mixedTimeOnly = timeOnlyCount > 0 && timeOnlyCount < groupRecords.length;

    if (hasInvalidTimestamp || mixedTimeOnly) {
      const reason = mixedTimeOnly
        ? 'Mixed time-only and full date-time values in group'
        : `Cannot determine latest record reliably: ${invalidTsRecords[0].timestamp.reason}`;

      for (const rec of groupRecords) {
        rec.duplicateGroupId = groupId;
        rec.autoStatus = RECORD_STATUS.NEEDS_REVIEW;
        rec.status = RECORD_STATUS.NEEDS_REVIEW;
        rec.reviewReason = rec.timestamp.valid ? reason : rec.timestamp.reason;
      }

      duplicateGroups.push({
        groupId,
        compositeKey,
        rollNumber: groupRecords[0].rollNumber,
        department: groupRecords[0].department,
        records: groupRecords,
        needsReview: true,
        reason,
        differences: computeGroupDifferences(groupRecords),
      });
      continue;
    }

    // All timestamps are valid: find maximum timestamp
    let maxMs = -Infinity;
    for (const rec of groupRecords) {
      if (rec.timestamp.ms > maxMs) {
        maxMs = rec.timestamp.ms;
      }
    }

    const latestTies = groupRecords.filter((r) => r.timestamp.ms === maxMs);

    if (latestTies.length > 1) {
      // Equal latest timestamps -> send group to manual review
      const reason = `Multiple records share the exact same latest timestamp (${latestTies.length} tied)`;
      for (const rec of groupRecords) {
        rec.duplicateGroupId = groupId;
        rec.autoStatus = RECORD_STATUS.NEEDS_REVIEW;
        rec.status = RECORD_STATUS.NEEDS_REVIEW;
        rec.reviewReason = reason;
      }

      duplicateGroups.push({
        groupId,
        compositeKey,
        rollNumber: groupRecords[0].rollNumber,
        department: groupRecords[0].department,
        records: groupRecords,
        needsReview: true,
        reason,
        differences: computeGroupDifferences(groupRecords),
      });
      continue;
    }

    // Clear winner
    const winner = latestTies[0];
    for (const rec of groupRecords) {
      rec.duplicateGroupId = groupId;
      rec.latestRecordRowNumber = winner.rowNumber;
      if (rec === winner) {
        rec.autoStatus = RECORD_STATUS.LATEST_RECORD;
        rec.status = RECORD_STATUS.LATEST_RECORD;
      } else {
        rec.autoStatus = RECORD_STATUS.DUPLICATE;
        rec.status = RECORD_STATUS.DUPLICATE;
        rec.reviewReason = `Older than Row #${winner.rowNumber}`;
      }
    }

    duplicateGroups.push({
      groupId,
      compositeKey,
      rollNumber: groupRecords[0].rollNumber,
      department: groupRecords[0].department,
      records: groupRecords,
      needsReview: false,
      winnerRowNumber: winner.rowNumber,
      reason: null,
      differences: computeGroupDifferences(groupRecords),
    });
  }

  // Step 3a: Cross-check remaining UNIQUE records by optional Registration No + Department
  // Catches duplicates where Examination/University Roll No had a typo or differed.
  if (mappings.registrationNo) {
    const uniqueByRegDept = new Map();
    for (const rec of processedRecords) {
      if (rec.status !== RECORD_STATUS.UNIQUE) continue;
      if (!rec.normalizedReg || !rec.normalizedDept) continue;
      const regKey = `${rec.normalizedReg}:::${rec.normalizedDept}`;
      if (!uniqueByRegDept.has(regKey)) uniqueByRegDept.set(regKey, []);
      uniqueByRegDept.get(regKey).push(rec);
    }

    for (const [, regGroup] of uniqueByRegDept.entries()) {
      if (regGroup.length < 2) continue;
      groupCounter++;
      const groupId = `GRP-${String(groupCounter).padStart(4, '0')}`;
      const reason = 'Same Registration Number & Department, but Roll Numbers differ';
      for (const rec of regGroup) {
        rec.duplicateGroupId = groupId;
        rec.autoStatus = RECORD_STATUS.NEEDS_REVIEW;
        rec.status = RECORD_STATUS.NEEDS_REVIEW;
        rec.reviewReason = reason;
      }
      duplicateGroups.push({
        groupId,
        compositeKey: regGroup[0].compositeKey,
        rollNumber: regGroup.map((r) => r.rollNumber || r.registrationNo).join(' / '),
        department: regGroup[0].department,
        records: regGroup,
        needsReview: true,
        reason,
        differences: computeGroupDifferences(regGroup),
      });
    }
  }

  // Step 3b: Secondary check for remaining UNIQUE records that share exact Name + Department
  // AND have similar/suffix/typo Roll Numbers (e.g. "22CSE12" vs "12" or "220101" vs "2201O1").
  // Flagged as NEEDS_REVIEW so nothing is ever silently removed.
  const uniqueByNameDept = new Map();
  for (const rec of processedRecords) {
    if (rec.status !== RECORD_STATUS.UNIQUE) continue;
    const normName = normalizeName(rec.studentName);
    if (!normName || !rec.normalizedDept) continue;
    const key = `${normName}:::${rec.normalizedDept}`;
    if (!uniqueByNameDept.has(key)) uniqueByNameDept.set(key, []);
    uniqueByNameDept.get(key).push(rec);
  }

  for (const [, candidates] of uniqueByNameDept.entries()) {
    if (candidates.length < 2) continue;

    // Check if any pair in this same-name+dept bucket has similar roll numbers
    const matchedGroup = [];
    const base = candidates[0];
    for (let i = 1; i < candidates.length; i++) {
      if (areRollNumbersSimilar(base.normalizedRoll, candidates[i].normalizedRoll)) {
        if (matchedGroup.length === 0) matchedGroup.push(base);
        matchedGroup.push(candidates[i]);
      }
    }

    if (matchedGroup.length >= 2) {
      groupCounter++;
      const groupId = `GRP-${String(groupCounter).padStart(4, '0')}`;
      const reason = 'Possible duplicate: same Name & Department with different Roll Number format/typo';
      for (const rec of matchedGroup) {
        rec.duplicateGroupId = groupId;
        rec.autoStatus = RECORD_STATUS.NEEDS_REVIEW;
        rec.status = RECORD_STATUS.NEEDS_REVIEW;
        rec.reviewReason = reason;
      }
      duplicateGroups.push({
        groupId,
        compositeKey: matchedGroup[0].compositeKey,
        rollNumber: matchedGroup.map((r) => r.rollNumber).join(' / '),
        department: matchedGroup[0].department,
        records: matchedGroup,
        needsReview: true,
        reason,
        differences: computeGroupDifferences(matchedGroup),
      });
    }
  }

  return {
    records: processedRecords,
    duplicateGroups,
    summary: computeSummary(processedRecords, duplicateGroups),
  };
}

function areRollNumbersSimilar(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;

  // One is a suffix/prefix of the other (e.g. "22CSE12" vs "12", or "2201012" vs "12")
  const minLen = Math.min(a.length, b.length);
  if (minLen >= 2 && (a.endsWith(b) || b.endsWith(a))) {
    return true;
  }

  // Single-character typo/insertion/deletion (e.g. "220101" vs "2201O1" or "2201001"),
  // while avoiding false positives on consecutive roll numbers like "22CSE12" vs "22CSE13".
  if (Math.abs(a.length - b.length) <= 1 && Math.max(a.length, b.length) >= 4) {
    if (levenshtein(a, b) === 1) {
      // If same length and only the last character differs and both are digits, treat as distinct students
      if (a.length === b.length) {
        const lastA = a[a.length - 1];
        const lastB = b[b.length - 1];
        if (lastA !== lastB && /\d/.test(lastA) && /\d/.test(lastB)) {
          return false;
        }
      }
      return true;
    }
  }
  return false;
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function computeGroupDifferences(groupRecords) {
  if (groupRecords.length < 2) return [];
  const allKeys = new Set();
  for (const rec of groupRecords) {
    Object.keys(rec.originalData || {}).forEach((k) => allKeys.add(k));
  }

  const diffColumns = [];
  for (const key of allKeys) {
    const values = new Set(groupRecords.map((r) => String(r.originalData?.[key] ?? '').trim()));
    if (values.size > 1) {
      diffColumns.push(key);
    }
  }
  return diffColumns;
}

/**
 * Apply manual user overrides (KEEP / REMOVE / null) and recalculate statuses & summary.
 * Prevents multiple retained records for the same composite key unless explicitly resolved.
 */
export function applyManualOverride(records, duplicateGroups, recordId, action) {
  const target = records.find((r) => r.id === recordId);
  if (!target) return { records, duplicateGroups, summary: computeSummary(records, duplicateGroups) };

  const updatedRecords = records.map((rec) => {
    if (rec.id === recordId) {
      const nextAction = action === 'AUTO' ? null : action;
      let nextStatus = rec.autoStatus;
      if (nextAction === 'KEEP') nextStatus = RECORD_STATUS.LATEST_RECORD;
      if (nextAction === 'REMOVE') nextStatus = RECORD_STATUS.DUPLICATE;
      return { ...rec, manualAction: nextAction, status: nextStatus };
    }

    // If user explicitly chose KEEP on a record in a duplicate group,
    // automatically mark other records in the same duplicate group / compositeKey as DUPLICATE
    // so we never retain multiple records for the same student.
    if (
      action === 'KEEP' &&
      rec.id !== recordId &&
      ((target.duplicateGroupId && rec.duplicateGroupId === target.duplicateGroupId) ||
        (target.compositeKey && rec.compositeKey === target.compositeKey))
    ) {
      return {
        ...rec,
        manualAction: 'REMOVE',
        status: RECORD_STATUS.DUPLICATE,
        latestRecordRowNumber: target.rowNumber,
        reviewReason: `Superseded manually by Row #${target.rowNumber}`,
      };
    }

    return rec;
  });

  // Update group references
  const updatedGroups = duplicateGroups.map((grp) => {
    const grpRecs = updatedRecords.filter((r) => r.duplicateGroupId === grp.groupId);
    const kept = grpRecs.filter((r) => r.status === RECORD_STATUS.LATEST_RECORD);
    const needsReview = grpRecs.some((r) => r.status === RECORD_STATUS.NEEDS_REVIEW);
    return {
      ...grp,
      records: grpRecs,
      needsReview,
      winnerRowNumber: kept.length === 1 ? kept[0].rowNumber : null,
    };
  });

  return {
    records: updatedRecords,
    duplicateGroups: updatedGroups,
    summary: computeSummary(updatedRecords, updatedGroups),
  };
}

export function computeSummary(records, duplicateGroups) {
  let uniqueRecords = 0;
  let latestRecords = 0;
  let duplicateRecords = 0;
  let needsReviewRecords = 0;
  let invalidRecords = 0;

  for (const r of records) {
    switch (r.status) {
      case RECORD_STATUS.UNIQUE:
        uniqueRecords++;
        break;
      case RECORD_STATUS.LATEST_RECORD:
        latestRecords++;
        break;
      case RECORD_STATUS.DUPLICATE:
        duplicateRecords++;
        break;
      case RECORD_STATUS.NEEDS_REVIEW:
        needsReviewRecords++;
        break;
      case RECORD_STATUS.INVALID_DATA:
        invalidRecords++;
        break;
      default:
        break;
    }
  }

  return {
    totalRecords: records.length,
    uniqueStudents: uniqueRecords + duplicateGroups.length,
    uniqueRecords,
    latestRecords,
    duplicateGroups: duplicateGroups.length,
    duplicateRecords,
    recordsToKeep: uniqueRecords + latestRecords,
    recordsToRemove: duplicateRecords,
    needsReviewRecords,
    invalidRecords,
  };
}
