type Question = [string, string[], number, string];
export const questions: { name: string; items: Question[] }[] = [
  {
    name: 'Hình học không gian',
    items: [
      [
        'Cho hình chóp đều S.ABCD với tâm đáy O. Hình chiếu vuông góc của SC lên đáy là đoạn nào?',
        ['AC', 'OC', 'SO', 'BC'],
        1,
        'S chiếu xuống O, còn C thuộc đáy nên hình chiếu là OC.',
      ],
      [
        'Trong tứ diện ABCD, M và N lần lượt là trung điểm AB và AC. Nếu BC = 8 thì MN bằng bao nhiêu?',
        ['2', '8', '4', '16'],
        2,
        'MN là đường trung bình của tam giác ABC nên $MN=BC/2=4$.',
      ],
      [
        'Hình lập phương có cạnh bằng 2. Đường chéo của khối có độ dài bằng bao nhiêu?',
        ['$2 can(3)$', '$2 can(2)$', '4', '6'],
        0,
        'Bình phương độ dài đường chéo bằng $2^2+2^2+2^2=12$, vậy độ dài là $2 can(3)$.',
      ],
    ],
  },
  {
    name: 'Lượng giác',
    items: [
      [
        'Góc $150^\\circ$ bằng bao nhiêu radian?',
        ['$pi/6$', '$2 pi/3$', '$5 pi/6$', '$3 pi/4$'],
        2,
        'Đổi sang radian bằng cách nhân với $pi/180$. Kết quả là $5 pi/6$.',
      ],
      [
        'Tìm $\\cos 120^\\circ$.',
        ['$-1/2$', '$1/2$', '$-can(3)/2$', '$can(3)/2$'],
        0,
        'Hai góc bù nhau có cosin đối nhau, nên $\\cos 120^\\circ=-\\cos 60^\\circ=-1/2$.',
      ],
      [
        'Phương trình $\\sin x=1/2$ có bao nhiêu nghiệm trên đoạn $[0,2 pi]$?',
        ['1', '2', '3', '4'],
        1,
        'Hai nghiệm là $pi/6$ và $5 pi/6$.',
      ],
    ],
  },
  {
    name: 'Dãy số',
    items: [
      [
        'Cấp số cộng có $u_1=3$ và công sai $d=4$. Tìm $u_6$.',
        ['19', '23', '27', '24'],
        1,
        '$u_6=u_1+5d=3+20=23$.',
      ],
      [
        'Cấp số nhân có $u_1=2$ và công bội $q=-2$. Tìm $u_4$.',
        ['16', '8', '−8', '−16'],
        3,
        '$u_4=u_1 q^3=2(-2)^3=-16$.',
      ],
      [
        'Tổng 10 số nguyên dương lẻ đầu tiên bằng bao nhiêu?',
        ['100', '110', '90', '120'],
        0,
        '$S_{10}=10(1+19)/2=100$.',
      ],
    ],
  },
  {
    name: 'Giới hạn',
    items: [
      [
        'Tính $\\lim_{x\\to 2}\\frac{x^2-4}{x-2}$.',
        ['0', '2', '4', 'Không tồn tại'],
        2,
        'Khi $x\\ne 2$, phân thức bằng $x+2$, tiến đến 4 khi x tiến đến 2.',
      ],
      [
        'Tính $\\lim_{n\\to +\\infty}\\frac{3n+2}{2n+1}$.',
        ['$3/2$', '$2/3$', '0', '1'],
        0,
        'Chia cả tử và mẫu cho n. Hai số hạng $2/n$ và $1/n$ tiến đến 0, còn lại $3/2$.',
      ],
      [
        'Tính $\\lim_{x\\to 0^+}\\frac{1}{x}$.',
        ['0', '1', '$-\\infty$', '$+\\infty$'],
        3,
        'x dương và tiến về 0 nên nghịch đảo dương tăng không bị chặn.',
      ],
    ],
  },
  {
    name: 'Mũ và lôgarit',
    items: [
      ['Giải $2^{x+1}=16$.', ['2', '3', '4', '5'], 1, 'Vì $16=2^4$ nên $x+1=4$, suy ra $x=3$.'],
      ['Tính $\\log_3(1/9)$.', ['2', '−3', '−2', '1/2'], 2, '$1/9=3^{-2}$ nên kết quả là $-2$.'],
      [
        'Tìm điều kiện xác định của $y=\\ln(x-1)$.',
        ['$x>1$', '$x\\ge 1$', '$x<1$', '$x>0$'],
        0,
        'Biểu thức trong lôgarit phải dương nên $x-1>0$.',
      ],
    ],
  },
  {
    name: 'Đạo hàm',
    items: [
      [
        'Tính đạo hàm của $y=x^3-3x$.',
        ['$3x-3$', '$x^2-3$', '$3x^2-3$', '$3x^2$'],
        2,
        'Dùng quy tắc lũy thừa cho từng hạng, ta được $3x^2-3$.',
      ],
      [
        'Hệ số góc tiếp tuyến của $y=x^2$ tại $x=3$ bằng bao nhiêu?',
        ['3', '6', '9', '12'],
        1,
        '$y\\prime=2x$ nên tại 3 hệ số góc bằng 6.',
      ],
      [
        'Đạo hàm của $y=\\sin x$ là gì?',
        ['$\\cos x$', '$-\\sin x$', '$-\\cos x$', '$\\tan x$'],
        0,
        'Với x tính bằng radian, $(\\sin x)\\prime=\\cos x$.',
      ],
    ],
  },
  {
    name: 'Xác suất',
    items: [
      [
        'Tung hai đồng xu cân đối, độc lập. Xác suất có đúng một mặt ngửa bằng bao nhiêu?',
        ['1/4', '3/4', '1/2', '1'],
        2,
        'Có hai kết quả thuận lợi trong bốn kết quả đồng khả năng. Xác suất là 1/2.',
      ],
      [
        'Hai biến cố A, B xung khắc có xác suất lần lượt là 0,2 và 0,5. Tính xác suất hợp.',
        ['0,1', '0,7', '0,3', '1'],
        1,
        'Hai biến cố xung khắc có xác suất hợp là tổng hai xác suất, bằng 0,7.',
      ],
      [
        'Hai biến cố độc lập có xác suất 0,4 và 0,5. Xác suất để cả hai cùng xảy ra là bao nhiêu?',
        ['0,9', '0,1', '0,4', '0,2'],
        3,
        'Do độc lập, xác suất giao bằng tích hai xác suất, bằng 0,2.',
      ],
    ],
  },
  {
    name: 'Thống kê',
    items: [
      [
        'Giá trị đại diện của nhóm $[10,20)$ là bao nhiêu?',
        ['10', '15', '20', '30'],
        1,
        'Trung điểm của khoảng là $(10+20)/2=15$.',
      ],
      [
        'Hai nhóm $[0,10)$ và $[10,20)$ có tần số 3 và 1. Tính số trung bình của mẫu ghép nhóm.',
        ['7,5', '10', '5', '12,5'],
        0,
        'Dùng giá trị đại diện 5 và 15, ta có $(3\\cdot 5+15)/4=7{,}5$.',
      ],
      [
        'Ba nhóm liên tiếp có tần số 5, 12 và 8. Nhóm nào có tần số lớn nhất?',
        ['Nhóm 1', 'Nhóm 3', 'Nhóm 2', 'Cả ba'],
        2,
        'Vì 12 lớn hơn cả 5 và 8 nên nhóm 2 là nhóm chứa mốt khi các khoảng có độ dài bằng nhau.',
      ],
    ],
  },
];
