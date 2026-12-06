import { planets } from "./data.ts";

export type MapKind = "sun" | "planet" | "star" | "spacecraft";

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
};

export type PlacedObject = MapObject & {
  position: [number, number, number];
  sceneRadius: number;
};

export const AU_PER_LY = 63241.077;
const OBLIQUITY = (23.4392911 * Math.PI) / 180;

// Radial distances are logarithmic so the solar system and nearby stars share
// one readable map. The value is a display coordinate, not a physical one.
export const auToScene = (au: number) => 1.5 + 2.1 * Math.log10(au + 1);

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

export function skyPosition(
  au: number,
  raHours: number,
  decDegrees: number,
): [number, number, number] {
  const r = auToScene(au);
  const { lon, lat } = raDecToEcliptic(raHours, decDegrees);
  return [
    r * Math.cos(lat) * Math.cos(lon),
    r * Math.sin(lat),
    r * Math.cos(lat) * Math.sin(lon),
  ];
}

export const starPosition = (
  ly: number,
  raHours: number,
  decDegrees: number,
): [number, number, number] => skyPosition(ly * AU_PER_LY, raHours, decDegrees);

export function orbitPosition(
  au: number,
  angle: number,
): [number, number, number] {
  const r = auToScene(au);
  return [r * Math.cos(angle), 0, r * Math.sin(angle)];
}

export type NearbyStar = {
  id: string;
  name: string;
  en: string;
  ly: number;
  ra: number;
  dec: number;
  spectral: string;
  color: string;
  size: number;
  description: string;
};

// Distances, coordinates and spectral types: NASA/ESA and Gaia public data,
// rounded for display. Sorted from nearest to farthest.
export const nearbyStars: NearbyStar[] = [
  {
    id: "alpha-centauri", name: "半人马座 α", en: "ALPHA CENTAURI", ly: 4.37,
    ra: 14.660, dec: -60.834, spectral: "G2V + K1V + M5.5Ve",
    color: "#ffd39c", size: 0.16,
    description: "最近的恒星系统，由半人马座 α A、B 两颗类太阳恒星与更近的比邻星组成。",
  },
  {
    id: "barnards-star", name: "巴纳德星", en: "BARNARD'S STAR", ly: 5.96,
    ra: 17.963, dec: 4.693, spectral: "M4.0V",
    color: "#ff9d78", size: 0.11,
    description: "一颗红矮星，具有已知最快的恒星自行之一，每年在天球上移动约 10.3 角秒。",
  },
  {
    id: "wolf-359", name: "沃尔夫 359", en: "WOLF 359", ly: 7.86,
    ra: 10.941, dec: 7.015, spectral: "M6.0V",
    color: "#ff8468", size: 0.1,
    description: "距离约 7.9 光年的暗弱红矮星，这类恒星是太阳附近最常见的恒星类型。",
  },
  {
    id: "lalande-21185", name: "拉朗德 21185", en: "LALANDE 21185", ly: 8.30,
    ra: 11.056, dec: 35.970, spectral: "M2.0V",
    color: "#ffab80", size: 0.12,
    description: "北天较明亮的红矮星之一，周围已发现系外行星候选。",
  },
  {
    id: "sirius", name: "天狼星", en: "SIRIUS", ly: 8.60,
    ra: 6.752, dec: -16.716, spectral: "A1V + DA2",
    color: "#dbe9ff", size: 0.17,
    description: "夜空最明亮的恒星，主星旁有一颗白矮星伴星。",
  },
  {
    id: "luyten-726-8", name: "吕滕 726-8", en: "LUYTEN 726-8", ly: 8.73,
    ra: 1.650, dec: -17.950, spectral: "M5.5V + M5.5V",
    color: "#ff8d73", size: 0.1,
    description: "两颗红矮星组成的双星系统，其中 UV Ceti 是耀星的原型。",
  },
  {
    id: "ross-154", name: "罗斯 154", en: "ROSS 154", ly: 9.70,
    ra: 18.830, dec: -23.836, spectral: "M3.5V",
    color: "#ffa079", size: 0.11,
    description: "位于人马座方向的邻近红矮星，距离约 9.7 光年。",
  },
  {
    id: "ross-248", name: "罗斯 248", en: "ROSS 248", ly: 10.30,
    ra: 23.698, dec: 44.175, spectral: "M5.5V",
    color: "#ff8d73", size: 0.1,
    description: "一颗红矮星，约三万六千年后会从距离太阳约 3 光年的地方经过。",
  },
  {
    id: "epsilon-eridani", name: "波江座 ε", en: "EPSILON ERIDANI", ly: 10.47,
    ra: 3.548, dec: -9.458, spectral: "K2V",
    color: "#ffd2a1", size: 0.15,
    description: "年轻的 K 型恒星，拥有尘埃盘和已确认的系外行星。",
  },
  {
    id: "lacaille-9352", name: "拉卡伊 9352", en: "LACAILLE 9352", ly: 10.72,
    ra: 23.098, dec: -35.853, spectral: "M0.5V",
    color: "#ffbd8a", size: 0.13,
    description: "南天的红矮星，周围已发现多颗系外行星。",
  },
  {
    id: "ross-128", name: "罗斯 128", en: "ROSS 128", ly: 11.01,
    ra: 11.795, dec: 0.804, spectral: "M4.0V",
    color: "#ff9a73", size: 0.11,
    description: "一颗红矮星，2017 年曾探测到来自其方向的射电爆发。",
  },
  {
    id: "ez-aquarii", name: "宝瓶座 EZ", en: "EZ AQUARII", ly: 11.10,
    ra: 22.643, dec: -15.300, spectral: "M5V + M5V + M",
    color: "#ff8d73", size: 0.1,
    description: "三颗红矮星组成的邻近三合星系统。",
  },
  {
    id: "61-cygni", name: "天鹅座 61", en: "61 CYGNI", ly: 11.40,
    ra: 21.115, dec: 38.750, spectral: "K5V + K7V",
    color: "#ffc28f", size: 0.14,
    description: "1838 年，贝塞尔首次测得它的恒星视差，为恒星距离测量打开道路。",
  },
  {
    id: "procyon", name: "南河三", en: "PROCYON", ly: 11.46,
    ra: 7.655, dec: 5.225, spectral: "F5IV-V + DA",
    color: "#f2f6ff", size: 0.16,
    description: "小犬座最亮星，与一颗白矮星伴星组成双星系统。",
  },
  {
    id: "tau-ceti", name: "天仓五", en: "TAU CETI", ly: 11.91,
    ra: 1.734, dec: -15.938, spectral: "G8V",
    color: "#ffe0b5", size: 0.15,
    description: "类似太阳的 G 型恒星，周围有尘埃盘和系外行星候选。",
  },
];

