export const REQUIRED_FIELDS = [
  {
    key: 'rollNumber',
    label: 'Primary Student ID (Registration No / Exam or Univ Roll No)',
    description: 'Priority 1: Registration No (if present), otherwise Examination / University Roll No',
    required: true,
  },
  {
    key: 'studentName',
    label: 'Student Name',
    description: 'Full name of the student for preview and review',
    required: true,
  },
  {
    key: 'department',
    label: 'Department',
    description: 'Academic department, branch, or stream (used with Primary ID)',
    required: true,
  },
  {
    key: 'updatedAt',
    label: 'Updated Date & Time',
    description: 'Timestamp used to select the latest record',
    required: true,
  },
];

export const OPTIONAL_FIELDS = [
  {
    key: 'registrationNo',
    label: 'Secondary / Backup ID (Optional)',
    description: 'Optional second ID (e.g. Exam/Univ Roll No) to catch duplicates if Primary ID has a typo or is blank',
    required: false,
  },
];

export const ALL_MAPPING_FIELDS = [...REQUIRED_FIELDS, ...OPTIONAL_FIELDS];

// Tiered priority for Primary Student ID:
// Tier 1 (1.00): Registration No
// Tier 2 (0.90): University Roll No / Examination Roll No (same concept, different column names)
// Tier 3 (0.80): Enrollment No / generic Roll No
// Tier 4 (0.55): Class / Section / College Roll No
const PRIMARY_ID_TIER1 = [
  'university registration number',
  'university registration no',
  'registration number',
  'registration no',
  'regd no',
  'reg no',
  'reg number',
];

const PRIMARY_ID_TIER2 = [
  'university roll number',
  'university roll no',
  'university roll',
  'univ roll number',
  'univ roll no',
  'examination roll number',
  'examination roll no',
  'examination roll',
  'exam roll number',
  'exam roll no',
  'exam roll',
];

const FIELD_ALIASES = {
  rollNumber: [
    ...PRIMARY_ID_TIER1,
    ...PRIMARY_ID_TIER2,
    'enrollment no',
    'enrollment number',
    'student roll number',
    'student roll no',
    'roll number',
    'roll no',
    'roll',
  ],
  registrationNo: [
    ...PRIMARY_ID_TIER2,
    ...PRIMARY_ID_TIER1,
    'enrollment no',
    'enrollment number',
  ],
  studentName: [
    'student name',
    'name',
    'full name',
    'candidate name',
    'applicant name',
    'learner name',
  ],
  department: [
    'department',
    'dept',
    'branch',
    'stream',
    'course department',
    'academic department',
    'dept name',
    'department name',
  ],
  updatedAt: [
    'updated at',
    'updated date',
    'updated time',
    'last updated',
    'modified date',
    'modified at',
    'last modified',
    'timestamp',
    'update timestamp',
    'updated on',
    'updated date time',
    'updated datetime',
    'last updated at',
  ],
};

export function normalizeHeader(header) {
  if (header === null || header === undefined) return '';
  return String(header)
    .trim()
    .toLowerCase()
    .replace(/[_\-./]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;

  const tokensA = new Set(a.split(' ').filter(Boolean));
  const tokensB = new Set(b.split(' ').filter(Boolean));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection++;
  }

  const jaccard = intersection / (tokensA.size + tokensB.size - intersection);
  if (a.includes(b) || b.includes(a)) {
    return Math.max(jaccard, 0.78);
  }
  return jaccard;
}

function scoreHeaderForField(normalizedHeader, fieldKey) {
  if (!normalizedHeader) return 0;

  // Strongly deprioritize "Class Roll Number" / "Section Roll" so Registration No
  // or University/Examination Roll Number always wins as primary key.
  if (
    (fieldKey === 'rollNumber' || fieldKey === 'registrationNo') &&
    /\b(class|section|college|local)\b/.test(normalizedHeader) &&
    !/\b(university|univ|examination|exam|registration|enrollment)\b/.test(normalizedHeader)
  ) {
    return 0.55;
  }

  // Tiered exact scoring for rollNumber so Registration No (1.0) > Exam/Univ Roll (0.90) > Generic Roll (0.80)
  if (fieldKey === 'rollNumber') {
    if (PRIMARY_ID_TIER1.includes(normalizedHeader)) return 1.0;
    if (PRIMARY_ID_TIER2.includes(normalizedHeader)) return 0.9;
  }

  const aliases = FIELD_ALIASES[fieldKey] || [];
  let bestScore = 0;

  for (let i = 0; i < aliases.length; i++) {
    const alias = aliases[i];
    if (normalizedHeader === alias) {
      return fieldKey === 'rollNumber' ? 0.8 : 1 - i * 0.002;
    }
    const sim = tokenSimilarity(normalizedHeader, alias);
    if (sim > bestScore) {
      bestScore = fieldKey === 'rollNumber' ? Math.min(sim, 0.78) : sim;
    }
  }

  return bestScore;
}

