import type { CognitiveLevel, GradeFolder, Question, TopicFolder } from '../types';

export const DEFAULT_TOPICS: TopicFolder[] = [
  // Lớp 12 (GDPT 2025)
  { id: 't-12-kshs', name: 'Khảo sát hàm số', grade: 'Lớp 12' },
  { id: 't-12-oxyz', name: 'Vectơ & Hệ tọa độ Oxyz', grade: 'Lớp 12' },
  { id: 't-12-tp', name: 'Nguyên hàm - Tích phân', grade: 'Lớp 12' },
  { id: 't-12-tk', name: 'Thống kê - Xác suất', grade: 'Lớp 12' },
  // Lớp 11
  { id: 't-11-lg', name: 'Hàm số lượng giác & PT', grade: 'Lớp 11' },
  { id: 't-11-ds', name: 'Dãy số - Cấp số', grade: 'Lớp 11' },
  { id: 't-11-ml', name: 'Hàm số Mũ - Logarit', grade: 'Lớp 11' },
  { id: 't-11-hh', name: 'Hình học không gian 11', grade: 'Lớp 11' },
  { id: 't-11-dh', name: 'Giới hạn & Đạo hàm', grade: 'Lớp 11' },
  // Lớp 10
  { id: 't-10-md', name: 'Mệnh đề - Tập hợp', grade: 'Lớp 10' },
  { id: 't-10-hs', name: 'Hàm số bậc hai & BPT', grade: 'Lớp 10' },
  { id: 't-10-oxy', name: 'Vectơ & Tọa độ Oxy', grade: 'Lớp 10' },
  { id: 't-10-th', name: 'Tổ hợp - Xác suất 10', grade: 'Lớp 10' },
  // Ôn thi THPT
  { id: 't-thpt-th', name: 'Đề tổng hợp THPT', grade: 'Ôn thi THPT' },
];

export interface ClassificationResult {
  grade: GradeFolder;
  topicId?: string;
  level: CognitiveLevel;
  source: 'ex_test_id' | 'keyword' | 'fallback';
}

/**
 * Lớp 1: Nhận diện theo mã ID chuẩn gói ex_test (VD: [2D1B1-1], [2H3Y2-3], [1D2K1-2])
 */
export function parseExTestId(raw: string): ClassificationResult | null {
  const m = raw.match(/\[([012])([DHX])(\d)([YNBHKVGT])\d-\d\]/i);
  if (!m) return null;

  const gradeDigit = m[1];
  const branch = m[2].toUpperCase();
  const chapter = m[3];
  const levelChar = m[4].toUpperCase();

  const grade: GradeFolder =
    gradeDigit === '2' ? 'Lớp 12' : gradeDigit === '1' ? 'Lớp 11' : 'Lớp 10';

  let level: CognitiveLevel = 'TH';
  if (levelChar === 'Y' || levelChar === 'N') level = 'NB';
  else if (levelChar === 'B' || levelChar === 'H') level = 'TH';
  else if (levelChar === 'K' || levelChar === 'V') level = 'VD';
  else if (levelChar === 'G' || levelChar === 'T') level = 'VDC';

  let topicId: string | undefined;
  const key = `${gradeDigit}${branch}${chapter}`;
  const map: Record<string, string> = {
    '2D1': 't-12-kshs',
    '2D2': 't-11-ml',
    '2D3': 't-12-tp',
    '2D4': 't-12-tp',
    '2H1': 't-12-oxyz',
    '2H2': 't-12-oxyz',
    '2H3': 't-12-oxyz',
    '2X1': 't-12-tk',
    '2X2': 't-12-tk',
    '1D1': 't-11-lg',
    '1D2': 't-11-ds',
    '1D3': 't-11-ds',
    '1D4': 't-11-dh',
    '1D5': 't-11-dh',
    '1D6': 't-11-ml',
    '1H1': 't-11-hh',
    '1H2': 't-11-hh',
    '1H3': 't-11-hh',
    '0D1': 't-10-md',
    '0D2': 't-10-hs',
    '0D3': 't-10-hs',
    '0H1': 't-10-oxy',
    '0H2': 't-10-oxy',
    '0H3': 't-10-oxy',
    '0X1': 't-10-th',
  };
  topicId = map[key];

  return { grade, topicId, level, source: 'ex_test_id' };
}

interface KeywordRule {
  topicId: string;
  grade: GradeFolder;
  patterns: RegExp[];
  weight: number;
}

