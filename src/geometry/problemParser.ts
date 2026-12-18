import { areSkew, buildScene, planeThrough, planeHit, segmentHit } from './intersections';
import { vecLen, vecSub } from './visibility';
import { SOLID_PRESETS } from './solids';
import type { ConstructionItem, SolidPresetId } from './types';

export interface ParsedProblemResult {
  solidId: SolidPresetId;
  constructions: ConstructionItem[];
  detectedSummary: string[];
}

function normalizeVietnamese(raw: string): string {
  return raw
    .normalize('NFC')
    .replace(/∠\(\s*([A-Z']{2,4})\s*,\s*(\([A-Z']+\))\s*\)/g, 'góc giữa $1 và $2')
    .replace(/\u22A5|_|⊥/g, ' vuông góc ')
    .replace(/∥|\/\//g, ' song song ')
    .replace(/['’`′]/g, "'");
}

function parseFraction(numStr: string, denStr?: string): number {
  const n = parseFloat(numStr);
  if (!denStr) return n;
  const d = parseFloat(denStr);
  return d !== 0 ? n / d : NaN;
}

/**
 * Bộ phân tích đề bài Hình học không gian Toán 11 (chạy tức thì < 5ms, 100% offline).
 * Hỗ trợ:
 * - Nhận diện khối: chóp S.ABCD (SA ⊥ đáy / chóp đều / hình bình hành), chóp S.ABC, lăng trụ đứng, lập phương.
 * - Trung điểm: "M là trung điểm SC", "M, N, P lần lượt là trung điểm của SA, SB, BC".
 * - Chia tỉ lệ: "M thuộc SA sao cho SM = 1/3 SA", "SM = 2/3 SA".
 * - Hạ vuông góc: "AH vuông góc SB", "hình chiếu của A lên SB là H", "kẻ AH vuông góc (SBC)".
 * - Nối đoạn & mặt phẳng & thiết diện: "nối AM", "mặt phẳng (SAC)", "thiết diện ... (MNP)".
 * - Góc đường và mặt: "góc giữa SC và (ABCD)".
 */
export function parseGeometryProblem(rawText: string): ParsedProblemResult {
  const text = normalizeVietnamese(rawText)
    .replace(
      /\b([A-Z]'?)([A-Z])\s*vuông\s*góc\s*(?:với\s*)?\(([A-Z']{3,8})\)/g,
      (original, from, foot, plane) =>
        plane.includes(foot) || foot === 'O'
          ? original
          : 'hình chiếu của ' + from + ' lên (' + plane + ') là ' + foot
    )
    .replace(/\b([A-Z])\s+(?:và|va)\s+([A-Z])\s+(?=lần lượt|lan luot)/g, '$1, $2 ');
  const lower = text.toLowerCase();
  const summary: string[] = [];

  // 1. Nhận diện loại khối chuẩn
  let solidId: SolidPresetId = 'pyramid_sa_perp_square';

  if (/lập\s*phương|lap\s*phuong/.test(lower)) {
    solidId = 'cube';
    summary.push("Khối: Hình lập phương ABCD.A'B'C'D'");
  } else if (/lăng\s*trụ|lang\s*tru|a'b'c'/.test(lower)) {
    solidId = 'prism_right_triangle';
    summary.push("Khối: Lăng trụ đứng ABC.A'B'C'");
  } else if (/tứ\s*diện|tu\s*dien|s\.abc\b(?!d)/.test(lower)) {
    solidId = 'tetrahedron_sa_perp';
    summary.push('Khối: Chóp tam giác S.ABC (SA ⊥ đáy)');
  } else if (
    /chóp\s*(tứ\s*giác\s*)?đều|chop\s*(tu\s*giac\s*)?deu|so\s*(vuông\s*góc|vuong\s*goc)/.test(lower)
  ) {
    solidId = 'pyramid_regular_square';
    summary.push('Khối: Chóp đều S.ABCD (SO ⊥ đáy)');
  } else if (
    /(hình\s*bình\s*hành|hinh\s*binh\s*hanh|hình\s*thang|hinh\s*thang)/.test(lower) &&
    !/sa\s*(vuông\s*góc|vuong\s*goc)/.test(lower)
  ) {
    solidId = 'pyramid_parallelogram';
    summary.push('Khối: Chóp S.ABCD (Đáy hình bình hành)');
  } else if (/sa\s*(vuông\s*góc|vuong\s*goc)/.test(lower)) {
    solidId = 'pyramid_sa_perp_square';
    summary.push('Khối: Chóp S.ABCD (SA ⊥ đáy vuông)');
  } else if (/s\.abcd/.test(lower)) {
    solidId = 'pyramid_parallelogram';
    summary.push('Khối: Chóp S.ABCD');
  } else {
    summary.push('Khối mặc định: Chóp S.ABCD (SA ⊥ đáy vuông)');
  }

  const solid = SOLID_PRESETS[solidId];
  const knownPoints = new Set<string>(Object.keys(solid.vertices));
  const constructions: ConstructionItem[] = [];
  const addedPointLabels = new Set<string>();
  const addedEdgeKeys = new Set<string>();
  let seq = 1;

  const palette = ['#ea721d', '#027ecd', '#07987c', '#fb7185'];

  const aliases = new Map<string, string>();
  function splitTwoPoints(segToken: string): [string, string] | null {
    // Tách chuỗi 2 tên đỉnh (hỗ trợ A', B', C', D')
    const tokens = segToken.match(/[A-Z]'?/g);
    if (!tokens || tokens.length !== 2) return null;
    tokens[0] = aliases.get(tokens[0]) ?? tokens[0];
    tokens[1] = aliases.get(tokens[1]) ?? tokens[1];
    if (!knownPoints.has(tokens[0]) || !knownPoints.has(tokens[1])) return null;
    if (tokens[0] === tokens[1]) return null;
    return [tokens[0], tokens[1]];
  }

  function addRatioPoint(label: string, from: string, to: string, ratio: number, desc: string) {
    if (knownPoints.has(label) || addedPointLabels.has(label)) return;
    knownPoints.add(label);
    addedPointLabels.add(label);
    constructions.push({
      id: `auto-${seq++}`,
      kind: 'point_ratio',
      label,
      from,
      to,
      ratio,
      color: '#ea721d',
      step: 0,
    });
    summary.push(desc);
  }

  function addSegment(a: string, b: string, color: string, dashed = false, desc?: string) {
    if (!knownPoints.has(a) || !knownPoints.has(b) || a === b) return;
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (
      addedEdgeKeys.has(key) ||
      constructions.some(
        (item) =>
          (item.kind === 'perpendicular_line' || item.kind === 'perpendicular_plane') &&
          item.from === a &&
          item.label === b
      )
    )
      return;
    addedEdgeKeys.add(key);
    constructions.push({
      id: `auto-${seq++}`,
      kind: 'segment',
      from: a,
      to: b,
      color,
      dashed,
      step: 0,
    });
    if (desc) summary.push(desc);
  }

  // 2. Trung điểm nhóm: "M, N, P lần lượt là trung điểm của SA, SB và BC"
  const groupMidRegex =
    /\b([A-Z](?:\s*,\s*[A-Z])+)(?:\s*(?:và|va)\s*([A-Z]))?\s+(?:lần\s*lượt\s+|lan\s*luot\s+)?(?:là\s+|la\s+)?(?:trung\s*điểm|trung\s*diem)\s*(?:của\s*|cua\s*)?(?:các\s*cạnh\s*|cac\s*canh\s*|đoạn\s*|doan\s*)?([A-Z]'?[A-Z]'?(?:\s*(?:,|và|va)\s*[A-Z]'?[A-Z]'?)+)/g;
  let m: RegExpExecArray | null;
  while ((m = groupMidRegex.exec(text)) !== null) {
    const labels = m[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (m[2]) labels.push(m[2].trim());
    const segs = m[3]
      .split(/\s*(?:,|và|va)\s*/i)
      .map((s) => s.trim())
      .filter(Boolean);
    const count = Math.min(labels.length, segs.length);
    for (let i = 0; i < count; i++) {
      const pair = splitTwoPoints(segs[i]);
      if (pair) {
        addRatioPoint(labels[i], pair[0], pair[1], 0.5, `${labels[i]} = trung điểm ${pair[0]}${pair[1]}`);
      }
    }
  }

  // 3. Trung điểm đơn: "M là trung điểm của SC" / "trung điểm M của BC"
  const singleMidA =
    /\b([A-Z])\s+(?:là\s+|la\s+)?(?:trung\s*điểm|trung\s*diem)\s*(?:của\s*|cua\s*)?(?:cạnh\s*|canh\s*|đoạn\s*|doan\s*)?([A-Z]'?[A-Z]'?)(?![A-Z'])/g;
  while ((m = singleMidA.exec(text)) !== null) {
    const pair = splitTwoPoints(m[2]);
    if (pair) {
      addRatioPoint(m[1], pair[0], pair[1], 0.5, `${m[1]} = trung điểm ${pair[0]}${pair[1]}`);
    }
  }

  const singleMidB =
    /(?:trung\s*điểm|trung\s*diem)\s+([A-Z])\s+(?:của\s*|cua\s*)(?:cạnh\s*|canh\s*|đoạn\s*|doan\s*)?([A-Z]'?[A-Z]'?)(?![A-Z'])/g;
  while ((m = singleMidB.exec(text)) !== null) {
    const pair = splitTwoPoints(m[2]);
    if (pair) {
      addRatioPoint(m[1], pair[0], pair[1], 0.5, `${m[1]} = trung điểm ${pair[0]}${pair[1]}`);
    }
  }

  // 4. Điểm chia tỉ lệ: "SM = 1/3 SA" hoặc "AM = 2/3 AC"
  const ratioRegex =
    /\b([A-Z]'?)([A-Z])\s*=\s*(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+(?:\.\d+)?))?\s*([A-Z]'?[A-Z]'?)(?![A-Z'])/g;
  while ((m = ratioRegex.exec(text)) !== null) {
    const fromPt = m[1];
    const newPt = m[2];
    const k = parseFraction(m[3], m[4]);
    const pair = splitTwoPoints(m[5]);
    if (pair && k > 0 && k < 1 && !knownPoints.has(newPt)) {
      if (pair[0] === fromPt) {
        addRatioPoint(
          newPt,
          pair[0],
          pair[1],
          k,
          `${newPt} chia ${pair[0]}${pair[1]} tỉ lệ ${m[3]}${m[4] ? '/' + m[4] : ''}`
        );
      } else if (pair[1] === fromPt) {
        addRatioPoint(
          newPt,
          pair[1],
          pair[0],
          k,
          `${newPt} chia ${pair[1]}${pair[0]} tỉ lệ ${m[3]}${m[4] ? '/' + m[4] : ''}`
        );
      }
    }
  }

  // Bind named crossings to the same source pairs as interactive drawing.
  const namedHit =
    /(?:\b([A-Z])\s*=\s*)?(?<![A-Z'])([A-Z]'?[A-Z]'?)\s*∩\s*(\([A-Z']{3,8}\)|[A-Z]'?[A-Z]'?)(?![A-Z'])/g;
  while ((m = namedHit.exec(text)) !== null) {
    const [, label, left, right] = m;
    const a = splitTwoPoints(left);
    if (!a) continue;
    const { points } = buildScene(solid, constructions);
    const start = points[a[0]],
      end = points[a[1]];
    if (!start || !end) continue;
    let hit;
    let skew = false;
    if (right.startsWith('(')) {
      const ids = right.match(/[A-Z]'?/g);
      if (!ids || ids.length < 3 || ids.some((id) => !points[id])) continue;
      const plane = planeThrough(points[ids[0]], points[ids[1]], points[ids[2]]);
      if (plane) hit = planeHit(start, end, plane);
      if (
        !constructions.some((it) => it.kind === 'plane_highlight' && it.vertexIds.join('') === ids.join(''))
      )
        constructions.push({
          id: 'auto-' + seq++,
          kind: 'plane_highlight',
          vertexIds: ids,
          color: palette[1],
          step: 0,
        });
    } else {
      const b = splitTwoPoints(right);
      if (!b || !points[b[0]] || !points[b[1]]) continue;
      hit = segmentHit(start, end, points[b[0]], points[b[1]]);
      skew = areSkew(start, end, points[b[0]], points[b[1]]);
      addSegment(...b, palette[1]);
    }
    addSegment(...a, palette[0]);
    const scene = buildScene(solid, constructions);
    if (!hit) {
      summary.push(
        left +
          ' và ' +
          right +
          (skew ? ' chéo nhau, không có giao điểm' : ' không có giao điểm duy nhất trên đoạn')
      );
      continue;
    }
    const pos = hit;
    const existing = Object.keys(scene.points).find((id) => vecLen(vecSub(pos, scene.points[id])) < 1e-7);
    if (!existing) continue;
    const auto = scene.intersections.find((i) => i.label === existing);
    let name = existing;
    if (auto && !knownPoints.has(existing)) {
      name = label && !scene.points[label] && !knownPoints.has(label) ? label : existing;
      constructions.push({ ...auto, id: 'hit:' + name, label: name });
    }
    if (label && !knownPoints.has(label)) aliases.set(label, name);
    knownPoints.add(name);
    summary.push(name + ' = ' + left + ' ∩ ' + right);
  }

  // 5. Hạ đường vuông góc lên cạnh: "AH vuông góc SB" / "hình chiếu của A lên SB là H"
  const perpLineA =
    /(?:kẻ|ke|hạ|ha|gọi|goi|dựng|dung)?\s*\b([A-Z]'?)([A-Z])\s+(?:vuông\s*góc|vuong\s*goc)\s*(?:với\s*|voi\s*)?([A-Z]'?[A-Z]'?)(?![A-Z'])/g;
  while ((m = perpLineA.exec(text)) !== null) {
    const startPt = m[1];
    const footPt = m[2];
    const targetSeg = splitTwoPoints(m[3]);
    if (knownPoints.has(startPt) && !knownPoints.has(footPt) && targetSeg) {
      knownPoints.add(footPt);
      constructions.push({
        id: `auto-${seq++}`,
        kind: 'perpendicular_line',
        label: footPt,
        from: startPt,
        lineA: targetSeg[0],
        lineB: targetSeg[1],
        color: '#07987c',
        step: 0,
      });
      summary.push(`Hạ ${startPt}${footPt} ⊥ ${targetSeg[0]}${targetSeg[1]}`);
    }
  }

  const projRegex =
    /(?:hình\s*chiếu|hinh\s*chieu)\s*(?:vuông\s*góc\s*)?(?:của\s*|cua\s*)([A-Z]'?)\s+(?:lên|len|xuống|xuong)\s+(?:\(([A-Z']{3,8})\)|([A-Z]'?[A-Z]'?))\s*(?:là\s*|la\s*)?([A-Z])?/g;
  while ((m = projRegex.exec(text)) !== null) {
    const startPt = m[1];
    const planeStr = m[2];
    const lineStr = m[3];
    const footPt = m[4] || 'H';
    if (!knownPoints.has(startPt) || knownPoints.has(footPt)) continue;

    if (planeStr) {
      const pts = planeStr.match(/[A-Z]'?/g);
      if (pts && pts.length >= 3 && pts.every((p) => knownPoints.has(p))) {
        knownPoints.add(footPt);
        constructions.push({
          id: `auto-${seq++}`,
          kind: 'perpendicular_plane',
          label: footPt,
          from: startPt,
          planeA: pts[0],
          planeB: pts[1],
          planeC: pts[2],
          color: '#07987c',
          step: 0,
        });
        summary.push(`Hạ ${startPt}${footPt} ⊥ (${planeStr})`);
      }
    } else if (lineStr) {
      const pair = splitTwoPoints(lineStr);
      if (pair) {
        knownPoints.add(footPt);
        constructions.push({
          id: `auto-${seq++}`,
          kind: 'perpendicular_line',
          label: footPt,
          from: startPt,
          lineA: pair[0],
          lineB: pair[1],
          color: '#07987c',
          step: 0,
        });
        summary.push(`Hạ ${startPt}${footPt} ⊥ ${pair[0]}${pair[1]}`);
      }
    }
  }

  // 6. Nối các đoạn tường minh ("nối AM, MN")
  const connectRegex =
    /(?:nối|noi|kẻ|ke|đoạn|doan)\s+([A-Z]'?[A-Z]'?(?:\s*(?:,|và|va)\s*[A-Z]'?[A-Z]'?)*)/gi;
  while ((m = connectRegex.exec(text)) !== null) {
    const segTokens = m[1].split(/\s*(?:,|và|va)\s*/i).map((s) => s.trim());
    segTokens.forEach((tok, idx) => {
      const pair = splitTwoPoints(tok);
      if (pair) {
        addSegment(pair[0], pair[1], palette[idx % palette.length], false, `Nối ${pair[0]}${pair[1]}`);
      }
    });
  }

  // 7. Thiết diện: "thiết diện ... (MNP)" hoặc "cắt bởi mặt phẳng (MNP)"
  const sliceRegex = /(?:thiết\s*diện|thiet\s*dien|cắt\s*bởi|cat\s*boi)[^.?!\n]{0,60}?\(([A-Z']{3,8})\)/gi;
  let hasCrossSection = false;
  while ((m = sliceRegex.exec(text)) !== null) {
    const pts = m[1].match(/[A-Z]'?/g);
    if (pts && pts.length >= 3 && pts.slice(0, 3).every((p) => knownPoints.has(p))) {
      constructions.push({
        id: `auto-${seq++}`,
        kind: 'cross_section',
        pointIds: [pts[0], pts[1], pts[2]],
        offset: 0,
        color: '#fb7185',
        step: 0,
      });
      summary.push(`Thiết diện cắt bởi (${pts.slice(0, 3).join('')})`);
      hasCrossSection = true;
      break;
    }
  }

  // 8. Tô các mặt phẳng được nhắc đến trong ngoặc đơn (trừ mặt đáy ABCD nếu không cần)
  if (!hasCrossSection) {
    const planeRegex = /\(([A-Z']{3,8})\)/g;
    const seenPlanes = new Set(
      constructions.flatMap((it) => (it.kind === 'plane_highlight' ? [it.vertexIds.join('')] : []))
    );
    while ((m = planeRegex.exec(text)) !== null) {
      const rawPlane = m[1];
      if (!text.includes('∩') && (rawPlane === 'ABCD' || rawPlane === 'ABC')) continue;
      if (seenPlanes.has(rawPlane)) continue;
      const pts = rawPlane.match(/[A-Z]'?/g);
      if (pts && pts.length >= 3 && pts.every((p) => knownPoints.has(p))) {
        seenPlanes.add(rawPlane);
        constructions.push({
          id: `auto-${seq++}`,
          kind: 'plane_highlight',
          vertexIds: pts,
          color: seenPlanes.size === 1 ? '#027ecd' : '#ea721d',
          step: 0,
        });
        summary.push(`Tô mặt phẳng (${rawPlane})`);
        if (seenPlanes.size >= 2) break;
      }
    }
  }

  // 9. Góc giữa đường SC và đáy (ABCD) -> tự kẻ đường chéo hình chiếu AC nếu SA ⊥ đáy
  const angleLineBase =
    /(?:góc|goc)\s*(?:giữa|giua)\s*(?:đường\s*thẳng\s*)?([A-Z]'?[A-Z]'?)\s*(?:và|va)\s*(?:mặt\s*phẳng\s*|đáy\s*)?\((ABCD|ABC)\)/i;
  const angMatch = angleLineBase.exec(text);
  if (angMatch && (solidId === 'pyramid_sa_perp_square' || solidId === 'tetrahedron_sa_perp')) {
    const pair = splitTwoPoints(angMatch[1]);
    if (pair && pair.includes('S')) {
      const other = pair[0] === 'S' ? pair[1] : pair[0];
      if (other !== 'A' && knownPoints.has(other)) {
        addSegment('A', other, '#ea721d', true, `Hình chiếu A${other} của S${other} lên đáy`);
      }
    }
  }

  return {
    solidId,
    constructions,
    detectedSummary: summary,
  };
}
