import type { LessonSlide } from '../geometry/types';

export const DEFAULT_LESSONS: LessonSlide[] = [
  {
    id: 'lesson-1-vuong-goc',
    title: 'Bài 1: Chứng minh đường vuông góc mặt & Góc',
    topic: 'Quan hệ vuông góc (HK2)',
    problem:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình vuông cạnh $a$, $SA vuong (ABCD)$ và $SA = a can(2)$.\na) Chứng minh $BC vuong (SAB)$.\nb) Tính góc giữa đường thẳng $SC$ và mặt phẳng $(ABCD)$.\nc) Gọi $H$ là hình chiếu của $A$ lên $SB$. Chứng minh $AH vuong (SBC)$.',
    solidId: 'pyramid_sa_perp_square',
    constructions: [
      {
        id: 'c1-plane-sab',
        kind: 'plane_highlight',
        vertexIds: ['S', 'A', 'B'],
        color: '#38bdf8',
        step: 1,
      },
      {
        id: 'c1-seg-bc',
        kind: 'segment',
        from: 'B',
        to: 'C',
        color: '#fb7185',
        step: 1,
      },
      {
        id: 'c1-seg-ac',
        kind: 'segment',
        from: 'A',
        to: 'C',
        color: '#facc15',
        dashed: true,
        step: 2,
      },
      {
        id: 'c1-plane-sac',
        kind: 'plane_highlight',
        vertexIds: ['S', 'A', 'C'],
        color: '#facc15',
        step: 2,
      },
      {
        id: 'c1-perp-ah',
        kind: 'perpendicular_line',
        label: 'H',
        from: 'A',
        lineA: 'S',
        lineB: 'B',
        color: '#34d399',
        step: 3,
      },
    ],
    steps: [
      {
        id: 's1-1',
        tag: 'Câu a — Quan hệ vuông góc',
        content:
          'Ta có $BC vuong AB$ (do $ABCD$ là hình vuông) và $BC vuong SA$ (do $SA vuong (ABCD)$).\nMà $AB giao SA = A$ trong $(SAB)$ $=> BC vuong (SAB)$ (đpcm).',
      },
      {
        id: 's1-2',
        tag: 'Câu b — Góc giữa SC và (ABCD)',
        content:
          'Vì $SA vuong (ABCD)$ nên $AC$ là hình chiếu vuông góc của $SC$ lên $(ABCD)$.\n$=> goc(SC, (ABCD)) = goc(SC, AC) = \\widehat{SCA}$.\nTa có $AC = a can(2)$ và $SA = a can(2) => \\tan\\widehat{SCA} = \\frac{SA}{AC} = 1 => \\widehat{SCA} = 45 deg$.',
      },
      {
        id: 's1-3',
        tag: 'Câu c — Khoảng cách & Hình chiếu',
        content:
          'Kẻ $AH vuong SB$ tại $H$. Theo câu a, $BC vuong (SAB)$ mà $AH con (SAB) => BC vuong AH$.\nTừ $AH vuong SB$ và $AH vuong BC => AH vuong (SBC)$.\nDo đó $d(A, (SBC)) = AH = \\frac{SA \\cdot AB}{can(SA^2 + AB^2)} = \\frac{a can(6)}{3}$.',
      },
    ],
  },
  {
    id: 'lesson-2-thiet-dien',
    title: 'Bài 2: Thiết diện của khối chóp cắt bởi (MNP)',
    topic: 'Quan hệ song song & Thiết diện',
    problem:
      'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình bình hành. Gọi $M, N, P$ lần lượt là trung điểm của các cạnh $SA, SB$ và $BC$.\nTìm thiết diện của hình chóp cắt bởi mặt phẳng $(MNP)$ và xác định hình dạng thiết diện.',
    solidId: 'pyramid_parallelogram',
    constructions: [
      {
        id: 'c2-m',
        kind: 'point_ratio',
        label: 'M',
        from: 'S',
        to: 'A',
        ratio: 0.5,
        color: '#facc15',
        step: 1,
      },
      {
        id: 'c2-n',
        kind: 'point_ratio',
        label: 'N',
        from: 'S',
        to: 'B',
        ratio: 0.5,
        color: '#facc15',
        step: 1,
      },
      {
        id: 'c2-p',
        kind: 'point_ratio',
        label: 'P',
        from: 'B',
        to: 'C',
        ratio: 0.5,
        color: '#facc15',
        step: 1,
      },
      {
        id: 'c2-seg-mn',
        kind: 'segment',
        from: 'M',
        to: 'N',
        color: '#38bdf8',
        step: 2,
      },
      {
        id: 'c2-seg-np',
        kind: 'segment',
        from: 'N',
        to: 'P',
        color: '#38bdf8',
        step: 2,
      },
      {
        id: 'c2-slice',
        kind: 'cross_section',
        pointIds: ['M', 'N', 'P'],
        offset: 0,
        color: '#fb7185',
        step: 3,
      },
    ],
    steps: [
      {
        id: 's2-1',
        tag: 'Bước 1 — Dựng các điểm giả thiết',
        content:
          'Xác định trung điểm $M$ của $SA$, $N$ của $SB$ và $P$ của $BC$.\nTa có $MN$ là đường trung bình của $\\triangle SAB => MN songsong AB$ và $MN = \\frac{1}{2}AB$.',
      },
      {
        id: 's2-2',
        tag: 'Bước 2 — Tìm giao tuyến song song với đáy',
        content:
          'Vì $MN songsong AB$ và $AB songsong CD => MN songsong CD$.\nMặt phẳng $(MNP)$ chứa $MN songsong (ABCD)$ nên giao tuyến của $(MNP)$ với $(ABCD)$ đi qua $P$ và song song với $AB$ (cắt $AD$ tại trung điểm $Q$).',
      },
      {
        id: 's2-3',
        tag: 'Bước 3 — Kết luận thiết diện',
        content:
          'Thiết diện tạo thành là tứ giác $MNPQ$.\nVì $MN songsong PQ$ và $MN = \\frac{1}{2}AB = \\frac{1}{2}PQ$ nên thiết diện $MNPQ$ là **hình thang** (kéo thanh trượt tịnh tiến mặt cắt ở khung 3D để minh họa thêm!).',
      },
    ],
  },
  {
    id: 'lesson-3-lang-tru',
    title: "Bài 3: Lăng trụ đứng ABC.A'B'C' — Quan hệ vuông góc",
    topic: 'Lăng trụ & Khoảng cách',
    problem:
      "Cho lăng trụ đứng $ABC.A'B'C'$ có đáy $ABC$ là tam giác vuông cân, $AA' = a$. Gọi $M$ là trung điểm $BC$.\na) Chứng minh $AM vuong (BCC'B')$.\nb) Nối $A'M$ và xác định góc giữa $A'M$ với mặt đáy $(ABC)$.",
    solidId: 'prism_right_triangle',
    constructions: [
      {
        id: 'c3-m',
        kind: 'point_ratio',
        label: 'M',
        from: 'B',
        to: 'C',
        ratio: 0.5,
        color: '#facc15',
        step: 1,
      },
      {
        id: 'c3-am',
        kind: 'segment',
        from: 'A',
        to: 'M',
        color: '#34d399',
        dashed: true,
        step: 1,
      },
      {
        id: 'c3-a1m',
        kind: 'segment',
        from: "A'",
        to: 'M',
        color: '#fb7185',
        step: 2,
      },
      {
        id: 'c3-plane',
        kind: 'plane_highlight',
        vertexIds: ["A'", 'A', 'M'],
        color: '#38bdf8',
        step: 2,
      },
    ],
    steps: [
      {
        id: 's3-1',
        tag: 'Câu a — Đường vuông góc mặt bên',
        content:
          "Tam giác $ABC$ cân tại $A$ có $M$ là trung điểm $BC => AM vuong BC$.\nLại có $AA' vuong (ABC) => BB' vuong AM$. Suy ra $AM vuong (BCC'B')$.",
      },
      {
        id: 's3-2',
        tag: 'Câu b — Góc giữa A\'M và đáy (ABC)',
        content:
          "Vì $AA' vuong (ABC)$ nên $AM$ là hình chiếu của $A'M$ lên $(ABC)$.\n$=> goc(A'M, (ABC)) = \\widehat{A'MA}$ trong tam giác vuông $A'AM$.",
      },
    ],
  },
];