const KEYWORD_RULES: KeywordRule[] = [
  {
    topicId: 't-12-kshs',
    grade: 'Lớp 12',
    weight: 3,
    patterns: [
      /tiệm cận|cực đại|cực tiểu|cực trị|đồng biến|nghịch biến|đơn điệu|bảng biến thiên|tkzTabInit/i,
      /giá trị lớn nhất|giá trị nhỏ nhất|GTLN|GTNN|đồ thị hàm số|điểm uốn/i,
    ],
  },
  {
    topicId: 't-12-oxyz',
    grade: 'Lớp 12',
    weight: 3,
    patterns: [
      /Oxyz|không gian với hệ tọa độ|mặt cầu|mặt phẳng\s*\([A-Z]\)|vectơ pháp tuyến|vectơ chỉ phương/i,
      /hình hộp|hình lập phương|tích có hướng|tích vô hướng.*không gian|tọa độ trọng tâm/i,
    ],
  },
  {
    topicId: 't-12-tp',
    grade: 'Lớp 12',
    weight: 3,
    patterns: [
      /nguyên hàm|tích phân|\\int\b|diện tích hình phẳng|thể tích khối tròn xoay/i,
    ],
  },
  {
    topicId: 't-12-tk',
    grade: 'Lớp 12',
    weight: 3,
    patterns: [
      /xác suất có điều kiện|công thức Bayes|xác suất toàn phần|mẫu số liệu ghép nhóm|tứ phân vị|khoảng tứ phân vị|khoảng biến thiên|phương sai|độ lệch chuẩn/i,
      /xác suất|biến cố|gieo xúc xắc|tung đồng xu|chọn ngẫu nhiên/i,
    ],
  },
  {
    topicId: 't-11-ml',
    grade: 'Lớp 11',
    weight: 2.5,
    patterns: [
      /\\log|\\ln\b|logarit|hàm số mũ|phương trình mũ|bất phương trình mũ|lãi kép/i,
    ],
  },
  {
    topicId: 't-11-lg',
    grade: 'Lớp 11',
    weight: 2,
    patterns: [
      /lượng giác|\\sin\b|\\cos\b|\\tan\b|\\cot\b|chu kì tuần hoàn/i,
    ],
  },
  {
    topicId: 't-11-ds',
    grade: 'Lớp 11',
    weight: 2.5,
    patterns: [
      /cấp số cộng|cấp số nhân|dãy số|công sai|công bội/i,
    ],
  },
  {
    topicId: 't-11-hh',
    grade: 'Lớp 11',
    weight: 2,
    patterns: [
      /hình chóp|lăng trụ|góc nhị diện|khoảng cách từ điểm.*đến mặt phẳng|vuông góc với mặt phẳng|song song với mặt phẳng/i,
    ],
  },
  {
    topicId: 't-11-dh',
    grade: 'Lớp 11',
    weight: 2,
    patterns: [
      /\\lim\b|giới hạn|liên tục tại|tiếp tuyến của đồ thị|đạo hàm cấp/i,
    ],
  },
  {
    topicId: 't-10-oxy',
    grade: 'Lớp 10',
    weight: 2,
    patterns: [
      /mặt phẳng tọa độ\s*Oxy|đường tròn\s*\(C\)|elip|parabol|hypebol|hệ thức lượng trong tam giác/i,
    ],
  },
  {
    topicId: 't-10-md',
    grade: 'Lớp 10',
    weight: 2,
    patterns: [
      /mệnh đề phủ định|tập hợp con|giao của hai tập hợp|hợp của hai tập hợp/i,
    ],
  },
];

function estimateLevel(q: Question): CognitiveLevel {
  if (q.level) return q.level;
  const full = `${q.stem} ${q.solution || ''}`;
  if (q.part === 3) {
    return full.length > 350 ? 'VDC' : 'VD';
  }
  if (q.part === 2) {
    return 'VD';
  }
  if (/tham số\s*m|có bao nhiêu giá trị nguyên|tổng tất cả các giá trị|lớn nhất|nhỏ nhất/i.test(full)) {
    return 'VD';
  }
  if (full.length < 180) return 'NB';
  return 'TH';
}

/**
 * Tự động phân loại câu hỏi qua 2 lớp: Mã ID ex_test -> Từ khóa Toán học
 */
export function classifyQuestion(
  q: Question,
  availableTopics: TopicFolder[] = DEFAULT_TOPICS
): ClassificationResult {
  const fullText = [
    q.stem || '',
    ...(q.options || []).map((o) => o.content),
    q.solution || '',
    ...(q.tikzBlocks || []).map((b) => b.rawCode),
  ].join('\n');

  // Lớp 1: Kiểm tra mã ID ex_test nếu có
  const byId = parseExTestId(fullText);
  if (byId && (!byId.topicId || availableTopics.some((t) => t.id === byId.topicId))) {
    return byId;
  }

  // Lớp 2: Chấm điểm từ khóa Toán học
  let bestRule: KeywordRule | null = null;
  let bestScore = 0;

  for (const rule of KEYWORD_RULES) {
    if (!availableTopics.some((t) => t.id === rule.topicId)) continue;
    let score = 0;
    for (const pat of rule.patterns) {
      const matches = fullText.match(new RegExp(pat.source, 'gi'));
      if (matches) score += matches.length * rule.weight;
    }
    if (score > bestScore) {
      bestScore = score;
      bestRule = rule;
    }
  }

  if (bestRule && bestScore > 0) {
    return {
      grade: bestRule.grade,
      topicId: bestRule.topicId,
      level: estimateLevel(q),
      source: 'keyword',
    };
  }

  return {
    grade: q.grade || 'Lớp 12',
    topicId: q.topicId,
    level: estimateLevel(q),
    source: 'fallback',
  };
}
