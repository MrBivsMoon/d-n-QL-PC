import { addDays, todayStr } from './qualification';
import type { AppData } from './types';

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function shift(n: number): string {
  return addDays(todayStr(), n);
}

/** Dữ liệu khởi tạo: đủ trạng thái Xanh / Vàng / Đỏ / Chưa thực hiện. */
export function defaultData(): AppData {
  return {
    version: 1,
    units: [
      { id: 'u1', name: 'Phi đội 1', active: true },
      { id: 'u2', name: 'Phi đội 2', active: true },
      { id: 'u3', name: 'Phi đội 3', active: true },
      { id: 'u4', name: 'Ban Giáo viên', active: true },
    ],
    roles: [
      { id: 'r1', name: 'Phi công lái chính', active: true },
      { id: 'r2', name: 'Phi công lái phụ', active: true },
      { id: 'r3', name: 'Giáo viên bay', active: true },
      { id: 'r4', name: 'Dẫn đường', active: true },
      { id: 'r5', name: 'Cơ giới trên không', active: true },
      { id: 'r6', name: 'Chỉ huy bay', active: true },
    ],
    aircraftTypes: [
      { id: 'a1', name: 'Yak-52', active: true },
      { id: 'a2', name: 'Yak-130', active: true },
      { id: 'a3', name: 'L-39', active: true },
      { id: 'a4', name: 'Su-30MK2', active: true },
    ],
    levels: [
      { id: 'l1', name: 'Cấp 1', rank: 1, active: true },
      { id: 'l2', name: 'Cấp 2', rank: 2, active: true },
      { id: 'l3', name: 'Cấp 3', rank: 3, active: true },
    ],
    customFields: [
      { id: 'cf1', name: 'Số bằng phi công', kind: 'text', options: [] },
      { id: 'cf2', name: 'Tổng giờ bay an toàn', kind: 'number', options: [] },
      { id: 'cf3', name: 'Ngày khám sức khỏe định kỳ', kind: 'date', options: [] },
      { id: 'cf4', name: 'Trình độ ngoại ngữ', kind: 'select', options: ['Cơ bản', 'Trung cấp', 'Cao cấp'] },
    ],
    exercises: [
      {
        id: 'e1', code: 'KM-01', name: 'Bay đơn độc ban ngày',
        group: 'Bay ngày', defaultDays: 30, perLevel: [{ levelId: 'l1', days: 45 }], active: true,
      },
      {
        id: 'e2', code: 'KM-02', name: 'Bay hình thức đơn',
        group: 'Bay ngày', defaultDays: 30, perLevel: [], active: true,
      },
      {
        id: 'e3', code: 'KM-03', name: 'Bay đêm đơn giản',
        group: 'Bay đêm', defaultDays: 45, perLevel: [{ levelId: 'l3', days: 60 }], active: true,
      },
      {
        id: 'e4', code: 'KM-04', name: 'Bay đêm cơ bản',
        group: 'Bay đêm', defaultDays: 45, perLevel: [], active: true,
      },
      {
        id: 'e5', code: 'CH-01', name: 'Chỉ huy bay ngày (đơn)',
        group: 'Chỉ huy bay', defaultDays: 90, perLevel: [], active: true,
      },
      {
        id: 'e6', code: 'CH-02', name: 'Chỉ huy bay đêm',
        group: 'Chỉ huy bay', defaultDays: 90, perLevel: [{ levelId: 'l1', days: 120 }], active: true,
      },
      {
        id: 'e7', code: 'KM-05', name: 'Khoa mục đặc biệt (bắn thực tế)',
        group: 'Khoa mục đặc biệt', defaultDays: 60, perLevel: [], active: true,
      },
      {
        id: 'e8', code: 'KM-06', name: 'Bay hợp đội / nhóm (khoảng cách)',
        group: 'Bay ngày', defaultDays: 60, perLevel: [], active: true,
      },
    ],
    personnel: [
      { id: 'p1', code: 'PC-001', fullName: 'Nguyễn Văn An', birthYear: 1985, rank: 'Thượng tá', unitId: 'u4', roleIds: ['r1', 'r3', 'r6'], aircraftTypeId: 'a4', levelId: 'l1', status: 'active', statusNote: '', appliedExerciseIds: [], baseHours: 1850, annualTargetHours: 120, custom: { cf1: 'BPK-2045', cf2: '1850', cf3: shift(30), cf4: 'Cao cấp' } },
      { id: 'p2', code: 'PC-002', fullName: 'Trần Văn Bình', birthYear: 1990, rank: 'Đại úy', unitId: 'u1', roleIds: ['r1'], aircraftTypeId: 'a4', levelId: 'l1', status: 'active', statusNote: '', appliedExerciseIds: [], baseHours: 720, annualTargetHours: 120, custom: { cf1: 'BPK-2101', cf2: '720', cf3: shift(-5), cf4: 'Trung cấp' } },
      { id: 'p3', code: 'PC-003', fullName: 'Lê Văn Cường', birthYear: 1992, rank: 'Thượng úy', unitId: 'u1', roleIds: ['r2'], aircraftTypeId: 'a2', levelId: 'l2', status: 'active', statusNote: '', appliedExerciseIds: [], baseHours: 480, annualTargetHours: 110, custom: { cf1: 'BPK-2115', cf2: '480', cf3: shift(90), cf4: 'Trung cấp' } },
      { id: 'p4', code: 'PC-004', fullName: 'Phạm Minh Dũng', birthYear: 1994, rank: 'Thượng úy', unitId: 'u2', roleIds: ['r2', 'r4'], aircraftTypeId: 'a3', levelId: 'l2', status: 'active', statusNote: '', appliedExerciseIds: [], baseHours: 350, annualTargetHours: 100, custom: { cf1: 'BPK-2180', cf2: '350', cf3: shift(120), cf4: 'Cơ bản' } },
      { id: 'p5', code: 'PC-005', fullName: 'Hoàng Văn Em', birthYear: 1996, rank: 'Trung úy', unitId: 'u2', roleIds: ['r2'], aircraftTypeId: 'a1', levelId: 'l3', status: 'active', statusNote: '', appliedExerciseIds: [], baseHours: 150, annualTargetHours: 100, custom: { cf1: 'BPK-2222', cf2: '150', cf3: shift(60), cf4: 'Cơ bản' } },
      { id: 'p6', code: 'PC-006', fullName: 'Vũ Thị Hoa', birthYear: 1993, rank: 'Thượng úy', unitId: 'u3', roleIds: ['r4'], aircraftTypeId: 'a4', levelId: 'l2', status: 'active', statusNote: '', appliedExerciseIds: [], baseHours: 410, annualTargetHours: 100, custom: { cf1: 'BPK-2300', cf2: '410', cf3: shift(75), cf4: 'Cao cấp' } },
      { id: 'p7', code: 'PC-007', fullName: 'Đặng Văn Giang', birthYear: 1988, rank: 'Thiếu tá', unitId: 'u4', roleIds: ['r3', 'r6'], aircraftTypeId: 'a2', levelId: 'l1', status: 'active', statusNote: '', appliedExerciseIds: [], baseHours: 1200, annualTargetHours: 120, custom: { cf1: 'BPK-1980', cf2: '1200', cf3: shift(15), cf4: 'Trung cấp' } },
      { id: 'p8', code: 'PC-008', fullName: 'Bùi Văn Hải', birthYear: 1995, rank: 'Trung úy', unitId: 'u3', roleIds: ['r2'], aircraftTypeId: 'a1', levelId: 'l3', status: 'paused', statusNote: 'Điều trị sức khỏe, tạm ngưng bay 2 tháng', absenceReason: 'sick', appliedExerciseIds: ['e1', 'e2', 'e3'], baseHours: 95, annualTargetHours: 80, custom: { cf1: 'BPK-2350', cf2: '95', cf3: shift(-20), cf4: 'Cơ bản' } },
      { id: 'p9', code: 'PC-009', fullName: 'Ngô Văn Khoa', birthYear: 1991, rank: 'Đại úy', unitId: 'u1', roleIds: ['r5'], aircraftTypeId: 'a3', levelId: 'l2', status: 'active', statusNote: '', absenceReason: 'present', appliedExerciseIds: ['e1', 'e3', 'e4', 'e7'], baseHours: 560, annualTargetHours: 110, custom: { cf1: 'BPK-2400', cf2: '560', cf3: shift(45), cf4: 'Trung cấp' } },
      { id: 'p10', code: 'PC-010', fullName: 'Dương Văn Lâm', birthYear: 1997, rank: 'Trung úy', unitId: 'u3', roleIds: ['r2'], aircraftTypeId: 'a1', levelId: 'l3', status: 'other', statusNote: 'Học chuyển loại máy bay', absenceReason: 'study', appliedExerciseIds: [], baseHours: 80, annualTargetHours: 90, custom: { cf1: 'BPK-2410', cf2: '80', cf3: shift(100), cf4: 'Cơ bản' } },
    ],
    logs: [
      // Nguyễn Văn An (p1)
      { id: 'g1', personnelId: 'p1', exerciseId: 'e1', date: shift(-5), result: 'pass', aircraftTypeId: 'a4', note: '', flightHours: 2.5, weatherCondition: 'day_simple' },
      { id: 'g2', personnelId: 'p1', exerciseId: 'e3', date: shift(-40), result: 'pass', aircraftTypeId: 'a4', note: '', flightHours: 2.0, weatherCondition: 'night_simple' },
      { id: 'g3', personnelId: 'p1', exerciseId: 'e5', date: shift(-20), result: 'pass', aircraftTypeId: 'a4', note: 'Chỉ huy tắc hỏa', flightHours: 3.5, weatherCondition: 'day_complex' },
      { id: 'g4', personnelId: 'p1', exerciseId: 'e7', date: shift(-80), result: 'pass', aircraftTypeId: 'a4', note: '', flightHours: 1.8, weatherCondition: 'night_complex' },
      // Trần Văn Bình (p2): nhiều khoa mục gần hạn
      { id: 'g5', personnelId: 'p2', exerciseId: 'e1', date: shift(-28), result: 'pass', aircraftTypeId: 'a4', note: '', flightHours: 2.2, weatherCondition: 'day_simple' },
      { id: 'g6', personnelId: 'p2', exerciseId: 'e3', date: shift(-35), result: 'pass', aircraftTypeId: 'a4', note: '', flightHours: 1.5, weatherCondition: 'night_simple' },
      { id: 'g7', personnelId: 'p2', exerciseId: 'e5', date: shift(-70), result: 'pass', aircraftTypeId: 'a4', note: '', flightHours: 2.0, weatherCondition: 'day_complex' },
      // Lê Văn Cường (p3)
      { id: 'g8', personnelId: 'p3', exerciseId: 'e1', date: shift(-55), result: 'pass', aircraftTypeId: 'a2', note: 'Giãn cách theo trình độ', flightHours: 1.8, weatherCondition: 'day_simple' },
      { id: 'g9', personnelId: 'p3', exerciseId: 'e3', date: shift(-10), result: 'pass', aircraftTypeId: 'a2', note: '', flightHours: 2.4, weatherCondition: 'night_simple' },
      // Phạm Minh Dũng (p4): nhiều mục quá hạn
      { id: 'g10', personnelId: 'p4', exerciseId: 'e1', date: shift(-70), result: 'pass', aircraftTypeId: 'a3', note: '', flightHours: 1.5, weatherCondition: 'day_simple' },
      { id: 'g11', personnelId: 'p4', exerciseId: 'e4', date: shift(-3), result: 'fail', aircraftTypeId: 'a3', note: 'Không đạt, hẹn bay lại', flightHours: 1.2, weatherCondition: 'night_complex' },
      // Hoàng Văn Em (p5)
      { id: 'g12', personnelId: 'p5', exerciseId: 'e1', date: shift(-3), result: 'pass', aircraftTypeId: 'a1', note: '', flightHours: 1.6, weatherCondition: 'day_simple' },
      { id: 'g13', personnelId: 'p5', exerciseId: 'e3', date: shift(-50), result: 'pass', aircraftTypeId: 'a1', note: '', flightHours: 1.4, weatherCondition: 'night_simple' },
      // Vũ Thị Hoa (p6)
      { id: 'g14', personnelId: 'p6', exerciseId: 'e2', date: shift(-12), result: 'pass', aircraftTypeId: 'a4', note: '', flightHours: 2.1, weatherCondition: 'day_complex' },
      { id: 'g15', personnelId: 'p6', exerciseId: 'e5', date: shift(-85), result: 'pass', aircraftTypeId: 'a4', note: '', flightHours: 2.5, weatherCondition: 'day_simple' },
      // Đặng Văn Giang (p7)
      { id: 'g16', personnelId: 'p7', exerciseId: 'e5', date: shift(-8), result: 'pass', aircraftTypeId: 'a2', note: '', flightHours: 3.0, weatherCondition: 'day_complex' },
      { id: 'g17', personnelId: 'p7', exerciseId: 'e6', date: shift(-100), result: 'pass', aircraftTypeId: 'a2', note: '', flightHours: 2.0, weatherCondition: 'night_complex' },
      // Ngô Văn Khoa (p9)
      { id: 'g18', personnelId: 'p9', exerciseId: 'e1', date: shift(-15), result: 'pass', aircraftTypeId: 'a3', note: '', flightHours: 1.7, weatherCondition: 'day_simple' },
      { id: 'g19', personnelId: 'p9', exerciseId: 'e4', date: shift(-60), result: 'pass', aircraftTypeId: 'a3', note: '', flightHours: 2.3, weatherCondition: 'night_simple' },
      { id: 'g20', personnelId: 'p9', exerciseId: 'e7', date: shift(-70), result: 'pass', aircraftTypeId: 'a3', note: '', flightHours: 1.9, weatherCondition: 'day_complex' },
    ],
    settings: {
      yellowDays: 10,
      redColor: '#dc2626',
      yellowColor: '#d97706',
      greenColor: '#16a34a',
      grayColor: '#6b7280',
      showAlertBanner: true,
      alertSound: false,
    },
    flightSessions: [
      { id: 'fs1', date: `${todayStr().slice(0, 4)}-01-15`, type: 'training', title: 'Ban bay huấn luyện đầu xuân', unitId: 'u1', note: 'Bay ngày giản đơn' },
      { id: 'fs2', date: `${todayStr().slice(0, 4)}-02-12`, type: 'training', title: 'Ban bay huấn luyện đội hình', unitId: 'u2', note: '' },
      { id: 'fs3', date: `${todayStr().slice(0, 4)}-03-08`, type: 'mission', title: 'Bay nhiệm vụ trực ban chiến đấu', unitId: 'u1', note: 'Nhiệm vụ theo kế hoạch' },
      { id: 'fs4', date: `${todayStr().slice(0, 4)}-04-20`, type: 'night', title: 'Ban bay đêm cơ bản', unitId: 'u4', note: 'Đêm giản đơn & phức tạp' },
      { id: 'fs5', date: `${todayStr().slice(0, 4)}-05-19`, type: 'mission', title: 'Bay nhiệm vụ tuần tra biên giới', unitId: 'u1', note: '' },
      { id: 'fs6', date: `${todayStr().slice(0, 4)}-06-14`, type: 'mixed', title: 'Ban bay huấn luyện kết hợp nhiệm vụ', unitId: 'u3', note: 'Bắn ném + trực chiến' },
      { id: 'fs7', date: `${todayStr().slice(0, 4)}-07-22`, type: 'training', title: 'Ban bay hợp đội', unitId: 'u2', note: '' },
      { id: 'fs8', date: `${todayStr().slice(0, 4)}-08-18`, type: 'mission', title: 'Bay nhiệm vụ diễn tập hiệp đồng', unitId: 'u1', note: 'Toàn trung đoàn' },
      { id: 'fs9', date: `${todayStr().slice(0, 4)}-09-02`, type: 'mission', title: 'Bay nhiệm vụ chào mừng Quốc khánh', unitId: 'u4', note: '' },
      { id: 'fs10', date: `${todayStr().slice(0, 4)}-10-10`, type: 'night', title: 'Ban bay đêm kiểm tra trình độ Cấp 1', unitId: 'u4', note: 'Bay đêm xuyên mây' },
      { id: 'fs11', date: shift(-5), type: 'training', title: 'Ban bay huấn luyện định kỳ', unitId: 'u1', note: 'Bay ngày' },
      { id: 'fs12', date: shift(-2), type: 'mission', title: 'Ban bay nhiệm vụ khẩn cấp', unitId: 'u2', note: '' },
      { id: 'fs13', date: shift(3), type: 'training', title: 'Ban bay huấn luyện kế hoạch tuần tới', unitId: 'u1', note: '' },
      { id: 'fs14', date: shift(7), type: 'mixed', title: 'Ban bay huấn luyện + nhiệm vụ hiệp đồng', unitId: 'u1', note: '' },
    ],
    chbConfig: {
      baseDaysByWeather: {
        day_simple: 90,
        day_complex: 60,
        night_simple: 60,
        night_complex: 45,
      },
      levelRules: [
        { levelId: 'l1', multiplier: 1.2, offsetDays: 0 },
        { levelId: 'l2', multiplier: 1, offsetDays: 0 },
        { levelId: 'l3', multiplier: 0.8, offsetDays: 0 },
      ],
    },
    lessonColumns: [
      { id: 'lc_dkkt', label: 'ĐKKT / Yêu cầu', kind: 'text', visible: true },
      { id: 'lc_gc', label: 'Giãn cách tham chiếu', kind: 'number', unitSuffix: 'ngày', visible: true },
    ],
    lessonTableConfigs: [
      {
        aircraftTypeId: 'a1',
        title: 'Giáo trình bài bay Yak-52',
        syllabusName: 'Huấn luyện sơ cấp & kỹ thuật lái cơ bản',
        color: '#16a34a',
        visible: true,
      },
      {
        aircraftTypeId: 'a2',
        title: 'Giáo trình bài bay Yak-130',
        syllabusName: 'Huấn luyện chiến đấu nâng cao ngày/đêm',
        color: '#0284c7',
        visible: true,
      },
      {
        aircraftTypeId: 'a3',
        title: 'Giáo trình bài bay L-39',
        syllabusName: 'Huấn luyện chuyển tiếp phản lực',
        color: '#d97706',
        visible: true,
      },
      {
        aircraftTypeId: 'a4',
        title: 'Giáo trình bài bay Su-30MK2',
        syllabusName: 'Huấn luyện tiêm kích đa năng & vũ khí',
        color: '#dc2626',
        visible: true,
      },
    ],
    lessonRows: [
      {
        id: 'lr1',
        aircraftTypeId: 'a1',
        name: 'Bay hồi phục kỹ thuật lái vòng kín đơn giản',
        lessonNumber: 'Bài 1',
        symbol: 'Y52-VK',
        duration: "0h40'",
        custom: { lc_dkkt: 'Ngày giản đơn', lc_gc: '30' },
      },
      {
        id: 'lr2',
        aircraftTypeId: 'a1',
        name: 'Bay khu vực nhào lộn cơ bản – phức tạp',
        lessonNumber: 'Bài 2',
        symbol: 'Y52-NL',
        duration: "0h45'",
        custom: { lc_dkkt: 'Ngày phức tạp', lc_gc: '30' },
      },
      {
        id: 'lr3',
        aircraftTypeId: 'a2',
        name: 'Bay biên đội 2 chiếc giãn cách chiến thuật',
        lessonNumber: 'Bài 1',
        symbol: 'Y130-BĐ',
        duration: "1h05'",
        custom: { lc_dkkt: 'Ngày giản đơn', lc_gc: '45' },
      },
      {
        id: 'lr4',
        aircraftTypeId: 'a2',
        name: 'Bay đêm vòng kín giản đơn hạ cánh theo đèn',
        lessonNumber: 'Bài 2',
        symbol: 'Y130-ĐVK',
        duration: "0h50'",
        custom: { lc_dkkt: 'Đêm giản đơn', lc_gc: '45' },
      },
      {
        id: 'lr5',
        aircraftTypeId: 'a3',
        name: 'Bay khí tài vòng kín xuyên mây đơn giản',
        lessonNumber: 'Bài 1',
        symbol: 'L39-KT',
        duration: "0h50'",
        custom: { lc_dkkt: 'Ngày phức tạp', lc_gc: '30' },
      },
      {
        id: 'lr6',
        aircraftTypeId: 'a3',
        name: 'Bay khu vực nhào lộn trên không ban đêm',
        lessonNumber: 'Bài 2',
        symbol: 'L39-ĐNL',
        duration: "0h55'",
        custom: { lc_dkkt: 'Đêm giản đơn', lc_gc: '45' },
      },
      {
        id: 'lr7',
        aircraftTypeId: 'a4',
        name: 'Bay đêm xuyên mây công kích mục tiêu mặt đất',
        lessonNumber: 'Bài 1',
        symbol: 'SU-ĐCK',
        duration: "1h15'",
        custom: { lc_dkkt: 'Đêm phức tạp', lc_gc: '30' },
      },
      {
        id: 'lr8',
        aircraftTypeId: 'a4',
        name: 'Bay đường dài dẫn đường kết hợp tiếp dầu trên không',
        lessonNumber: 'Bài 2',
        symbol: 'SU-ĐDTD',
        duration: "1h40'",
        custom: { lc_dkkt: 'Ngày/Đêm PT', lc_gc: '60' },
      },
    ],
    trainingDocuments: [
      {
        id: 'td1',
        title: 'Giáo trình huấn luyện bay chiến đấu cơ bản (GT-2025)',
        category: 'syllabus',
        syllabus: 'Giáo trình PC chiến đấu',
        effectiveDate: `${todayStr().slice(0, 4)}-01-01`,
        fileName: '',
        fileSize: 0,
        mimeType: '',
        externalUrl: '',
        summary: 'Quy định hệ thống bài bay ngày/đêm, giãn cách chuẩn: Bay ngày 30 ngày, Bay đêm 45 ngày, Khoa mục đặc biệt 60 ngày.',
        rulePreset: {
          yellowDays: 10,
          dayDefaultDays: 30,
          nightDefaultDays: 45,
          specialDefaultDays: 60,
          chbBaseDaysByWeather: { day_simple: 90, day_complex: 60, night_simple: 60, night_complex: 45 },
          intensityMaxFlightsWeek: 3,
          intensityMaxHoursMonth: 15,
          flightLinePattern: 'Dây bay chuẩn: 2 ban ngày + 1 ban đêm / tuần',
        },
        createdAt: todayStr(),
      },
      {
        id: 'td2',
        title: 'Quy định cường độ bay & giãn cách bay nâng cao mùa huấn luyện',
        category: 'intensity',
        syllabus: 'Áp dụng toàn đơn vị',
        effectiveDate: `${todayStr().slice(0, 4)}-03-01`,
        fileName: '',
        fileSize: 0,
        mimeType: '',
        externalUrl: '',
        summary: 'Tăng cường độ huấn luyện cao điểm: tối đa 4 ban/tuần, 20 giờ/tháng; rút ngắn ngưỡng cảnh báo vàng còn 7 ngày và bay đêm 30 ngày.',
        rulePreset: {
          yellowDays: 7,
          dayDefaultDays: 25,
          nightDefaultDays: 30,
          specialDefaultDays: 45,
          chbBaseDaysByWeather: { day_simple: 75, day_complex: 50, night_simple: 45, night_complex: 30 },
          intensityMaxFlightsWeek: 4,
          intensityMaxHoursMonth: 20,
          flightLinePattern: 'Dây bay cao điểm: 3 ban ngày + 1 ban đêm / tuần',
        },
        createdAt: todayStr(),
      },
      {
        id: 'td3',
        title: 'Hướng dẫn tổ chức dây bay & quy trình CHB ban ngày/đêm',
        category: 'flight_line',
        syllabus: 'Giáo trình CHB & Dẫn đường',
        effectiveDate: `${todayStr().slice(0, 4)}-02-15`,
        fileName: '',
        fileSize: 0,
        mimeType: '',
        externalUrl: '',
        summary: 'Quy định sắp xếp dây bay liên hoàn, thời gian giãn cách tối thiểu giữa các ban và tiêu chuẩn duy trì CHB 4 ĐKKT.',
        rulePreset: {
          chbBaseDaysByWeather: { day_simple: 90, day_complex: 60, night_simple: 60, night_complex: 45 },
          flightLinePattern: 'Dây bay 2 ban/ngày, nghỉ phục hồi tối thiểu 12h trước ban đêm',
        },
        createdAt: todayStr(),
      },
    ],
    trainingRegConfig: {
      activeDocId: 'td1',
      activeRegulationName: 'Giáo trình huấn luyện bay chiến đấu cơ bản (GT-2025)',
      intensityMaxFlightsWeek: 3,
      intensityMaxHoursMonth: 15,
      flightLinePattern: 'Dây bay chuẩn: 2 ban ngày + 1 ban đêm / tuần',
      notes: 'Theo dõi đồng bộ với ma trận giãn cách bay và CHB toàn đơn vị.',
    },
  };
}
