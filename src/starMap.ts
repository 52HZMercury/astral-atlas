import { planets } from "./data.ts";
import { catalogStars } from "./starCatalog.ts";

export type MapKind = "sun" | "planet" | "star" | "spacecraft";
export type MapMode = "inner" | "outer" | "heliosphere" | "stars";

export type MapObject = {
  id: string;
  name: string;
  en: string;
  kind: MapKind;
  color: string;
  size: number;
  au: number;
  meta: string;
  description: string;
  link?: { href: string; label: string; external?: boolean };
  solar?: [number, number, number];
  stellar?: [number, number, number];
  starSize?: number;
};

export type SceneObject = MapObject & {
  position: [number, number, number];
  radius: number;
};

export const AU_PER_LY = 63241.077;
const AU_KM = 149_597_870.7;
const OBLIQUITY = (23.4392911 * Math.PI) / 180;

export const solarPosition = (
  au: number,
  angle: number,
): [number, number, number] => [
  Math.cos(angle) * au,
  0,
  Math.sin(angle) * au,
];

export function raDecToEcliptic(raHours: number, decDegrees: number) {
  const ra = (raHours * 15 * Math.PI) / 180;
  const dec = (decDegrees * Math.PI) / 180;
  return {
    lon: Math.atan2(
      Math.sin(dec) * Math.sin(OBLIQUITY) +
        Math.cos(dec) * Math.cos(OBLIQUITY) * Math.sin(ra),
      Math.cos(dec) * Math.cos(ra),
    ),
    lat: Math.asin(
      Math.sin(dec) * Math.cos(OBLIQUITY) -
        Math.cos(dec) * Math.sin(OBLIQUITY) * Math.sin(ra),
    ),
  };
}

export function skyDirection(
  raHours: number,
  decDegrees: number,
): [number, number, number] {
  const { lon, lat } = raDecToEcliptic(raHours, decDegrees);
  return [
    Math.cos(lat) * Math.cos(lon),
    Math.sin(lat),
    Math.cos(lat) * Math.sin(lon),
  ];
}

export function solarSkyPosition(
  au: number,
  raHours: number,
  decDegrees: number,
): [number, number, number] {
  const [x, y, z] = skyDirection(raHours, decDegrees);
  return [x * au, y * au, z * au];
}

export const stellarPosition = (
  ly: number,
  raHours: number,
  decDegrees: number,
): [number, number, number] => {
  const [x, y, z] = skyDirection(raHours, decDegrees);
  return [x * ly, y * ly, z * ly];
};

const SPECTRAL_COLORS: Record<string, string> = {
  O: "#9db4ff",
  B: "#aec8ff",
  A: "#d3e0ff",
  F: "#f5f6ff",
  G: "#ffe3a8",
  K: "#ffc08a",
  M: "#ff7e55",
  D: "#e8f0ff",
  L: "#c47a5a",
  T: "#9c5b46",
  Y: "#7d4a3a",
};

// HYG spectral strings can be prefixed ("dM5", "sdM4") or use white-dwarf
// classes ("DA2"), so pick the actual class instead of the first character.
export function spectralClass(spectral: string) {
  const s = spectral.trim();
  if (/^D[A-Z]/.test(s)) return "D";
  const heavy = s.match(/[OBAFGKM]/);
  if (heavy) return heavy[0];
  const light = s.match(/[obafgkm]/);
  return light ? light[0].toUpperCase() : "?";
}

export const spectralColor = (spectral: string) =>
  SPECTRAL_COLORS[spectralClass(spectral)] ?? "#dbe5f0";

const BV_STOPS: [number, [number, number, number]][] = [
  [-0.4, [157, 180, 255]],
  [0, [220, 232, 255]],
  [0.4, [255, 245, 225]],
  [0.65, [255, 227, 168]],
  [1, [255, 192, 138]],
  [1.5, [255, 150, 102]],
  [2, [255, 111, 77]],
  [2.6, [225, 85, 60]],
];

