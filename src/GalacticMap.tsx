import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  ArrowUpRight,
  Crosshair,
  Pause,
  Play,
  RotateCcw,
  Search,
  Tag,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { SceneBoundary, webglAvailable } from "./SolarScene";
import { STAR_CATALOG_SOURCE } from "./starCatalog";
import {
  mapGroups,
  mapObjects,
  objectsIn,
  solarRingsAU,
  stellarRingsLY,
  type MapMode,
  type SceneObject,
} from "./starMap";

const VIEWS: Record<MapMode, readonly [number, number, number]> = {
  inner: [0, 2.4, 4.2],
  outer: [0, 38, 68],
  heliosphere: [0, 260, 460],
  stars: [0, 75, 130],
};

const KIND_LABELS = {
  sun: "恒星 · 太阳",
  planet: "行星",
  star: "邻近恒星",
  spacecraft: "航天器任务",
};

function useGlowTexture() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.22, "rgba(255,255,255,.6)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function Controls({
  mode,
  reset,
  autoRotate,
  running,
  zoomCommand,
  focusCommand,
}: {
  mode: MapMode;
  reset: number;
  autoRotate: boolean;
  running: boolean;
  zoomCommand: { seq: number; factor: number };
  focusCommand: {
    seq: number;
    position: [number, number, number];
    radius: number;
    distance: number;
  };
}) {
  const { camera, gl, invalidate } = useThree();
  const controls = useRef<OrbitControls | null>(null);
  useEffect(() => {
    const instance = new OrbitControls(camera, gl.domElement);
    instance.enableDamping = true;
    instance.dampingFactor = 0.06;
    instance.enablePan = false;
    instance.enableZoom = true;
    instance.rotateSpeed = 0.55;
    instance.zoomSpeed = 0.85;
    instance.autoRotateSpeed = 0.12;
    const redraw = () => invalidate();
    instance.addEventListener("change", redraw);
    controls.current = instance;
    return () => {
      controls.current = null;
      instance.removeEventListener("change", redraw);
      instance.dispose();
    };
  }, [camera, gl, invalidate]);
  useEffect(() => {
    const [x, y, z] = VIEWS[mode];
    camera.position.set(x, y, z);
    camera.near = mode === "stars" ? 0.05 : 0.01;
    camera.far = mode === "stars" ? 500 : 3000;
    camera.updateProjectionMatrix();
    const instance = controls.current;
    if (instance) {
      instance.target.set(0, 0, 0);
      instance.minDistance = mode === "stars" ? 2 : 0.02;
      instance.maxDistance = mode === "stars" ? 200 : 1200;
      instance.update();
    }
    invalidate();
  }, [camera, invalidate, mode, reset]);
  useEffect(() => {
    if (zoomCommand.seq === 0) return;
    const instance = controls.current;
    if (!instance) return;
    const offset = camera.position.clone().sub(instance.target);
    const distance = THREE.MathUtils.clamp(
      offset.length() * zoomCommand.factor,
      instance.minDistance,
      instance.maxDistance,
    );
    offset.setLength(distance);
    camera.position.copy(instance.target).add(offset);
    instance.update();
    invalidate();
  }, [camera, invalidate, zoomCommand]);
  useEffect(() => {
    if (focusCommand.seq === 0) return;
    const instance = controls.current;
    if (!instance) return;
    const target = new THREE.Vector3(...focusCommand.position);
    const radius = focusCommand.radius;
    const distance = Math.max(focusCommand.distance, 1e-7);
    camera.position.copy(target).add(
      new THREE.Vector3(0.5, 0.35, 1).normalize().multiplyScalar(distance),
    );
    camera.near = Math.max(radius * 0.05, 1e-9);
    camera.far = Math.max(3000, distance * 1000);
    camera.updateProjectionMatrix();
    instance.target.copy(target);
    instance.minDistance = Math.max(radius * 1.5, 1e-9);
    instance.maxDistance = Math.max(distance * 1e4, 1);
    instance.update();
    invalidate();
  }, [camera, focusCommand, invalidate]);
  useEffect(() => {
    if (controls.current) controls.current.autoRotate = autoRotate && running;
  }, [autoRotate, running]);
  useFrame(() => controls.current?.update());
  return null;
}

