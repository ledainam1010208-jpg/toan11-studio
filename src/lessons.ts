import type { SolidPresetId } from './geometry/types';

export interface Lesson {
  solid: SolidPresetId;
  title: string;
  problem: string;
  steps: [string, string, string?][];
  hint: string;
}

export const lessons: Lesson[] = [
  {
    solid: 'pyramid_regular_square',
    title: 'Góc giữa đường thẳng và mặt phẳng',
    problem:
      'Cho hình chóp đều S.ABCD có đáy là hình vuông cạnh a, tâm O và chiều cao SO = a. Tính góc giữa cạnh bên SC và mặt phẳng (ABCD).',
    steps: [
      [
        'Xác định hình chiếu',
        'Vì $SO vuong (ABCD)$ và C nằm trên đáy nên hình chiếu vuông góc của SC lên đáy là OC.',
        'OC',
      ],
      [
        'Tính độ dài OC',
        'Đường chéo của hình vuông là $AC=a can(2)$. O là trung điểm AC nên $OC=\\frac{a can(2)}{2}$.',
        'AC',
      ],
      [
        'Tính góc cần tìm',
        'Trong tam giác SOC vuông tại O, $\\tan \\widehat{SCO}=\\frac{SO}{OC}=can(2)$. Vậy góc cần tìm xấp xỉ $54{,}74^\\circ$.',
        'SOC',
      ],
    ],
    hint: 'Hãy tìm hình chiếu của SC trên mặt đáy, sau đó xét tam giác vuông SOC.',
  },
  {
    solid: 'pyramid_sa_perp_square',
    title: 'Khoảng cách từ điểm đến đường thẳng',
    problem:
      'Cho hình chóp S.ABCD có đáy là hình vuông cạnh a, SA vuông góc với đáy và SA = a. Kẻ AH vuông góc SB tại H. Tính khoảng cách từ A đến SB.',
    hint: 'Thử viết diện tích tam giác SAB theo hai cách, lần lượt chọn AB và SB làm đáy.',
    steps: [
      ['Xác định khoảng cách', 'H thuộc SB và $AH vuong SB$ nên $d(A,SB)=AH$.', 'AH'],
      [
        'Tính cạnh huyền',
        'Tam giác SAB vuông tại A. Theo định lý Pythagore, $SB=can(SA^2+AB^2)=a can(2)$.',
        'SB',
      ],
      ['So sánh diện tích', 'Ta có $AH\\cdot SB=SA\\cdot AB$, suy ra $AH=\\frac{a can(2)}{2}$.', 'SAB'],
    ],
  },
  {
    solid: 'pyramid_parallelogram',
    title: 'Thiết diện qua ba trung điểm',
    problem:
      'Cho hình chóp S.ABCD có đáy là hình bình hành. Gọi M, N, P lần lượt là trung điểm của SA, SB và BC. Xác định thiết diện của hình chóp với mặt phẳng (MNP).',
    hint: 'Tìm đường thẳng qua P và song song với MN trong mặt phẳng đáy.',
    steps: [
      [
        'Tìm đường trung bình',
        'Trong tam giác SAB, M và N là hai trung điểm nên $MN songsong AB$ và $MN=AB/2$.',
        'MN',
      ],
      [
        'Tìm giao tuyến với đáy',
        'Qua P kẻ đường thẳng song song với AB cắt AD tại Q. Đây là giao tuyến của (MNP) và (ABCD). Q là trung điểm AD.',
        'PQ',
      ],
      [
        'Kết luận về thiết diện',
        'Nối Q với M và P với N. Thiết diện là hình thang MNPQ có hai đáy MN và PQ.',
        'MQ',
      ],
    ],
  },
  {
    solid: 'tetrahedron_sa_perp',
    title: 'Đường thẳng vuông góc với mặt phẳng',
    problem:
      'Cho hình chóp S.ABC có SA vuông góc với đáy. Gọi M là trung điểm BC. Chứng minh BC vuông góc với SA và tính SM biết SA = a, AM = 2a.',
    hint: 'Dùng quan hệ vuông góc của SA với mọi đường thẳng nằm trong mặt phẳng đáy.',
    steps: [
      ['Chứng minh vuông góc', 'Vì $BC\\subset(ABC)$ và $SA vuong (ABC)$ nên $SA vuong BC$.', 'BC'],
      ['Xét tam giác SAM', 'AM thuộc mặt phẳng đáy nên $SA vuong AM$. Tam giác SAM vuông tại A.', 'SAM'],
      ['Tính độ dài SM', 'Áp dụng định lý Pythagore, $SM=can(SA^2+AM^2)=a can(5)$.', 'SM'],
    ],
  },
  {
    solid: 'prism_right_triangle',
    title: 'Đường xiên trong lăng trụ đứng',
    problem:
      "Cho lăng trụ đứng ABC.A'B'C'. Gọi M là trung điểm BC, nối A'M. Biết AA' = 3 và AM = 4. Tính độ dài A'M.",
    hint: "Trong lăng trụ đứng, cạnh bên AA' vuông góc với mặt phẳng đáy.",
    steps: [
      ['Xác định chân đường cao', "A là hình chiếu vuông góc của A' lên (ABC)."],
      ['Xét tam giác vuông', "Vì $AM\\subset(ABC)$ nên $AA' vuong AM$. Tam giác A'AM vuông tại A.", 'AM'],
      ["Tính độ dài A'M", "Ta có $A'M=can(AA'^2+AM^2)=can(9+16)=5$."],
    ],
  },
  {
    solid: 'cube',
    title: 'Đường chéo hình lập phương',
    problem: "Cho hình lập phương ABCD.A'B'C'D' cạnh a. Nối AC và AC'. Tính độ dài đường chéo AC' theo a.",
    hint: "Tìm tam giác vuông có cạnh huyền AC' và một cạnh góc vuông là đường chéo mặt đáy.",
    steps: [
      ['Tính đường chéo đáy', 'ABCD là hình vuông cạnh a nên $AC=a can(2)$.', 'AC'],
      ['Xác định góc vuông', "Cạnh $CC' vuong (ABCD)$ nên $CC' vuong AC$."],
      ['Tính đường chéo khối', "Trong tam giác ACC' vuông tại C, $AC'=can(AC^2+CC'^2)=a can(3)$."],
    ],
  },
];