function bvColor(bv: number) {
  const value = Math.max(-0.4, Math.min(2.6, bv));
  let lower = BV_STOPS[0];
  let upper = BV_STOPS[BV_STOPS.length - 1];
  for (let i = 1; i < BV_STOPS.length; i++) {
    if (value <= BV_STOPS[i][0]) {
      lower = BV_STOPS[i - 1];
      upper = BV_STOPS[i];
      break;
    }
  }
  const t = (value - lower[0]) / (upper[0] - lower[0] || 1);
  const rgb = lower[1].map((channel, i) =>
    Math.round(channel + (upper[1][i] - channel) * t),
  );
  return `#${rgb.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export function spectralBv(spectral: string) {
  const classLetter = spectralClass(spectral);
  const anchors: Record<string, [number, number]> = {
    O: [-0.33, -0.3],
    B: [-0.3, -0.12],
    A: [0, 0.25],
    F: [0.3, 0.5],
    G: [0.58, 0.78],
    K: [0.8, 1.35],
    M: [1.4, 2],
    D: [0, 0.1],
  };
  const [start, end] = anchors[classLetter] ?? [0.58, 0.78];
  const subtype = Number(spectral.match(/[OBAFGKM]\s*(\d(?:\.\d)?)/)?.[1] ?? 5);
  return start + ((end - start) * Math.min(subtype, 9)) / 9;
}

// B-V (when available) gives each star an individual measured tint; the
// spectral type provides a fallback for curated entries without a colour index.
export function starColor(spectral: string, ci?: number) {
  return bvColor(Number.isFinite(ci) ? (ci as number) : spectralBv(spectral));
}

export function starMarkerSize(spectral: string) {
  const sizes: Record<string, number> = {
    O: 0.3,
    B: 0.28,
    A: 0.25,
    F: 0.23,
    G: 0.21,
    K: 0.18,
    D: 0.16,
  };
  return sizes[spectralClass(spectral)] ?? 0.15;
}

export type NearbyStar = {
  id: string;
  name: string;
  en: string;
  ly: number;
  ra: number;
  dec: number;
  spectral: string;
  ci?: number;
  description: string;
};

// Distances, coordinates and spectral types: NASA/ESA and Gaia public data,
// rounded for display. Sorted from nearest to farthest.
export const curatedStars: NearbyStar[] = [
  {
    id: "alpha-centauri", name: "半人马座 α", en: "ALPHA CENTAURI", ly: 4.37,
    ra: 14.660, dec: -60.834, spectral: "G2V + K1V + M5.5Ve",
    description: "最近的恒星系统，由半人马座 α A、B 两颗类太阳恒星与更近的比邻星组成。",
  },
  {
    id: "barnards-star", name: "巴纳德星", en: "BARNARD'S STAR", ly: 5.96,
    ra: 17.963, dec: 4.693, spectral: "M4.0V",
    description: "一颗红矮星，具有已知最快的恒星自行之一，每年在天球上移动约 10.3 角秒。",
  },
  {
    id: "wolf-359", name: "沃尔夫 359", en: "WOLF 359", ly: 7.86,
    ra: 10.941, dec: 7.015, spectral: "M6.0V",
    description: "距离约 7.9 光年的暗弱红矮星，这类恒星是太阳附近最常见的恒星类型。",
  },
  {
    id: "lalande-21185", name: "拉朗德 21185", en: "LALANDE 21185", ly: 8.30,
    ra: 11.056, dec: 35.970, spectral: "M2.0V",
    description: "北天较明亮的红矮星之一，周围已发现系外行星候选。",
  },
  {
    id: "sirius", name: "天狼星", en: "SIRIUS", ly: 8.60,
    ra: 6.752, dec: -16.716, spectral: "A1V + DA2",
    description: "夜空最明亮的恒星，主星旁有一颗白矮星伴星。",
  },
  {
    id: "luyten-726-8", name: "吕滕 726-8", en: "LUYTEN 726-8", ly: 8.73,
    ra: 1.650, dec: -17.950, spectral: "M5.5V + M5.5V",
    description: "两颗红矮星组成的双星系统，其中 UV Ceti 是耀星的原型。",
  },
  {
    id: "ross-154", name: "罗斯 154", en: "ROSS 154", ly: 9.70,
    ra: 18.830, dec: -23.836, spectral: "M3.5V",
    description: "位于人马座方向的邻近红矮星，距离约 9.7 光年。",
  },
  {
    id: "ross-248", name: "罗斯 248", en: "ROSS 248", ly: 10.30,
    ra: 23.698, dec: 44.175, spectral: "M5.5V",
    description: "一颗红矮星，约三万六千年后会从距离太阳约 3 光年的地方经过。",
  },
  {
    id: "epsilon-eridani", name: "波江座 ε", en: "EPSILON ERIDANI", ly: 10.47,
    ra: 3.548, dec: -9.458, spectral: "K2V",
    description: "年轻的 K 型恒星，拥有尘埃盘和已确认的系外行星。",
  },
  {
    id: "lacaille-9352", name: "拉卡伊 9352", en: "LACAILLE 9352", ly: 10.72,
    ra: 23.098, dec: -35.853, spectral: "M0.5V",
    description: "南天的红矮星，周围已发现多颗系外行星。",
  },
  {
    id: "ross-128", name: "罗斯 128", en: "ROSS 128", ly: 11.01,
    ra: 11.795, dec: 0.804, spectral: "M4.0V",
    description: "一颗红矮星，2017 年曾探测到来自其方向的射电爆发。",
  },
  {
    id: "ez-aquarii", name: "宝瓶座 EZ", en: "EZ AQUARII", ly: 11.10,
    ra: 22.643, dec: -15.300, spectral: "M5V + M5V + M",
    description: "三颗红矮星组成的邻近三合星系统。",
  },
  {
    id: "61-cygni", name: "天鹅座 61", en: "61 CYGNI", ly: 11.40,
    ra: 21.115, dec: 38.750, spectral: "K5V + K7V",
    description: "1838 年，贝塞尔首次测得它的恒星视差，为恒星距离测量打开道路。",
  },
  {
    id: "procyon", name: "南河三", en: "PROCYON", ly: 11.46,
    ra: 7.655, dec: 5.225, spectral: "F5IV-V + DA",
    description: "小犬座最亮星，与一颗白矮星伴星组成双星系统。",
  },
  {
    id: "tau-ceti", name: "天仓五", en: "TAU CETI", ly: 11.91,
    ra: 1.734, dec: -15.938, spectral: "G8V",
    description: "类似太阳的 G 型恒星，周围有尘埃盘和系外行星候选。",
  },
  {
    id: "luytens-star", name: "吕滕星", en: "LUYTEN'S STAR", ly: 12.36,
    ra: 7.457, dec: 5.226, spectral: "M3.5V",
    description: "位于小犬座的红矮星，拥有一颗位于宜居带的候选行星。",
  },
  {
    id: "teegardens-star", name: "蒂加登星", en: "TEEGARDEN'S STAR", ly: 12.50,
    ra: 2.884, dec: 16.881, spectral: "M7V",
    description: "距离约 12.5 光年的红矮星，已发现多颗接近地球质量的行星。",
  },
  {
    id: "kapteyns-star", name: "卡普坦星", en: "KAPTEYN'S STAR", ly: 12.83,
    ra: 5.195, dec: -45.018, spectral: "M1V",
    description: "一颗高速红矮星，运动方向与银河系盘面恒星明显不同。",
  },
  {
    id: "lacaille-8760", name: "拉卡伊 8760", en: "LACAILLE 8760", ly: 12.95,
    ra: 21.288, dec: -38.868, spectral: "M0V",
    description: "南天红矮星，又称 AX Microscopii，是距离较近的耀星之一。",
  },
  {
    id: "kruger-60", name: "克鲁格 60", en: "KRUGER 60", ly: 13.08,
    ra: 22.467, dec: 57.697, spectral: "M3V + M4V",
    description: "仙王座方向的红矮星双星，两颗成员互相绕转。",
  },
  {
    id: "ross-614", name: "罗斯 614", en: "ROSS 614", ly: 13.35,
    ra: 6.490, dec: -2.814, spectral: "M4.5V + M8V",
    description: "红矮星双星系统，伴星质量很低、亮度微弱。",
  },
  {
    id: "wolf-1061", name: "沃尔夫 1061", en: "WOLF 1061", ly: 14.05,
    ra: 16.505, dec: -12.663, spectral: "M3V",
    description: "蛇夫座方向的红矮星，拥有多颗超级地球候选。",
  },
  {
    id: "van-maanens-star", name: "范马南星", en: "VAN MAANEN'S STAR", ly: 14.07,
    ra: 0.819, dec: 5.389, spectral: "DZ8",
    description: "一颗孤立的白矮星，是距离太阳最近的白矮星之一。",
  },
  {
    id: "gliese-1", name: "格利泽 1", en: "GLIESE 1", ly: 14.22,
    ra: 0.090, dec: -37.358, spectral: "M1.5V",
    description: "南天红矮星，也称 CD−37 15492，距离约 14.2 光年。",
  },
  {
    id: "wolf-424", name: "沃尔夫 424", en: "WOLF 424", ly: 14.31,
    ra: 12.555, dec: 9.021, spectral: "M5.5V + M7V",
    description: "两颗红矮星组成的双星系统，轨道周期约 16 年。",
  },
  {
    id: "tz-arietis", name: "白羊座 TZ", en: "TZ ARIETIS", ly: 14.58,
    ra: 2.004, dec: 13.052, spectral: "M4.5V",
    description: "一颗耀发红矮星，亮度会因恒星活动短暂变化。",
  },
  {
    id: "gliese-687", name: "格利泽 687", en: "GLIESE 687", ly: 14.79,
    ra: 17.607, dec: 68.339, spectral: "M3V",
    description: "天龙座方向的红矮星，拥有一颗已知的系外行星。",
  },
  {
    id: "gliese-674", name: "格利泽 674", en: "GLIESE 674", ly: 14.84,
    ra: 17.478, dec: -46.895, spectral: "M2.5V",
    description: "南天红矮星，拥有一颗超级地球候选。",
  },
  {
    id: "lhs-292", name: "LHS 292", en: "LHS 292", ly: 14.89,
    ra: 10.804, dec: -11.336, spectral: "M6.5V",
    description: "一颗暗弱的红矮星，是太阳附近常见的低质量恒星。",
  },
  {
    id: "gliese-876", name: "格利泽 876", en: "GLIESE 876", ly: 15.24,
    ra: 22.888, dec: -14.264, spectral: "M4V",
    description: "红矮星，拥有多颗行星，是最早发现行星的红矮星之一。",
  },
  {
    id: "40-eridani", name: "波江座 40", en: "40 ERIDANI", ly: 16.34,
    ra: 4.255, dec: -7.653, spectral: "K0.5V + DA + M4.5V",
    description: "三合星系统：一颗 K 型主星、一颗白矮星和一颗红矮星。40 Eridani B 是最早被发现的白矮星之一。",
  },
  {
    id: "70-ophiuchi", name: "蛇夫座 70", en: "70 OPHIUCHI", ly: 16.59,
    ra: 18.091, dec: 2.500, spectral: "K0V + K4V",
    description: "两颗 K 型恒星组成的双星系统，位于蛇夫座。",
  },
  {
    id: "altair", name: "河鼓二", en: "ALTAIR", ly: 16.73,
    ra: 19.846, dec: 8.868, spectral: "A7V",
    description: "天鹰座最亮星，自转极快，赤道明显鼓起。",
  },
  {
    id: "sigma-draconis", name: "天龙座 σ", en: "SIGMA DRACONIS", ly: 18.80,
    ra: 19.539, dec: 69.661, spectral: "K0V",
    description: "天龙座的 K 型主序星，距离约 18.8 光年。",
  },
  {
    id: "eta-cassiopeiae", name: "仙后座 η", en: "ETA CASSIOPEIAE", ly: 19.42,
    ra: 0.818, dec: 57.815, spectral: "G0V + K7V",
    description: "仙后座的双星系统，主星是类似太阳的 G 型恒星。",
  },
  {
    id: "82-g-eridani", name: "波江座 82 G", en: "82 G. ERIDANI", ly: 19.71,
    ra: 3.332, dec: -43.070, spectral: "G8V",
    description: "类太阳恒星，周围已发现多颗系外行星。",
  },
  {
    id: "delta-pavonis", name: "孔雀座 δ", en: "DELTA PAVONIS", ly: 19.92,
    ra: 20.145, dec: -66.182, spectral: "G8IV",
    description: "孔雀座的 G 型次巨星，可能是太阳未来演化阶段的参照。",
  },
  {
    id: "gliese-581", name: "格利泽 581", en: "GLIESE 581", ly: 20.55,
    ra: 15.324, dec: -7.722, spectral: "M3V",
    description: "天秤座方向的红矮星，拥有多颗行星，早期曾引发宜居带讨论。",
  },
];

export const nearbyStars: NearbyStar[] = [...curatedStars, ...catalogStars].sort(
  (a, b) => a.ly - b.ly,
);

const planetAngles = [0.45, 1.72, 2.95, 4.15, 5.35, 1.18, 2.48, 3.75];
const nasaPlanetSlugs = [
  "mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune",
];

const sun: MapObject = {
  id: "sun", name: "太阳", en: "SUN", kind: "sun", color: "#ffcf87",
  size: 696_340 / AU_KM, starSize: 0.26, au: 0,
  meta: "太阳系中心 · G2V 主序星",
  description: "太阳系的引力中心与主要光源，也是离我们最近的恒星。",
  link: { href: "https://science.nasa.gov/sun/", label: "NASA 太阳档案", external: true },
  solar: [0, 0, 0], stellar: [0, 0, 0],
};

const solarObjects: MapObject[] = [
  sun,
  ...planets.map((p, i): MapObject => {
    const au = p.distance / 149.5978707;
    return {
      id: p.en.toLowerCase(), name: p.name, en: p.en, kind: "planet", color: p.color,
      size: p.diameter / 2 / AU_KM, au,
      meta: `${au.toFixed(2)} AU · 轨道半长轴 · 直径 ${p.diameter.toLocaleString("en-US")} km`,
      description: p.text,
      link: { href: `https://science.nasa.gov/${nasaPlanetSlugs[i]}/`, label: "NASA 天体档案", external: true },
      solar: solarPosition(au, planetAngles[i]),
    };
  }),
];