/**
 * Dynamically detect column mappings from an arbitrary list of headers.
 * Never assumes fixed column indices.
 *
 * @param {string[]} headers
 * @returns {{
 *   mappings: Record<string, string>,
 *   details: Record<string, {
 *     column: string,
 *     confidence: number,
 *     status: 'CONFIDENT' | 'UNCERTAIN' | 'MISSING',
 *     candidates: Array<{ header: string, score: number }>
 *   }>,
 *   requiresManualReview: boolean
 * }}
 */
export function detectColumnMappings(headers = []) {
  const validHeaders = headers.filter((h) => h !== null && h !== undefined && String(h).trim() !== '');
  const normalizedList = validHeaders.map((h) => ({
    raw: h,
    norm: normalizeHeader(h),
  }));

  // Score every (field, header) pair
  const fieldCandidates = {};
  for (const field of ALL_MAPPING_FIELDS) {
    const scored = normalizedList
      .map((item) => ({
        header: item.raw,
        score: scoreHeaderForField(item.norm, field.key),
      }))
      .filter((c) => c.score >= 0.45)
      .sort((a, b) => b.score - a.score);

    fieldCandidates[field.key] = scored;
  }

  // Assign best non-overlapping headers greedily by highest score
  const assignedColumns = new Set();
  const mappings = {};
  const details = {};
  let requiresManualReview = false;

  // Sort required fields by their top candidate score descending so exact matches win first;
  // optional fields are assigned afterwards so they never steal a primary key column.
  const sortedFields = [
    ...[...REQUIRED_FIELDS].sort((a, b) => {
      const topA = fieldCandidates[a.key][0]?.score ?? 0;
      const topB = fieldCandidates[b.key][0]?.score ?? 0;
      return topB - topA;
    }),
    ...OPTIONAL_FIELDS,
  ];

  for (const field of sortedFields) {
    const candidates = fieldCandidates[field.key];
    const available = candidates.filter((c) => !assignedColumns.has(c.header));

    if (available.length === 0) {
      mappings[field.key] = '';
      details[field.key] = {
        column: '',
        confidence: 0,
        status: field.required ? 'MISSING' : 'OPTIONAL',
        candidates,
      };
      if (field.required) {
        requiresManualReview = true;
      }
      continue;
    }

    const best = available[0];
    const second = available[1];
    const hasCloseCompetitor = second && best.score - second.score < 0.08 && second.score >= 0.65;

    if (!field.required) {
      // Optional field: auto-select only if confident (>= 0.8), otherwise leave unselected
      if (best.score >= 0.8) {
        mappings[field.key] = best.header;
        assignedColumns.add(best.header);
        details[field.key] = {
          column: best.header,
          confidence: Math.round(best.score * 100),
          status: 'CONFIDENT',
          candidates: available.slice(0, 4),
        };
      } else {
        mappings[field.key] = '';
        details[field.key] = {
          column: '',
          confidence: 0,
          status: 'OPTIONAL',
          candidates: available.slice(0, 4),
        };
      }
      continue;
    }

    if (hasCloseCompetitor || best.score < 0.75) {
      // Do not silently guess when multiple columns match closely or confidence is low
      mappings[field.key] = best.score >= 0.65 ? best.header : '';
      if (mappings[field.key]) {
        assignedColumns.add(mappings[field.key]);
      }
      details[field.key] = {
        column: mappings[field.key],
        confidence: Math.round(best.score * 100),
        status: 'UNCERTAIN',
        candidates: available.slice(0, 4),
      };
      requiresManualReview = true;
    } else {
      mappings[field.key] = best.header;
      assignedColumns.add(best.header);
      details[field.key] = {
        column: best.header,
        confidence: Math.round(best.score * 100),
        status: 'CONFIDENT',
        candidates: available.slice(0, 4),
      };
    }
  }

  return { mappings, details, requiresManualReview };
}