function Starfield() {
  const pointsRef = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const points = new Float32Array(1500 * 3);
    for (let i = 0; i < 1500; i++) {
      const a = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      const b = Math.sin(i * 39.346 + 11.135) * 24634.6345;
      const u = a - Math.floor(a);
      const v = b - Math.floor(b);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const radius = 65 + (i % 7) * 7;
      points[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      points[i * 3 + 1] = radius * Math.cos(phi);
      points[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    return points;
  }, []);
  useFrame(({ camera }) => {
    pointsRef.current?.position.copy(camera.position);
  });
  return (
    <points ref={pointsRef} renderOrder={-1}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        color="#91a3b6"
        size={0.24}
        sizeAttenuation
        transparent
        opacity={0.55}
        depthWrite={false}
        depthTest={false}
      />
    </points>
  );
}

function StarCloud({
  stars,
  glow,
}: {
  stars: SceneObject[];
  glow: THREE.Texture;
}) {
  const geometry = useMemo(() => {
    const positions = new Float32Array(stars.length * 3);
    const colors = new Float32Array(stars.length * 3);
    const color = new THREE.Color();
    stars.forEach((star, index) => {
      positions.set(star.position, index * 3);
      color.set(star.color);
      colors[index * 3] = color.r;
      colors[index * 3 + 1] = color.g;
      colors[index * 3 + 2] = color.b;
    });
    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    buffer.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return buffer;
  }, [stars]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <points geometry={geometry}>
      <pointsMaterial
        map={glow}
        vertexColors
        size={5.5}
        sizeAttenuation={false}
        transparent
        opacity={0.92}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function OrbitLine({
  radius,
  color,
  opacity,
}: {
  radius: number;
  color: string;
  opacity: number;
}) {
  const geometry = useMemo(() => {
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= 256; i++) {
      const angle = (i / 256) * Math.PI * 2;
      points.push(
        new THREE.Vector3(
          Math.cos(angle) * radius,
          0,
          Math.sin(angle) * radius,
        ),
      );
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <lineLoop geometry={geometry}>
      <lineBasicMaterial
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
      />
    </lineLoop>
  );
}

function Body({
  object,
  mode,
  selected,
  hovered,
  glow,
  onSelect,
  onHover,
}: {
  object: SceneObject;
  mode: MapMode;
  selected: string;
  hovered: string | null;
  glow: THREE.Texture;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const { id, kind, radius, color, position } = object;
  const halo = useRef<THREE.Sprite>(null);
  const marker = useRef<THREE.Mesh>(null);
  const craftGlow = useRef<THREE.Sprite>(null);
  const world = useMemo(() => new THREE.Vector3(...position), [position]);
  const isSun = kind === "sun";
  const isStar = kind === "star";
  const isCraft = kind === "spacecraft";
  const highlighted = selected === id || hovered === id;
  const glowScale = radius * (isSun ? (mode === "stars" ? 5 : 30) : 5);
  useFrame(({ camera }) => {
    const distance = camera.position.distanceTo(world);
    if (halo.current) {
      halo.current.scale.setScalar(
        Math.max(distance * 0.02, radius * 4),
      );
    }
    if (isCraft && marker.current && craftGlow.current) {
      const scale = Math.max((distance * 0.004) / radius, 1e-6);
      marker.current.scale.setScalar(scale);
      craftGlow.current.scale.setScalar(radius * 4 * scale);
    }
  });
  return (
    <group
      position={position}
      onClick={(event) => {
        event.stopPropagation();
        onSelect(id);
      }}
      onPointerOver={(event) => {
        event.stopPropagation();
        onHover(id);
      }}
      onPointerOut={(event) => {
        event.stopPropagation();
        onHover(null);
      }}
    >
      <mesh ref={marker} raycast={() => {}}>
        {isCraft ? (
          <octahedronGeometry args={[radius * 1.25]} />
        ) : (
          <sphereGeometry args={[radius, 24, 18]} />
        )}
        {isSun || isStar || isCraft ? (
          <meshBasicMaterial color={color} />
        ) : (
          <meshStandardMaterial color={color} roughness={0.86} />
        )}
      </mesh>
      {(isSun || isStar) && (
        <sprite scale={[glowScale, glowScale, 1]} raycast={() => {}}>
          <spriteMaterial
            map={glow}
            color={color}
            transparent
            opacity={isSun ? 0.85 : 0.6}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      )}
      {isCraft && (
        <sprite ref={craftGlow} scale={[radius * 4, radius * 4, 1]} raycast={() => {}}>
          <spriteMaterial
            map={glow}
            color={color}
            transparent
            opacity={0.55}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      )}
      {id === "saturn" && (
        <mesh rotation={[Math.PI / 2.4, 0.2, 0]} raycast={() => {}}>
          <ringGeometry args={[radius * 1.45, radius * 2.15, 64]} />
          <meshBasicMaterial
            color="#c8b898"
            side={THREE.DoubleSide}
            transparent
            opacity={0.65}
          />
        </mesh>
      )}
      {highlighted && (
        <sprite ref={halo} scale={[1, 1, 1]} raycast={() => {}}>
          <spriteMaterial
            map={glow}
            color={selected === id ? "#e06236" : "#9cb4c9"}
            transparent
            opacity={selected === id ? 0.9 : 0.45}
            depthWrite={false}
            depthTest={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      )}
      <mesh>
        <sphereGeometry args={[Math.max(radius * 2.6, 1e-6), 12, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

function LabelProjector({
  labels,
  objects,
  selected,
  hovered,
  showStarNames,
}: {
  labels: RefObject<Record<string, HTMLButtonElement | null>>;
  objects: SceneObject[];
  selected: string;
  hovered: string | null;
  showStarNames: boolean;
}) {
  const { camera, size } = useThree();
  const frame = useRef(0);
  const vector = useMemo(() => new THREE.Vector3(), []);
  const current = useMemo(
    () => new Set(objects.map((object) => object.id)),
    [objects],
  );
  const ordered = useMemo(() => {
    const rank = (object: SceneObject) =>
      object.id === selected
        ? 0
        : object.id === hovered
          ? 1
          : object.kind === "sun"
            ? 2
            : object.kind === "planet"
              ? 3
              : object.kind === "star"
                ? 4
                : 5;
    return [...objects].sort((a, b) => rank(a) - rank(b));
  }, [objects, selected, hovered]);
  useFrame(() => {
    frame.current += 1;
    const starTick = frame.current % 3 === 0;
    for (const id in labels.current) {
      if (current.has(id)) continue;
      const element = labels.current[id];
      if (!element) continue;
      if (element.style.opacity !== "0") {
        element.style.opacity = "0";
        element.style.pointerEvents = "none";
      }
    }
    const accepted: [number, number][] = [];
    for (const object of ordered) {
      const element = labels.current?.[object.id];
      if (!element) continue;
      if (
        object.kind === "star" &&
        !showStarNames &&
        object.id !== selected &&
        object.id !== hovered
      ) {
        if (element.style.opacity !== "0") {
          element.style.opacity = "0";
          element.style.pointerEvents = "none";
        }
        continue;
      }
      const important = object.id === selected || object.id === hovered;
      if (object.kind === "star" && !important && !starTick) continue;
      const projected = vector.set(...object.position).project(camera);
      const x = (projected.x * 0.5 + 0.5) * size.width;
      const y = (-projected.y * 0.5 + 0.5) * size.height;
      const inView =
        projected.z < 1 &&
        x > -40 &&
        x < size.width + 40 &&
        y > -20 &&
        y < size.height + 20;
      const collides =
        !important &&
        accepted.some(
          ([ax, ay]) => Math.abs(ax - x) < 78 && Math.abs(ay - y) < 17,
        );
      const show = inView && !collides;
      element.style.opacity = show ? "1" : "0";
      element.style.pointerEvents = show ? "auto" : "none";
      if (show) {
        accepted.push([x, y]);
        element.style.transform = `translate3d(${Math.min(x + 9, size.width - 84)}px, ${y}px, 0) translateY(-50%)`;
      }
    }
  });
  return null;
}

function Scene({
  mode,
  selected,
  hovered,
  showStarNames,
  autoRotate,
  reset,
  running,
  zoomCommand,
  focusCommand,
  labels,
  onSelect,
  onHover,
}: {
  mode: MapMode;
  selected: string;
  hovered: string | null;
  showStarNames: boolean;
  autoRotate: boolean;
  reset: number;
  running: boolean;
  zoomCommand: { seq: number; factor: number };
  focusCommand: {
    seq: number;
    position: [number, number, number];
    radius: number;
    distance: number;
  };
  labels: RefObject<Record<string, HTMLButtonElement | null>>;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const glow = useGlowTexture();
  const objects = useMemo(() => objectsIn(mode), [mode]);
  const stars = useMemo(
    () => objects.filter((object) => object.kind === "star"),
    [objects],
  );
  const bodies = useMemo(
    () => objects.filter((object) => object.kind !== "star"),
    [objects],
  );
  return (
    <>
      <ambientLight intensity={1.05} />
      <pointLight position={[0, 0, 0]} intensity={65} decay={1.2} color="#ffd9a6" />
      <directionalLight position={[8, 10, 6]} intensity={0.8} />
      <Starfield />
      {mode === "stars"
        ? stellarRingsLY.map((ly) => (
            <OrbitLine key={ly} radius={ly} color="#2b3d4d" opacity={0.38} />
          ))
        : solarRingsAU.map((au) => (
            <OrbitLine key={au} radius={au} color="#2b3d4d" opacity={0.34} />
          ))}
      {mode !== "stars" &&
        objects
          .filter((object) => object.kind === "planet")
          .map((object) => (
            <OrbitLine
              key={`orbit-${object.id}`}
              radius={object.au}
              color={selected === object.id ? "#a05c42" : "#3d5368"}
              opacity={selected === object.id ? 0.95 : 0.6}
            />
          ))}
      {mode !== "stars" && (
        <OrbitLine radius={120} color="#7c412c" opacity={0.7} />
      )}
      <StarCloud stars={stars} glow={glow} />
      {bodies.map((object) => (
        <Body
          key={object.id}
          object={object}
          mode={mode}
          selected={selected}
          hovered={hovered}
          glow={glow}
          onSelect={onSelect}
          onHover={onHover}
        />
      ))}
      <LabelProjector
        labels={labels}
        objects={objects}
        selected={selected}
        hovered={hovered}
        showStarNames={showStarNames}
      />
      <Controls
        mode={mode}
        reset={reset}
        autoRotate={autoRotate}
        running={running}
        zoomCommand={zoomCommand}
        focusCommand={focusCommand}
      />
    </>
  );
}

function Unavailable() {
  return (
    <div className="map-unavailable">
      <Crosshair size={22} />
      <p>当前环境无法启用 WebGL 三维视图。</p>
      <span>仍可使用右侧索引浏览天体与任务档案。</span>
    </div>
  );
}

function shortMeta(object: (typeof mapObjects)[number]) {
  if (object.kind === "sun") return "中心";
  return object.meta.split(" · ")[0];
}

export default function GalacticMap() {
  const [selectedId, setSelectedId] = useState("earth");
  const [hovered, setHovered] = useState<string | null>(null);
  const [mode, setMode] = useState<MapMode>("inner");
  const [reset, setReset] = useState(0);
  const [zoomCommand, setZoomCommand] = useState({ seq: 0, factor: 1 });
  const [focusCommand, setFocusCommand] = useState({
    seq: 0,
    position: [0, 0, 0] as [number, number, number],
    radius: 1,
    distance: 1,
  });
  const [showStarNames, setShowStarNames] = useState(false);
  const [query, setQuery] = useState("");
  const [autoRotate, setAutoRotate] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [webgl, setWebgl] = useState(webglAvailable);
  const stageRef = useRef<HTMLDivElement>(null);
  const labels = useRef<Record<string, HTMLButtonElement | null>>({});
  const [visible, setVisible] = useState(true);
  const [tabVisible, setTabVisible] = useState(!document.hidden);
  const running = visible && tabVisible;
  const selected =
    mapObjects.find((object) => object.id === selectedId) ?? mapObjects[0];
  const starCount = mapObjects.filter(
    (object) => object.kind === "star",
  ).length;
  const normalizedQuery = query.trim().toLowerCase();
  const indexGroups = mapGroups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (object) =>
          !normalizedQuery ||
          `${object.name} ${object.en}`.toLowerCase().includes(normalizedQuery),
      ),
    }))
    .filter((group) => group.items.length > 0);
  const matchCount = indexGroups.reduce(
    (total, group) => total + group.items.length,
    0,
  );
  const selectObject = (id: string) => {
    const target = mapObjects.find((object) => object.id === id);
    if (!target) return;
    setSelectedId(id);
    if (target.kind === "star") setMode("stars");
    else if (target.kind === "sun") setMode("inner");
    else
      setMode(
        target.au <= 2.5
          ? "inner"
          : target.au <= 40
            ? "outer"
            : "heliosphere",
      );
  };
  const zoomBy = (factor: number) =>
    setZoomCommand((command) => ({ seq: command.seq + 1, factor }));
  const changeMode = (next: MapMode) => {
    setMode(next);
    if (next === "stars") {
      if (selected.kind !== "star" && selected.kind !== "sun")
        setSelectedId("sun");
    } else if (selected.kind === "star") {
      setSelectedId("earth");
    }
  };
  const focusSelected = () => {
    const target = selected;
    const targetMode: MapMode =
      target.kind === "star"
        ? "stars"
        : target.kind === "sun"
          ? "inner"
          : target.au <= 2.5
            ? "inner"
            : target.au <= 40
              ? "outer"
              : "heliosphere";
    const position =
      targetMode === "stars" ? target.stellar : target.solar;
    if (!position) return;
    setMode(targetMode);
    setFocusCommand((command) => ({
      seq: command.seq + 1,
      position,
      radius: target.size,
      distance:
        target.kind === "planet" ? 0.0025 : Math.max(target.size * 6, 1e-7),
    }));
  };

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(entry.isIntersecting),
    );
    if (stageRef.current) observer.observe(stageRef.current);
    const change = () => setTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", change);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", change);
    };
  }, []);

  return (
    <div className="map-page shell">
      <header className="map-page-head">
        <span className="eyebrow">
          <span className="tiny-line" /> 3D NEIGHBOURHOOD
        </span>
        <h1>
          把太阳系，放进
          <span className="accent">邻近恒星之间。</span>
        </h1>
        <p>
          拖动旋转，滚轮或按钮缩放，点击行星、恒星标签或右侧索引查看资料；恒星标签可用「恒星名」
          按钮开启。轨道距离、太阳与行星尺寸均按真实比例绘制；总览下行星非常小，选中后点「聚焦查看」
          观察细节，行星聚焦采用同一取景距离，便于比较大小。轨道角度、恒星与航天器标记为显示示意，
          恒星颜色按光谱型与色指数近似。
        </p>
      </header>

      <div className="map-layout">
        <div
          className="map-stage"
          ref={stageRef}
          data-hovering={hovered ? "" : undefined}
        >
          {webgl ? (
            <SceneBoundary
              fallback={<Unavailable />}
              onFailure={() => setWebgl(false)}
            >
              <Canvas
                frameloop={running ? "always" : "demand"}
                dpr={[1, 1.8]}
                camera={{
                  position: [0, 2.4, 4.2],
                  fov: 48,
                  near: 0.01,
                  far: 3000,
                }}
                gl={{ logarithmicDepthBuffer: true }}
                fallback={<Unavailable />}
                onCreated={({ gl }) => {
                  gl.domElement.addEventListener(
                    "webglcontextlost",
                    () => setWebgl(false),
                    { once: true },
                  );
                }}
              >
                <Scene
                  mode={mode}
                  selected={selectedId}
                  hovered={hovered}
                  showStarNames={showStarNames}
                  autoRotate={autoRotate}
                  reset={reset}
                  running={running}
                  zoomCommand={zoomCommand}
                  focusCommand={focusCommand}
                  labels={labels}
                  onSelect={selectObject}
                  onHover={setHovered}
                />
              </Canvas>
            </SceneBoundary>
          ) : (
            <Unavailable />
          )}

          {webgl && (
            <>
              <div className="map-toolbar">
                <div
                  className="map-view-switch"
                  role="group"
                  aria-label="切换三维视角"
                >
                  <button
                    type="button"
                    aria-pressed={mode === "inner"}
                    onClick={() => changeMode("inner")}
                  >
                    内太阳系
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === "outer"}
                    onClick={() => changeMode("outer")}
                  >
                    外太阳系
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === "heliosphere"}
                    onClick={() => changeMode("heliosphere")}
                  >
                    日球层
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === "stars"}
                    onClick={() => changeMode("stars")}
                  >
                    邻近恒星
                  </button>
                </div>
                <div className="map-stage-actions">
                  <button
                    type="button"
                    className="map-name-toggle"
                    aria-label={showStarNames ? "隐藏恒星名称" : "显示恒星名称"}
                    aria-pressed={showStarNames}
                    onClick={() => setShowStarNames(!showStarNames)}
                  >
                    <Tag size={13} />
                    <span>恒星名</span>
                  </button>
                  <button
                    type="button"
                    aria-label="放大"
                    onClick={() => zoomBy(0.65)}
                  >
                    <ZoomIn size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label="缩小"
                    onClick={() => zoomBy(1.55)}
                  >
                    <ZoomOut size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label={autoRotate ? "暂停自动旋转" : "开启自动旋转"}
                    aria-pressed={autoRotate}
                    onClick={() => setAutoRotate(!autoRotate)}
                  >
                    {autoRotate ? <Pause size={15} /> : <Play size={15} />}
                  </button>
                  <button
                    type="button"
                    aria-label="重置视角"
                    onClick={() => setReset((value) => value + 1)}
                  >
                    <RotateCcw size={15} />
                  </button>
                </div>
              </div>
              <div className="map-labels" aria-hidden="true">
                {mapObjects.map((object) =>
                  object.kind !== "star" ||
                  showStarNames ||
                  selectedId === object.id ? (
                    <button
                      key={object.id}
                      type="button"
                      tabIndex={-1}
                      ref={(element) => {
                        labels.current[object.id] = element;
                      }}
                      className={`map-label ${selectedId === object.id ? "is-selected" : ""}`}
                      onClick={() => selectObject(object.id)}
                    >
                      <i style={{ background: object.color }} />
                      {object.name}
                    </button>
                  ) : null,
                )}
              </div>
              <div className="map-legend">
                {mode === "stars" ? (
                  <>
                    <span>
                      <i className="legend-star" />
                      邻近恒星 {starCount} 颗
                    </span>
                    <span>
                      <i className="legend-sun" />
                      太阳
                    </span>
                    <span className="legend-note">
                      A 白 · F 黄白 · G 黄 · K 橙 · M 红
                    </span>
                    <span className="legend-note">
                      参考环 10 / 20 / 30 / 40 / 50 光年
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      <i className="legend-orbit" />
                      行星轨道（真实距离）
                    </span>
                    <span>
                      <i className="legend-craft" />
                      航天器
                    </span>
                    <span>
                      <i className="legend-heliopause" />
                      日球层顶约 120 AU
                    </span>
                    <span className="legend-note">
                      参考环 1 / 10 / 100 AU · 行星与轨道均为真实比例
                    </span>
                  </>
                )}
                <span className="legend-note">拖拽旋转 · 滚轮或按钮缩放</span>
              </div>
            </>
          )}
        </div>

        <aside className="map-side">
          <article className="map-focus">
            <div className="map-focus-top">
              <span className="micro">{KIND_LABELS[selected.kind]}</span>
              <span
                className="map-dot"
                style={{ background: selected.color }}
                aria-hidden="true"
              />
            </div>
            <h2>{selected.name}</h2>
            <span className="map-en">{selected.en}</span>
            <p className="map-meta">{selected.meta}</p>
            <p className="map-description">{selected.description}</p>
            <div className="map-focus-actions">
              <button
                type="button"
                className="text-link map-focus-button"
                onClick={focusSelected}
              >
                <Crosshair size={14} /> 聚焦查看
              </button>
              {selected.link && (
                <a
                  className="text-link"
                  href={selected.link.href}
                  {...(selected.link.external
                    ? { target: "_blank", rel: "noreferrer" }
                    : {})}
                >
                  {selected.link.label} <ArrowUpRight size={15} />
                </a>
              )}
            </div>
          </article>

          <div className="map-search">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`搜索 ${starCount} 颗恒星、行星或航天器`}
              aria-label="搜索天体"
            />
          </div>

          <nav className="map-index" aria-label="三维星图天体索引">
            {normalizedQuery && matchCount === 0 ? (
              <p className="map-empty">
                没有匹配的天体。可尝试中文名、英文名或目录编号。
              </p>
            ) : (
              indexGroups.map((group) => (
                <section key={group.title}>
                  <h3>
                    {group.title} <span>{group.items.length}</span>
                  </h3>
                  {group.items.map((object) => (
                    <button
                      key={object.id}
                      type="button"
                      aria-pressed={selectedId === object.id}
                      onClick={() => selectObject(object.id)}
                    >
                      <span
                        className="map-dot"
                        style={{ background: object.color }}
                        aria-hidden="true"
                      />
                      <span>
                        {object.name}
                        <small>{object.en}</small>
                      </span>
                      <span className="map-item-meta">{shortMeta(object)}</span>
                    </button>
                  ))}
                </section>
              ))
            )}
          </nav>
        </aside>
      </div>

      <p className="map-source">
        行星数据来自{" "}
        <a
          href="https://nssdc.gsfc.nasa.gov/planetary/factsheet/"
          target="_blank"
          rel="noreferrer"
        >
          NASA Planetary Fact Sheet
        </a>
        ；邻近恒星数据补充自{" "}
        <a href={STAR_CATALOG_SOURCE} target="_blank" rel="noreferrer">
          HYG Database v4.1（CC BY-SA 4.0）
        </a>
        ，其余恒星距离、坐标与光谱型参考 NASA、ESA 与 Gaia 公开资料；航天器位置取任务节点与近年距离
        的近似值，参考资料见对应任务档案。太阳、行星尺寸与轨道距离为真实比例；轨道角度、恒星与航天器
        标记为显示示意，恒星颜色按光谱型与色指数近似，不用于导航或实时观测。
      </p>
    </div>
  );
}