const planetAngles = [0.45, 1.72, 2.95, 4.15, 5.35, 1.18, 2.48, 3.75];
const nasaPlanetSlugs = [
  "mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune",
];

const sun: PlacedObject = {
  id: "sun", name: "太阳", en: "SUN", kind: "sun", color: "#ffcf87", size: 0.46, au: 0,
  meta: "太阳系中心 · G2V 主序星",
  description: "太阳系的引力中心与主要光源，也是离我们最近的恒星。",
  link: { href: "https://science.nasa.gov/sun/", label: "NASA 太阳档案", external: true },
  position: [0, 0, 0], sceneRadius: 0,
};

const solarObjects: PlacedObject[] = [
  sun,
  ...planets.map((p, i): PlacedObject => {
    const au = p.distance / 149.5978707;
    return {
      id: p.en.toLowerCase(), name: p.name, en: p.en, kind: "planet", color: p.color,
      size: 0.08 + Math.log10(p.diameter / 1000) * 0.11, au,
      meta: `${au.toFixed(2)} AU · 轨道半长轴 · 直径 ${p.diameter.toLocaleString("en-US")} km`,
      description: p.text,
      link: { href: `https://science.nasa.gov/${nasaPlanetSlugs[i]}/`, label: "NASA 天体档案", external: true },
      position: orbitPosition(au, planetAngles[i]), sceneRadius: auToScene(au),
    };
  }),
];

const starObjects: PlacedObject[] = nearbyStars.map((s) => ({
  id: s.id, name: s.name, en: s.en, kind: "star", color: s.color, size: s.size,
  au: s.ly * AU_PER_LY, meta: `${s.ly.toFixed(2)} 光年 · ${s.spectral}`,
  description: s.description,
  position: starPosition(s.ly, s.ra, s.dec), sceneRadius: auToScene(s.ly * AU_PER_LY),
}));

type SpacecraftDef = Omit<MapObject, "kind" | "color" | "size" | "link"> & {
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

const spacecraftObjects: PlacedObject[] = spacecraftDefs.map((s) => {
  const position =
    s.ra !== undefined && s.dec !== undefined
      ? skyPosition(s.au, s.ra, s.dec)
      : orbitPosition(s.au, s.angle ?? 0);
  return {
    ...s, kind: "spacecraft", color: "#e06236", size: 0.1,
    link: { href: `#/articles/${s.slug}`, label: "阅读任务档案" },
    position, sceneRadius: auToScene(s.au),
  };
});

export const mapObjects: PlacedObject[] = [
  ...solarObjects,
  ...starObjects,
  ...spacecraftObjects,
];

export const mapGroups = [
  { title: "太阳与行星", items: solarObjects },
  { title: "邻近恒星", items: starObjects },
  { title: "航天器任务", items: spacecraftObjects },
];

export const referenceRingsAU = [1, 10, 100, 1_000, 10_000, 100_000];