const starObjects: MapObject[] = nearbyStars.map((s) => ({
  id: s.id, name: s.name, en: s.en, kind: "star",
  color: starColor(s.spectral, s.ci), size: starMarkerSize(s.spectral),
  au: s.ly * AU_PER_LY, meta: `${s.ly.toFixed(2)} 光年 · ${s.spectral}`,
  description: s.description,
  stellar: stellarPosition(s.ly, s.ra, s.dec),
}));

type SpacecraftDef = Omit<
  MapObject,
  "kind" | "color" | "size" | "link" | "solar" | "stellar" | "starSize"
> & {
  slug: string;
  ra?: number;
  dec?: number;
  angle?: number;
};

const spacecraftDefs: SpacecraftDef[] = [
  {
    id: "voyager-1", slug: "voyager", name: "旅行者 1 号", en: "VOYAGER 1", au: 167,
    meta: "约 167 AU · 星际空间", ra: 17.22, dec: 12.2,
    description: "1977 年发射，飞掠木星与土星后穿过日球层顶，进入星际空间。",
  },
  {
    id: "voyager-2", slug: "voyager", name: "旅行者 2 号", en: "VOYAGER 2", au: 140,
    meta: "约 140 AU · 星际空间", ra: 20.0, dec: -55,
    description: "1977 年发射，是唯一飞掠天王星与海王星的探测器。",
  },
  {
    id: "pioneer-10", slug: "pioneer", name: "先锋十号", en: "PIONEER 10", au: 138,
    meta: "约 138 AU · 已失联", ra: 5.08, dec: 26,
    description: "1973 年首次飞掠木星，最后一次收到信号是在 2003 年。",
  },
  {
    id: "new-horizons", slug: "new-horizons", name: "新视野号", en: "NEW HORIZONS", au: 62,
    meta: "约 62 AU · 柯伊伯带", ra: 19.6, dec: -20.5,
    description: "2015 年飞掠冥王星，2019 年继续探访柯伊伯带天体 Arrokoth。",
  },
  {
    id: "cassini", slug: "cassini", name: "卡西尼号", en: "CASSINI", au: 9.58,
    meta: "约 9.6 AU · 土星轨道（任务结束）", angle: 1.34,
    description: "2004–2017 年环绕土星，惠更斯着陆器随后降落土卫六。",
  },
  {
    id: "juno", slug: "juno", name: "朱诺号", en: "JUNO", au: 5.2,
    meta: "约 5.2 AU · 木星轨道", angle: 5.51,
    description: "2016 年起环绕木星，研究它的内部结构、磁场与起源。",
  },
  {
    id: "webb", slug: "webb", name: "詹姆斯·韦布", en: "JAMES WEBB", au: 1.01,
    meta: "约 1.01 AU · 日地 L2 附近", angle: 3.3,
    description: "位于日地 L2 附近的空间红外天文台，观测早期星系与恒星形成区。",
  },
  {
    id: "rosetta", slug: "rosetta", name: "罗塞塔号", en: "ROSETTA", au: 3.8,
    meta: "约 3.8 AU · 67P 彗星（任务结束）", angle: 1.82,
    description: "2014–2016 年伴飞 67P 彗星，并释放菲莱着陆器。",
  },
  {
    id: "change-4", slug: "change-4", name: "嫦娥四号", en: "CHANG’E 4", au: 1.0026,
    meta: "约 1.00 AU · 月球附近", angle: 2.75,
    description: "2019 年着陆月球背面，玉兔二号巡视器开展月面探测。",
  },
];

