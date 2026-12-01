import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronLeft, X } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import logoNegative from "@/assets/logo-negative.png";
import type { ExplorerProject, ExplorerZone, Localized } from "@/data/explorers";

type Stage = "exterior" | "focus" | "tour";

const EASE = "cubic-bezier(0.65, 0, 0.35, 1)";

/** Parse "x,y x,y" into number pairs. */
const parsePoints = (points: string) =>
  points.split(/\s+/).map((p) => p.split(",").map(Number) as [number, number]);

const zoneBox = (zone: ExplorerZone) => {
  if (zone.shape === "hotspot" && zone.at) {
    const [x, y] = zone.at;
    return { cx: x, cy: y, w: 30, h: 30, top: y };
  }
  const pts = parsePoints(zone.points ?? "");
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  return { cx: (minX + maxX) / 2, cy: (minY + maxY) / 2, w: maxX - minX, h: maxY - minY, top: minY };
};

const useIsMobile = () => {
  const [mobile, setMobile] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);
  useEffect(() => {
    const onResize = () => setMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);
  return mobile;
};

const ui = {
  steps: [
    { pt: "Exterior", en: "Exterior" },
    { pt: "Seleção", en: "Selection" },
    { pt: "Interior", en: "Interior" },
  ],
  enter: { pt: "Entrar na residência", en: "Step inside" },
  request: { pt: "Pedir plantas e preços", en: "Request plans & prices" },
  back: { pt: "Voltar ao exterior", en: "Back to exterior" },
  spaces: { pt: "Espaços", en: "Spaces" },
  space: { pt: "Espaço", en: "Space" },
  close: { pt: "Fechar", en: "Close" },
  swipe: { pt: "deslize", en: "swipe" },
  plan3d: { pt: "Planta 3D", en: "3D plan" },
  plan2d: { pt: "Planta 2D", en: "2D plan" },
  planNote: { pt: "Bloco tipo B/C/D · planta indicativa", en: "Typical block B/C/D · indicative plan" },
  price: { pt: "Preço sob consulta", en: "Price on request" },
  disclaimer: {
    pt: "Imagens 3D meramente ilustrativas.",
    en: "3D images for illustration only.",
  },
};

interface Props {
  project: ExplorerProject;
}

const PropertyExplorer = ({ project }: Props) => {
  const { lang } = useLanguage();
  const tr = useCallback((l: Localized) => (lang === "pt" ? l.pt : l.en), [lang]);
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  const [ready, setReady] = useState(false);
  const [stage, setStage] = useState<Stage>("exterior");
  const [hovered, setHovered] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [roomIndex, setRoomIndex] = useState(0);
  const [planMode, setPlanMode] = useState<"axo" | "flat">("axo");
  const touchX = useRef<number | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Mobile: the wide render can be swiped sideways; start centred.
  useEffect(() => {
    const el = scrollerRef.current;
    if (isMobile && el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [isMobile]);

  const selected = project.zones.find((z) => z.id === selectedId) ?? null;
  const tourRooms = useMemo(
    () =>
      (selected?.rooms ?? [])
        .map((id) => project.rooms.find((r) => r.id === id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r)),
    [selected, project.rooms],
  );

  useEffect(() => {
    const t = setTimeout(() => setReady(true), 150);
    return () => clearTimeout(t);
  }, []);

  // Lock page scroll while the explorer is open.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Preload the selected zone's renders so the tour opens instantly.
  useEffect(() => {
    const srcs = tourRooms.map((r) => r.image);
    if (selected?.plan) srcs.push(selected.plan.axo, selected.plan.flat);
    srcs.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [tourRooms, selected]);

  const selectZone = (zone: ExplorerZone) => {
    const el = scrollerRef.current;
    if (isMobile && el) {
      const { cx } = zoneBox(zone);
      el.scrollTo({ left: (cx / 100) * el.scrollWidth - el.clientWidth / 2, behavior: "smooth" });
    }
    setSelectedId(zone.id);
    setPlanMode("axo");
    setHovered(null);
    setStage("focus");
  };

  const backToExterior = useCallback(() => {
    setStage("exterior");
    setSelectedId(null);
  }, []);

  const openTour = (index = 0) => {
    setRoomIndex(index);
    setStage("tour");
  };

  const step = useCallback(
    (dir: 1 | -1) => {
      if (!tourRooms.length) return;
      setRoomIndex((i) => (i + dir + tourRooms.length) % tourRooms.length);
    },
    [tourRooms.length],
  );

  const exit = useCallback(() => {
    if (window.history.length > 1) navigate(-1);
    else navigate("/");
  }, [navigate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (stage === "tour") setStage("focus");
        else if (stage === "focus") backToExterior();
        else exit();
      }
      if (stage === "tour") {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage, step, backToExterior, exit]);

  // Camera move: zoom the exterior towards the selected zone.
  const camera = useMemo(() => {
    if (!selected || stage === "exterior") return "translate(0%, 0%) scale(1)";
    const box = zoneBox(selected);
    if (isMobile) {
      // The scroller centres the zone horizontally; just lift it above the panel.
      const s = 1.2;
      const tx = (box.cx - 50) * (1 - s);
      const ty = 24 - 50 - s * (box.cy - 50);
      return `translate(${tx}%, ${ty}%) scale(${s})`;
    }
    const s = selected.shape === "hotspot" ? 1.35 : Math.min(1.9, Math.max(1.2, 50 / Math.max(box.w, 1)));
    // Keep the scaled image covering the viewport (no empty edges).
    const limit = (s - 1) * 50;
    const clamp = (v: number) => Math.max(-limit, Math.min(limit, v));
    const tx = clamp(30 - 50 - s * (box.cx - 50));
    const ty = clamp(50 - 50 - s * (box.cy - 50));
    return `translate(${tx}%, ${ty}%) scale(${s})`;
  }, [selected, stage, isMobile]);

  const stageIndex = stage === "exterior" ? 0 : stage === "focus" ? 1 : 2;
  const hoveredZone = project.zones.find((z) => z.id === hovered) ?? null;
  const ratio = project.exteriorRatio;

  return (
    <div
      className="fixed inset-0 z-[60] overflow-hidden bg-dark-deep text-white font-body select-none"
      style={{ overflow: "clip" }}
    >
      <style>{`
        @keyframes vx-kenburns { from { transform: scale(1.12); } to { transform: scale(1); } }
        @keyframes vx-pulse { 0% { transform: scale(1); opacity: .7; } 100% { transform: scale(2.6); opacity: 0; } }
        @keyframes vx-fadeup { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
        @keyframes vx-dash { to { stroke-dashoffset: -40; } }
        .vx-scroller { scrollbar-width: none; }
        .vx-scroller::-webkit-scrollbar { display: none; }
        .vx-fadeup { animation: vx-fadeup .9s ${EASE} both; }
        @media (prefers-reduced-motion: reduce) {
          .vx-motion, .vx-fadeup { animation: none !important; transition: none !important; }
        }
      `}</style>

      {/* ───────────── Exterior scene ───────────── */}
      <div
        ref={scrollerRef}
        className="vx-scroller absolute inset-0"
        style={{ overflowX: isMobile && stage === "exterior" ? "auto" : "hidden", overflowY: "hidden" }}
      >
      <div
        className={isMobile ? "relative h-full overflow-hidden" : "absolute left-1/2 top-1/2 overflow-hidden"}
        style={
          isMobile
            ? { width: `max(100vw, ${ratio * 100}vh)` }
            : {
                width: `max(100vw, ${ratio * 100}vh)`,
                height: `max(100vh, ${100 / ratio}vw)`,
                transform: "translate(-50%, -50%)",
              }
        }
      >
        <div
          className="vx-motion absolute inset-0 will-change-transform"
          style={{
            transform: camera,
            transformOrigin: "50% 50%",
            transition: `transform 1.4s ${EASE}`,
          }}
        >
          <img
            src={project.exterior}
            alt={project.title}
            className="vx-motion absolute inset-0 h-full w-full object-cover"
            style={{
              animation: `vx-kenburns 2.8s ${EASE} both`,
              opacity: ready ? 1 : 0,
              transition: "opacity 1.2s ease",
              filter: stage === "tour" ? "blur(6px) brightness(.5)" : "none",
            }}
            draggable={false}
          />

          {/* Floors / areas */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
            style={{
              opacity: ready && stage !== "tour" ? 1 : 0,
              transition: "opacity .8s ease .9s",
              pointerEvents: stage === "exterior" ? "auto" : "none",
            }}
          >
            <defs>
              <radialGradient id="vx-soft">
                <stop offset="0%" stopColor="black" />
                <stop offset="55%" stopColor="black" />
                <stop offset="100%" stopColor="white" />
              </radialGradient>
              <mask id="vx-spot">
                <rect x="0" y="0" width="100" height="100" fill="white" />
                {selected?.shape === "polygon" && <polygon points={selected.points} fill="black" />}
                {selected?.shape === "hotspot" && selected.at && (
                  <ellipse cx={selected.at[0]} cy={selected.at[1]} rx="16" ry="26" fill="url(#vx-soft)" />
                )}
              </mask>
            </defs>

            {/* Dim everything except the selected zone */}
            <rect
              x="0"
              y="0"
              width="100"
              height="100"
              fill="black"
              mask="url(#vx-spot)"
              style={{ opacity: stage === "focus" ? (selected?.plan ? 0.8 : 0.55) : 0, transition: "opacity 1s ease" }}
            />

            {project.zones
              .filter((z) => z.shape === "polygon")
              .map((z) => {
                const active = hovered === z.id || selectedId === z.id;
                return (
                  <polygon
                    key={z.id}
                    points={z.points}
                    role="button"
                    tabIndex={stage === "exterior" ? 0 : -1}
                    aria-label={tr(z.label)}
                    className="cursor-pointer outline-none"
                    vectorEffect="non-scaling-stroke"
                    fill={active ? "hsl(44 30% 58% / 0.32)" : "hsl(0 0% 100% / 0)"}
                    stroke={active ? "hsl(44 45% 72%)" : "hsl(0 0% 100% / 0.28)"}
                    strokeWidth={active ? 1.5 : 1}
                    strokeDasharray={active ? "none" : "4 6"}
                    style={{
                      transition: "fill .45s ease, stroke .45s ease",
                      animation: active ? "none" : "vx-dash 3s linear infinite",
                    }}
                    onPointerEnter={() => !isMobile && setHovered(z.id)}
                    onPointerLeave={() => setHovered((h) => (h === z.id ? null : h))}
                    onFocus={() => setHovered(z.id)}
                    onBlur={() => setHovered(null)}
                    onClick={() => selectZone(z)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        selectZone(z);
                      }
                    }}
                  />
                );
              })}
          </svg>

          {/* Hotspots (villas) */}
          {project.zones
            .filter((z) => z.shape === "hotspot" && z.at)
            .map((z, i) => {
              const [x, y] = z.at!;
              const active = hovered === z.id || selectedId === z.id;
              const visible = ready && (stage === "exterior" || (stage === "focus" && selectedId === z.id));
              return (
                <button
                  key={z.id}
                  type="button"
                  aria-label={tr(z.label)}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 outline-none"
                  style={{
                    left: `${x}%`,
                    top: `${y}%`,
                    opacity: visible ? 1 : 0,
                    pointerEvents: stage === "exterior" ? "auto" : "none",
                    transition: `opacity .7s ease ${stage === "exterior" ? 1 + i * 0.12 : 0}s`,
                  }}
                  onPointerEnter={() => !isMobile && setHovered(z.id)}
                  onPointerLeave={() => setHovered((h) => (h === z.id ? null : h))}
                  onFocus={() => setHovered(z.id)}
                  onBlur={() => setHovered(null)}
                  onClick={() => selectZone(z)}
                >
                  <span
                    className="vx-motion absolute inset-0 rounded-full border border-gold-light"
                    style={{ animation: "vx-pulse 2.2s ease-out infinite", animationDelay: `${i * 0.3}s` }}
                  />
                  <span
                    className={`relative flex h-4 w-4 items-center justify-center rounded-full border border-white/80 transition-all duration-300 md:h-5 md:w-5 ${
                      active ? "scale-125 bg-gold" : "bg-white/25 backdrop-blur-sm"
                    }`}
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                  </span>
                  {/* Mobile: always show the label */}
                  <span className="pointer-events-none absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap bg-dark-deep/70 px-2 py-1 text-[10px] uppercase tracking-[0.2em] backdrop-blur md:hidden">
                    {tr(z.label)}
                  </span>
                </button>
              );
            })}

          {/* Hover label card */}
          {hoveredZone && stage === "exterior" && (() => {
            const box = zoneBox(hoveredZone);
            const isHotspot = hoveredZone.shape === "hotspot";
            return (
              <div
                key={hoveredZone.id}
                className="pointer-events-none absolute z-10"
                style={{
                  left: `${box.cx}%`,
                  top: `${box.cy}%`,
                  transform: `translate(-50%, ${isHotspot ? "calc(-100% - 22px)" : "-50%"})`,
                }}
              >
                <div
                  className="vx-fadeup border border-white/15 bg-dark-deep/75 px-4 py-3 shadow-2xl backdrop-blur-md"
                  style={{ animationDuration: ".45s" }}
                >
                  <p className="text-[10px] uppercase tracking-[0.3em] text-gold">{tr(project.kind)}</p>
                  <p className="mt-1 whitespace-nowrap font-heading text-base font-light">{tr(hoveredZone.label)}</p>
                  {hoveredZone.sublabel && (
                    <p className="mt-0.5 whitespace-nowrap text-xs text-white/60">{tr(hoveredZone.sublabel)}</p>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      </div>

      {/* Legibility gradients */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-dark-deep/70 to-transparent" />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-80 bg-gradient-to-t from-dark-deep/90 via-dark-deep/40 to-transparent"
        style={{ opacity: stage === "exterior" ? 1 : 0, transition: "opacity .6s ease" }}
      />

      {/* ───────────── Interior tour ───────────── */}
      <div
        className="absolute inset-0"
        style={{
          opacity: stage === "tour" ? 1 : 0,
          pointerEvents: stage === "tour" ? "auto" : "none",
          transition: `opacity .9s ${EASE}`,
        }}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        {tourRooms.map((room, i) => (
          <div
            key={room.id}
            className="absolute inset-0 overflow-hidden"
            style={{ opacity: i === roomIndex ? 1 : 0, transition: `opacity 1.1s ${EASE}` }}
          >
            <img
              key={`${room.id}-${i === roomIndex && stage === "tour" ? "on" : "off"}`}
              src={room.image}
              alt={tr(room.name)}
              className="vx-motion h-full w-full object-cover"
              style={{ animation: i === roomIndex ? "vx-kenburns 9s ease-out both" : "none" }}
              draggable={false}
            />
          </div>
        ))}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-dark-deep/90 via-dark-deep/40 to-transparent" />

        {stage === "tour" && tourRooms[roomIndex] && (
          <div className="absolute inset-x-0 bottom-0 flex flex-col gap-6 p-5 md:flex-row md:items-end md:justify-between md:p-10">
            <div key={tourRooms[roomIndex].id} className="vx-fadeup">
              <p className="text-[10px] uppercase tracking-[0.35em] text-gold md:text-xs">
                {selected && tr(selected.label)} · {tr(ui.space)} {String(roomIndex + 1).padStart(2, "0")} /{" "}
                {String(tourRooms.length).padStart(2, "0")}
              </p>
              <h2 className="mt-2 font-heading text-3xl font-light leading-tight md:text-6xl">
                {tr(tourRooms[roomIndex].name)}
              </h2>
              <button
                type="button"
                onClick={() => setStage("focus")}
                className="mt-4 inline-flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-white/70 transition-colors hover:text-gold"
              >
                <ChevronLeft size={14} /> {tr(ui.spaces)}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden gap-2 lg:flex">
                {tourRooms.map((room, i) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setRoomIndex(i)}
                    aria-label={tr(room.name)}
                    className={`group relative h-14 w-20 overflow-hidden border transition-all duration-500 ${
                      i === roomIndex ? "border-gold" : "border-white/20 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img src={room.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  aria-label="Anterior"
                  className="flex h-12 w-12 items-center justify-center border border-white/25 bg-dark-deep/40 backdrop-blur transition-colors hover:border-gold hover:text-gold"
                >
                  <ArrowLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => step(1)}
                  aria-label="Seguinte"
                  className="flex h-12 w-12 items-center justify-center border border-white/25 bg-dark-deep/40 backdrop-blur transition-colors hover:border-gold hover:text-gold"
                >
                  <ArrowRight size={18} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ───────────── Floor plan viewer ───────────── */}
      {selected?.plan && (
        <div
          className="absolute z-10 flex flex-col items-center justify-center inset-x-0 top-16 bottom-[62vh] px-4 md:top-24 md:bottom-10 md:left-0 md:right-[420px] md:px-12"
          style={{
            opacity: stage === "focus" ? 1 : 0,
            transform: stage === "focus" ? "translateY(0) scale(1)" : "translateY(24px) scale(.96)",
            transition: `opacity .8s ease ${stage === "focus" ? ".9s" : "0s"}, transform 1s ${EASE} ${stage === "focus" ? ".9s" : "0s"}`,
            pointerEvents: stage === "focus" ? "auto" : "none",
          }}
        >
          <button
            type="button"
            onClick={() => openTour(0)}
            className="group relative flex h-full max-h-[620px] w-full max-w-[980px] items-center justify-center overflow-hidden rounded-sm bg-[#f2eee7] shadow-[0_30px_80px_-20px_rgba(0,0,0,.7)]"
            aria-label={tr(ui.enter)}
          >
            {(["axo", "flat"] as const).map((mode) => (
              <img
                key={mode}
                src={mode === "axo" ? selected.plan!.axo : selected.plan!.flat}
                alt={`${tr(selected.label)} — ${tr(mode === "axo" ? ui.plan3d : ui.plan2d)}`}
                className="absolute inset-0 m-auto h-full w-full object-contain p-4 mix-blend-multiply transition-all duration-700 md:p-10"
                style={{
                  opacity: planMode === mode ? 1 : 0,
                  transform: planMode === mode ? "scale(1)" : "scale(.97)",
                }}
                draggable={false}
              />
            ))}
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-2 bg-dark-deep/85 px-3 py-2 text-[10px] uppercase tracking-[0.25em] text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100">
              {tr(ui.enter)} <ArrowRight size={12} />
            </span>
          </button>
          <div className="mt-3 flex w-full max-w-[980px] items-center justify-between gap-3">
            <div className="inline-flex border border-white/20 bg-dark-deep/60 p-1 backdrop-blur">
              {(["axo", "flat"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPlanMode(mode)}
                  className={`px-3 py-1.5 text-[10px] uppercase tracking-[0.25em] transition-colors md:px-4 ${
                    planMode === mode ? "bg-gold text-dark-deep" : "text-white/70 hover:text-white"
                  }`}
                >
                  {tr(mode === "axo" ? ui.plan3d : ui.plan2d)}
                </button>
              ))}
            </div>
            <p className="hidden text-[10px] uppercase tracking-[0.25em] text-white/45 sm:block">{tr(ui.planNote)}</p>
          </div>
        </div>
      )}

      {/* ───────────── Selection panel ───────────── */}
      <aside
        className="absolute z-20 flex flex-col overflow-y-auto border-white/10 bg-dark-deep/80 backdrop-blur-xl inset-x-0 bottom-0 max-h-[62vh] border-t md:inset-x-auto md:right-0 md:top-0 md:bottom-0 md:max-h-none md:w-[420px] md:border-l md:border-t-0"
        style={{
          transform:
            stage === "focus" ? "translate(0,0)" : isMobile ? "translate(0,105%)" : "translate(105%,0)",
          transition: `transform .9s ${EASE} ${stage === "focus" ? ".35s" : "0s"}`,
        }}
        aria-hidden={stage !== "focus"}
      >
        {selected && (
          <div className="flex flex-1 flex-col p-6 md:p-10 md:pt-28">
            <button
              type="button"
              onClick={backToExterior}
              className="mb-6 inline-flex items-center gap-2 self-start text-[11px] uppercase tracking-[0.25em] text-white/60 transition-colors hover:text-gold"
            >
              <ChevronLeft size={14} /> {tr(ui.back)}
            </button>

            <p className="text-[10px] uppercase tracking-[0.35em] text-gold">
              {project.title} · {tr(project.kind)}
            </p>
            <h2 className="mt-2 font-heading text-3xl font-light leading-tight md:text-4xl">{tr(selected.label)}</h2>
            {selected.sublabel && <p className="mt-1 text-sm text-white/60">{tr(selected.sublabel)}</p>}
            <div className="my-6 h-px w-12 bg-gold/50" />

            <dl className="grid grid-cols-2 gap-px overflow-hidden border border-white/10 bg-white/10">
              {(selected.facts ?? project.facts).map((f) => (
                <div key={f.label.pt} className="bg-dark-deep/90 p-4">
                  <dt className="text-[10px] uppercase tracking-[0.25em] text-white/45">{tr(f.label)}</dt>
                  <dd className="mt-1 font-heading text-lg font-light">{tr(f.value)}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-xs text-white/45">{tr(ui.price)}</p>

            <p className="mb-3 mt-8 text-[10px] uppercase tracking-[0.3em] text-white/45">{tr(ui.spaces)}</p>
            <div className="grid grid-cols-3 gap-2">
              {tourRooms.map((room, i) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => openTour(i)}
                  className="group text-left"
                >
                  <div className="aspect-[4/3] overflow-hidden border border-white/10 transition-colors group-hover:border-gold">
                    <img
                      src={room.image}
                      alt={tr(room.name)}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                      loading="lazy"
                    />
                  </div>
                  <p className="mt-1.5 truncate text-[11px] text-white/70 group-hover:text-gold">{tr(room.name)}</p>
                </button>
              ))}
            </div>

            <div className="mt-8 flex flex-col gap-3 md:mt-auto md:pt-10">
              <button
                type="button"
                onClick={() => openTour(0)}
                className="inline-flex items-center justify-center gap-3 bg-gold px-6 py-4 text-xs uppercase tracking-[0.25em] text-dark-deep transition-colors hover:bg-gold-light"
              >
                {tr(ui.enter)} <ArrowRight size={16} />
              </button>
              <Link
                to="/#contact"
                className="inline-flex items-center justify-center border border-white/25 px-6 py-4 text-xs uppercase tracking-[0.25em] transition-colors hover:border-gold hover:text-gold"
              >
                {tr(ui.request)}
              </Link>
            </div>
          </div>
        )}
      </aside>

      {/* ───────────── Top bar ───────────── */}
      <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-between p-5 md:p-8">
        <Link to="/" aria-label="VLINGTON">
          <img src={logoNegative} alt="VLINGTON" className="h-6 w-auto md:h-8" />
        </Link>

        <ol className="hidden items-center gap-4 text-[10px] uppercase tracking-[0.3em] md:flex">
          {ui.steps.map((s, i) => (
            <li key={s.pt} className="flex items-center gap-4">
              <span
                className={`transition-colors duration-500 ${i === stageIndex ? "text-gold" : i < stageIndex ? "text-white/70" : "text-white/30"}`}
              >
                {String(i + 1).padStart(2, "0")} {tr(s)}
              </span>
              {i < ui.steps.length - 1 && <span className="h-px w-8 bg-white/20" />}
            </li>
          ))}
        </ol>

        <button
          type="button"
          onClick={exit}
          className="flex items-center gap-2 text-[11px] uppercase tracking-[0.25em] text-white/80 transition-colors hover:text-gold"
        >
          <span className="hidden sm:inline">{tr(ui.close)}</span>
          <X size={20} />
        </button>
      </header>

      {/* ───────────── Intro title ───────────── */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-5 pb-8 md:p-12 [text-shadow:0_2px_18px_rgba(0,0,0,.55)]"
        style={{ opacity: stage === "exterior" ? 1 : 0, transition: "opacity .5s ease" }}
      >
        {ready && (
          <>
            <p className="vx-fadeup text-[10px] uppercase tracking-[0.4em] text-gold md:text-xs" style={{ animationDelay: ".3s" }}>
              {tr(project.kind)} · {project.location}
            </p>
            <h1
              className="vx-fadeup mt-3 font-heading text-4xl font-light leading-none md:text-7xl"
              style={{ animationDelay: ".45s" }}
            >
              {project.title}
            </h1>
            <p className="vx-fadeup mt-4 max-w-md text-sm text-white/70 md:text-base" style={{ animationDelay: ".6s" }}>
              {tr(project.intro)}
            </p>
            <div
              className="vx-fadeup mt-6 inline-flex items-center gap-3 border border-white/20 bg-dark-deep/40 px-4 py-2 text-[10px] uppercase tracking-[0.3em] text-white/80 backdrop-blur"
              style={{ animationDelay: "1.1s" }}
            >
              <span className="relative flex h-2 w-2">
                <span className="vx-motion absolute inline-flex h-full w-full rounded-full bg-gold" style={{ animation: "vx-pulse 1.8s ease-out infinite" }} />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-gold" />
              </span>
              {tr(project.hint)}
              <span className="md:hidden text-white/50">· {tr(ui.swipe)}</span>
            </div>
          </>
        )}
      </div>

      <p className="pointer-events-none absolute bottom-3 right-5 z-10 hidden text-[10px] text-white/35 md:block">
        {tr(ui.disclaimer)}
      </p>
    </div>
  );
};

export default PropertyExplorer;