const spacecraftObjects: MapObject[] = spacecraftDefs.map((s) => ({
  ...s, kind: "spacecraft", color: "#e06236", size: 0.007,
  link: { href: `#/articles/${s.slug}`, label: "阅读任务档案" },
  solar:
    s.ra !== undefined && s.dec !== undefined
      ? solarSkyPosition(s.au, s.ra, s.dec)
      : solarPosition(s.au, s.angle ?? 0),
}));

export const mapObjects: MapObject[] = [
  ...solarObjects,
  ...starObjects,
  ...spacecraftObjects,
];

export function objectsIn(mode: MapMode): SceneObject[] {
  const limit = mode === "inner" ? 2.5 : mode === "outer" ? 40 : Infinity;
  return mapObjects.flatMap((object) => {
    const position = mode === "stars" ? object.stellar : object.solar;
    if (!position) return [];
    if (mode !== "stars" && object.kind !== "sun" && object.au > limit)
      return [];
    const radius =
      mode === "stars" ? (object.starSize ?? object.size) : object.size;
    return [{ ...object, position, radius }];
  });
}

export const mapGroups = [
  { title: "太阳与行星", items: solarObjects },
  { title: "邻近恒星", items: starObjects },
  { title: "航天器任务", items: spacecraftObjects },
];

export const solarRingsAU = [1, 10, 100];
export const stellarRingsLY = [10, 20, 30, 40, 50];
