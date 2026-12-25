import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  Crosshair,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  SeerahEvent,
  SeerahIndexPayload,
  SeerahProgressState,
  ThemeMode,
} from '../types/schema';
import {
  buildSeerahGeoGraph,
  countRevealedHereLinks,
  getEpisodeNumbersForEvent,
  getRegionParentForLocation,
  isEventConsideredCompleted,
  LOCATION_BY_ID,
  SeerahLocationId,
  SeerahLocationNode,
  SeerahMapSnapshot,
} from '../utils/seerahGeo';

interface SeerahJourneyMapProps {
  events: SeerahEvent[];
  seerahIndex: SeerahIndexPayload | null;
  seerahProgress: SeerahProgressState;
  theme: ThemeMode;
  loading?: boolean;
  initialSnapshot?: SeerahMapSnapshot | null;
  viewSwitcher?: React.ReactNode;
  langToggle?: React.ReactNode;
  returnToAyahPill?: React.ReactNode;
  onSnapshotChange?: (snapshot: SeerahMapSnapshot) => void;
  onOpenEpisodeReader: (eventId: string, snapshot: SeerahMapSnapshot) => void;
  onToggleEpisodeComplete: (episodeNumber: number) => void;
  onToggleEventComplete: (eventId: string) => void;
  onJumpToVerse: (surah: number, ayah: number) => void;
}

type RegionViewMode = 'overview' | 'makkah' | 'madinah';

interface CameraState {
  cx: number;
  cy: number;
  zoom: number;
}

interface MapPalette {
  sea: string;
  seaDeep: string;
  seaWave: string;
  land: string;
  landInner: string;
  coastStroke: string;
  bathymetry: string;
  contour: string;
  mountainLight: string;
  mountainShade: string;
  mountainStroke: string;
  desertDot: string;
  gridLine: string;
  frameStroke: string;
  pathUnread: string;
  pathGoldStart: string;
  pathGoldMid: string;
  pathGoldEnd: string;
  pathLitGlow: string;
  nodeMistFill: string;
  nodeMistStroke: string;
  nodeDoneFill: string;
  nodeDoneStroke: string;
  nodeActiveStroke: string;
  emeraldHalo: string;
  labelText: string;
  labelMuted: string;
  labelHalo: string;
  waterLabel: string;
  emberColor: string;
  glassBg: string;
}

function getMapPalette(theme: ThemeMode): MapPalette {
  if (theme === 'night') {
    return {
      sea: '#0C1015',
      seaDeep: '#090C10',
      seaWave: '#24303D',
      land: '#161A20',
      landInner: '#1D2229',
      coastStroke: '#384250',
      bathymetry: '#1F2833',
      contour: '#272E38',
      mountainLight: '#28303B',
      mountainShade: '#1D232B',
      mountainStroke: '#46505F',
      desertDot: '#2B323D',
      gridLine: '#1D222A',
      frameStroke: '#3A434F',
      pathUnread: '#515B69',
      pathGoldStart: '#B48825',
      pathGoldMid: '#F3DA8B',
      pathGoldEnd: '#D4AF37',
      pathLitGlow: 'rgba(212, 175, 55, 0.42)',
      nodeMistFill: '#21262E',
      nodeMistStroke: '#6D7785',
      nodeDoneFill: '#C89E2D',
      nodeDoneStroke: '#F5DF96',
      nodeActiveStroke: '#E8C55B',
      emeraldHalo: '#3FA87B',
      labelText: '#EFEAE0',
      labelMuted: '#9B9486',
      labelHalo: 'rgba(14, 17, 22, 0.92)',
      waterLabel: '#5A6B7D',
      emberColor: '#E0BA4B',
      glassBg: 'rgba(20, 24, 30, 0.86)',
    };
  }
  if (theme === 'sepia') {
    return {
      sea: '#DBD0BA',
      seaDeep: '#CFC2A8',
      seaWave: '#AE9A7C',
      land: '#EFE3CE',
      landInner: '#E5D5BA',
      coastStroke: '#9E8564',
      bathymetry: '#BEAB8C',
      contour: '#CBB89A',
      mountainLight: '#D8C6A7',
      mountainShade: '#BFA988',
      mountainStroke: '#7F674C',
      desertDot: '#BDAA8D',
      gridLine: '#DACCB2',
      frameStroke: '#9A8263',
      pathUnread: '#907B60',
      pathGoldStart: '#8E531F',
      pathGoldMid: '#D8A84E',
      pathGoldEnd: '#A96B21',
      pathLitGlow: 'rgba(181, 123, 36, 0.34)',
      nodeMistFill: '#E9DAC0',
      nodeMistStroke: '#7C674E',
      nodeDoneFill: '#8F571B',
      nodeDoneStroke: '#E7BF71',
      nodeActiveStroke: '#B57420',
      emeraldHalo: '#2F6B4E',
      labelText: '#2A1F15',
      labelMuted: '#6A5847',
      labelHalo: 'rgba(239, 227, 206, 0.92)',
      waterLabel: '#786752',
      emberColor: '#A96D24',
      glassBg: 'rgba(248, 241, 228, 0.88)',
    };
  }
  // Warm Paper (Archival Museum Parchment)
  return {
    sea: '#E0E8E4',
    seaDeep: '#D4DFDA',
    seaWave: '#9EB2AA',
    land: '#F7F1E4',
    landInner: '#EEE4D1',
    coastStroke: '#A59882',
    bathymetry: '#BBC8C2',
    contour: '#D5CBB5',
    mountainLight: '#E3D9C4',
    mountainShade: '#CABEA5',
    mountainStroke: '#8A7B64',
    desertDot: '#C9BDAA',
    gridLine: '#E6DEC9',
    frameStroke: '#9C8F79',
    pathUnread: '#928572',
    pathGoldStart: '#966516',
    pathGoldMid: '#E3BE62',
    pathGoldEnd: '#B88122',
    pathLitGlow: 'rgba(196, 142, 42, 0.34)',
    nodeMistFill: '#EFE6D5',
    nodeMistStroke: '#7F7361',
    nodeDoneFill: '#1E4D3B',
    nodeDoneStroke: '#D4A543',
    nodeActiveStroke: '#C89228',
    emeraldHalo: '#1E6B4F',
    labelText: '#1C1917',
    labelMuted: '#6A6054',
    labelHalo: 'rgba(247, 241, 228, 0.94)',
    waterLabel: '#677A73',
    emberColor: '#B88122',
    glassBg: 'rgba(255, 253, 248, 0.88)',
  };
}

// Organic continuous Darb al-Hijaz / Coastal Incense Highway path:
// Makkah Sanctuary (548, 576) -> Coastal Pass (438, 524) -> Wells of Badr (392, 464) ->
// Hijrah Valley (452, 422) -> Yathrib/Madinah (504, 386) -> Khaybar Oasis (488, 226) ->
// Tabuk (408, 146) -> Northern Frontier / Mu'tah & Sham (348, 74)
const DARB_AL_HIJAZ_PATH =
  'M 548 576 C 498 564, 460 546, 438 524 C 414 500, 396 482, 392 464 C 390 446, 444 426, 504 386 C 518 330, 502 276, 488 226 C 474 186, 434 166, 408 146 C 382 124, 362 96, 348 74';

// Maritime Red Sea migration arc: Shu'aybah / Jeddah coast (444, 586) -> Kingdom of Axum (192, 672)
const ABYSSINIA_PASSAGE_PATH =
  'M 548 576 C 498 584, 465 588, 438 594 C 362 612, 275 636, 192 672';

// Ta'if Mountain Escarpment Trail: Makkah Sanctuary (548, 576) -> Ta'if Highlands (724, 702)
const TAIF_PASS_PATH =
  'M 548 576 C 602 608, 668 652, 724 702';

// Eastern Inland Caravan Track: Makkah/Madinah -> Arabian Heartland / Najd (858, 446)
const NAJD_CARAVAN_PATH =
  'M 548 576 C 638 530, 746 492, 858 446';

const WORLD_WIDTH = 1200;
const WORLD_HEIGHT = 860;

const CAMERA_PRESETS: Record<RegionViewMode, CameraState> = {
  overview: { cx: 525, cy: 416, zoom: 1.08 },
  makkah: { cx: 556, cy: 582, zoom: 1.75 },
  madinah: { cx: 504, cy: 386, zoom: 1.85 },
};

const REGION_FIT_BOUNDS: Record<
  RegionViewMode,
  { minX: number; maxX: number; minY: number; maxY: number }
> = {
  // Frames Axum, Red Sea, Sham, Tabuk, Khaybar, Madinah, Badr, Makkah, Ta'if, and Najd cleanly
  overview: { minX: 115, maxX: 935, minY: 25, maxY: 760 },
  makkah: { minX: 410, maxX: 735, minY: 465, maxY: 705 },
  madinah: { minX: 370, maxX: 655, minY: 265, maxY: 495 },
};

const MIN_ZOOM = 0.62;
const MAX_ZOOM = 5.0;

function computeFitCamera(region: RegionViewMode, width: number, height: number): CameraState {
  const safeW = Math.max(120, width);
  const safeH = Math.max(120, height);
  const b = REGION_FIT_BOUNDS[region];
  const boundsW = b.maxX - b.minX;
  const boundsH = b.maxY - b.minY;
  const baseScale = Math.min(safeW / WORLD_WIDTH, safeH / WORLD_HEIGHT);
  const fitScale = Math.min(safeW / boundsW, safeH / boundsH);
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, fitScale / Math.max(baseScale, 0.0001)));
  return {
    cx: (b.minX + b.maxX) / 2,
    cy: (b.minY + b.maxY) / 2,
    zoom,
  };
}

export const SeerahJourneyMap: React.FC<SeerahJourneyMapProps> = ({
  events,
  seerahIndex,
  seerahProgress,
  theme,
  loading = false,
  initialSnapshot = null,
  viewSwitcher,
  langToggle,
  returnToAyahPill,
  onSnapshotChange,
  onOpenEpisodeReader,
  onToggleEpisodeComplete,
  onToggleEventComplete,
  onJumpToVerse,
}) => {
  const palette = useMemo(() => getMapPalette(theme), [theme]);

  const completedEpSet = useMemo(
    () => new Set(seerahProgress.completed_episodes || []),
    [seerahProgress.completed_episodes]
  );
  const completedEvSet = useMemo(
    () => new Set(seerahProgress.completed_events || []),
    [seerahProgress.completed_events]
  );

  const geoGraph = useMemo(
    () =>
      buildSeerahGeoGraph(
        events,
        seerahProgress.completed_episodes || [],
        seerahProgress.completed_events || [],
        101,
        seerahIndex?.total_events || 310
      ),
    [events, seerahProgress, seerahIndex]
  );

  const initialRegionMode: RegionViewMode =
    initialSnapshot?.mode === 'region' && initialSnapshot.activeRegion
      ? initialSnapshot.activeRegion
      : 'overview';
  const initialCamera: CameraState = initialSnapshot
    ? {
        cx: initialSnapshot.center[0],
        cy: initialSnapshot.center[1],
        zoom: initialSnapshot.zoom,
      }
    : CAMERA_PRESETS.overview;

  const [regionMode, setRegionMode] = useState<RegionViewMode>(initialRegionMode);
  const [selectedLocId, setSelectedLocId] = useState<SeerahLocationId | null>(
    initialSnapshot?.selectedWaypointId ?? null
  );
  const [hoveredLocId, setHoveredLocId] = useState<SeerahLocationId | null>(null);
  const [revelationsOnly, setRevelationsOnly] = useState(false);
  const [mobileListExpanded, setMobileListExpanded] = useState(false);

  // Native SVG viewBox camera state + container dimensions
  const containerRef = useRef<HTMLDivElement>(null);
  const dossierScrollRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 960, h: 600 });
  const [camera, setCamera] = useState<CameraState>(initialCamera);
  const cameraRef = useRef<CameraState>(initialCamera);
  const [isDragging, setIsDragging] = useState(false);
  const regionModeRef = useRef<RegionViewMode>(initialRegionMode);
  const hasRestoredSnapshotRef = useRef<boolean>(Boolean(initialSnapshot));
  const hasInitialFitRef = useRef<boolean>(false);
  const lastSizeRef = useRef<{ w: number; h: number } | null>(null);

  useEffect(() => {
    regionModeRef.current = regionMode;
  }, [regionMode]);

  const animFrameRef = useRef<number | null>(null);
  const inertiaFrameRef = useRef<number | null>(null);
  const velocityRef = useRef<{ vx: number; vy: number }>({ vx: 0, vy: 0 });
  const lastMoveTimeRef = useRef<number>(0);

  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragMovedRef = useRef(false);
  const pinchStartRef = useRef<{
    dist: number;
    zoom: number;
    midWorldX: number;
    midWorldY: number;
  } | null>(null);
  const lastDragPosRef = useRef<{ x: number; y: number } | null>(null);

  const prefersReducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Track container dimensions & automatically re-fit camera on orientation change or window resize
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 10 || rect.height <= 10) return;

      const prev = lastSizeRef.current;
      setViewportSize({ w: rect.width, h: rect.height });

      if (!hasInitialFitRef.current) {
        hasInitialFitRef.current = true;
        lastSizeRef.current = { w: rect.width, h: rect.height };
        if (!hasRestoredSnapshotRef.current) {
          const fitted = computeFitCamera(regionModeRef.current, rect.width, rect.height);
          cameraRef.current = fitted;
          setCamera(fitted);
        }
        return;
      }

      if (prev) {
        const wRatio = Math.abs(rect.width - prev.w) / Math.max(prev.w, 1);
        const hRatio = Math.abs(rect.height - prev.h) / Math.max(prev.h, 1);
        const prevAspect = prev.w / Math.max(prev.h, 1);
        const nextAspect = rect.width / Math.max(rect.height, 1);
        const flippedOrientation = (prevAspect < 1 && nextAspect >= 1) || (prevAspect >= 1 && nextAspect < 1);

        if (flippedOrientation || wRatio > 0.16 || hRatio > 0.16) {
          lastSizeRef.current = { w: rect.width, h: rect.height };
          const fitted = computeFitCamera(regionModeRef.current, rect.width, rect.height);
          cameraRef.current = fitted;
          setCamera(fitted);
        }
      }
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const baseScale = useMemo(
    () => Math.min(viewportSize.w / WORLD_WIDTH, viewportSize.h / WORLD_HEIGHT),
    [viewportSize]
  );

  const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

  const clampCamera = useCallback((next: CameraState): CameraState => {
    const z = clampZoom(next.zoom);
    return {
      cx: Math.max(40, Math.min(1160, next.cx)),
      cy: Math.max(20, Math.min(840, next.cy)),
      zoom: z,
    };
  }, []);

  const stopAnimations = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (inertiaFrameRef.current !== null) {
      cancelAnimationFrame(inertiaFrameRef.current);
      inertiaFrameRef.current = null;
    }
  }, []);

  const applyCameraImmediate = useCallback(
    (next: CameraState) => {
      const clamped = clampCamera(next);
      cameraRef.current = clamped;
      setCamera(clamped);
    },
    [clampCamera]
  );

  const animateCameraTo = useCallback(
    (target: CameraState, durationMs = 420) => {
      stopAnimations();
      const clampedTarget = clampCamera(target);
      if (prefersReducedMotion || durationMs <= 0) {
        applyCameraImmediate(clampedTarget);
        return;
      }

      const start = { ...cameraRef.current };
      const startTime = performance.now();

      const tick = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        // Smooth quintic ease-out (Ghost of Tsushima map glide)
        const ease = 1 - Math.pow(1 - t, 3.2);
        const cur: CameraState = {
          cx: start.cx + (clampedTarget.cx - start.cx) * ease,
          cy: start.cy + (clampedTarget.cy - start.cy) * ease,
          zoom: start.zoom + (clampedTarget.zoom - start.zoom) * ease,
        };
        cameraRef.current = cur;
        setCamera(cur);
        if (t < 1) {
          animFrameRef.current = requestAnimationFrame(tick);
        } else {
          animFrameRef.current = null;
        }
      };

      animFrameRef.current = requestAnimationFrame(tick);
    },
    [applyCameraImmediate, clampCamera, prefersReducedMotion, stopAnimations]
  );

  useEffect(() => () => stopAnimations(), [stopAnimations]);

  // Compute live SVG viewBox matching the container's exact aspect ratio (zero blur on any DPI)
  const viewBox = useMemo(() => {
    const pxPerUnit = Math.max(0.15, baseScale * camera.zoom);
    const vbW = viewportSize.w / pxPerUnit;
    const vbH = viewportSize.h / pxPerUnit;
    return {
      x: camera.cx - vbW / 2,
      y: camera.cy - vbH / 2,
      w: vbW,
      h: vbH,
      pxPerUnit,
    };
  }, [baseScale, camera, viewportSize]);

  // Convert screen pixel coordinates inside container to SVG world coordinates
  const screenToWorld = useCallback(
    (clientX: number, clientY: number, cam: CameraState) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return { x: cam.cx, y: cam.cy };
      const pxPerUnit = Math.max(0.15, baseScale * cam.zoom);
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      const vbW = rect.width / pxPerUnit;
      const vbH = rect.height / pxPerUnit;
      return {
        x: cam.cx - vbW / 2 + localX / pxPerUnit,
        y: cam.cy - vbH / 2 + localY / pxPerUnit,
      };
    },
    [baseScale]
  );

  // Determine semantic region view visibility
  const effectiveRegion: RegionViewMode = useMemo(() => {
    if (regionMode !== 'overview') return regionMode;
    // Also reveal local cluster automatically when user zooms in deep near Makkah or Madinah
    if (camera.zoom >= 1.65) {
      const distMakkah = Math.hypot(camera.cx - 556, camera.cy - 582);
      const distMadinah = Math.hypot(camera.cx - 504, camera.cy - 386);
      if (distMakkah < 165) return 'makkah';
      if (distMadinah < 165) return 'madinah';
    }
    return 'overview';
  }, [camera.cx, camera.cy, camera.zoom, regionMode]);

  const enterRegionFocus = useCallback(
    (region: RegionViewMode, focusPoint?: { x: number; y: number }) => {
      setRegionMode(region);
      const fitted = computeFitCamera(region, viewportSize.w, viewportSize.h);
      if (focusPoint && region !== 'overview') {
        animateCameraTo({ cx: focusPoint.x, cy: focusPoint.y, zoom: Math.max(fitted.zoom, CAMERA_PRESETS[region].zoom * 0.92) }, 440);
      } else {
        animateCameraTo(fitted, 440);
      }
    },
    [animateCameraTo, viewportSize.h, viewportSize.w]
  );

  const handleZoomBy = useCallback(
    (factor: number) => {
      const targetZoom = clampZoom(cameraRef.current.zoom * factor);
      const selectedScope = selectedLocId ? LOCATION_BY_ID[selectedLocId]?.regionScope : null;
      if (targetZoom < 1.02 && regionMode !== 'overview' && (!selectedScope || selectedScope === 'overview')) {
        setRegionMode('overview');
      }
      animateCameraTo(
        {
          cx: cameraRef.current.cx,
          cy: cameraRef.current.cy,
          zoom: targetZoom,
        },
        240
      );
    },
    [animateCameraTo, regionMode, selectedLocId]
  );

  // Wheel zoom anchored around pointer position
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stopAnimations();
      const factor = e.deltaY < 0 ? 1.13 : 0.885;
      const cur = cameraRef.current;
      const nextZoom = clampZoom(cur.zoom * factor);
      const worldUnderMouse = screenToWorld(e.clientX, e.clientY, cur);
      const rect = el.getBoundingClientRect();
      const nextPxPerUnit = Math.max(0.15, baseScale * nextZoom);
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const nextVbW = rect.width / nextPxPerUnit;
      const nextVbH = rect.height / nextPxPerUnit;
      const nextCx = worldUnderMouse.x - localX / nextPxPerUnit + nextVbW / 2;
      const nextCy = worldUnderMouse.y - localY / nextPxPerUnit + nextVbH / 2;

      applyCameraImmediate({ cx: nextCx, cy: nextCy, zoom: nextZoom });
      const selectedScope = selectedLocId ? LOCATION_BY_ID[selectedLocId]?.regionScope : null;
      if (nextZoom < 1.02 && regionMode !== 'overview' && (!selectedScope || selectedScope === 'overview')) {
        setRegionMode('overview');
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [applyCameraImmediate, baseScale, regionMode, screenToWorld, selectedLocId, stopAnimations]);

  // Pointer & Touch Gestures (Single-finger Pan with Inertia + Two-finger Anchored Pinch)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    stopAnimations();
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragMovedRef.current = false;
    velocityRef.current = { vx: 0, vy: 0 };

    if (activePointersRef.current.size === 1) {
      lastDragPosRef.current = { x: e.clientX, y: e.clientY };
      lastMoveTimeRef.current = performance.now();
      setIsDragging(true);
    } else if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midScreenX = (pts[0].x + pts[1].x) / 2;
      const midScreenY = (pts[0].y + pts[1].y) / 2;
      const midWorld = screenToWorld(midScreenX, midScreenY, cameraRef.current);
      pinchStartRef.current = {
        dist: Math.max(1, dist),
        zoom: cameraRef.current.zoom,
        midWorldX: midWorld.x,
        midWorldY: midWorld.y,
      };
      lastDragPosRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midScreenX = (pts[0].x + pts[1].x) / 2;
      const midScreenY = (pts[0].y + pts[1].y) / 2;
      const ratio = dist / pinchStartRef.current.dist;
      const nextZoom = clampZoom(pinchStartRef.current.zoom * ratio);

      const rect = containerRef.current?.getBoundingClientRect();
      if (rect) {
        const nextPxPerUnit = Math.max(0.15, baseScale * nextZoom);
        const localX = midScreenX - rect.left;
        const localY = midScreenY - rect.top;
        const nextVbW = rect.width / nextPxPerUnit;
        const nextVbH = rect.height / nextPxPerUnit;
        const nextCx = pinchStartRef.current.midWorldX - localX / nextPxPerUnit + nextVbW / 2;
        const nextCy = pinchStartRef.current.midWorldY - localY / nextPxPerUnit + nextVbH / 2;
        dragMovedRef.current = true;
        applyCameraImmediate({ cx: nextCx, cy: nextCy, zoom: nextZoom });
      }
      return;
    }

    if (activePointersRef.current.size === 1 && lastDragPosRef.current) {
      const dx = e.clientX - lastDragPosRef.current.x;
      const dy = e.clientY - lastDragPosRef.current.y;
      if (Math.hypot(dx, dy) > 3) {
        dragMovedRef.current = true;
      }
      const now = performance.now();
      const dt = Math.max(8, now - lastMoveTimeRef.current);
      lastMoveTimeRef.current = now;
      lastDragPosRef.current = { x: e.clientX, y: e.clientY };

      const cur = cameraRef.current;
      const pxPerUnit = Math.max(0.15, baseScale * cur.zoom);
      const worldDx = -dx / pxPerUnit;
      const worldDy = -dy / pxPerUnit;

      // Exponentially smoothed release velocity (SVG units per ms)
      const instVx = worldDx / dt;
      const instVy = worldDy / dt;
      velocityRef.current = {
        vx: velocityRef.current.vx * 0.45 + instVx * 0.55,
        vy: velocityRef.current.vy * 0.45 + instVy * 0.55,
      };

      applyCameraImmediate({
        cx: cur.cx + worldDx,
        cy: cur.cy + worldDy,
        zoom: cur.zoom,
      });
    }
  };

  const startInertiaGlide = useCallback(() => {
    if (prefersReducedMotion) return;
    let { vx, vy } = velocityRef.current;
    // Scale to ~16ms frame step
    vx *= 15;
    vy *= 15;
    if (Math.hypot(vx, vy) < 0.4) return;

    const glide = () => {
      vx *= 0.9;
      vy *= 0.9;
      if (Math.hypot(vx, vy) < 0.12) {
        inertiaFrameRef.current = null;
        return;
      }
      const cur = cameraRef.current;
      applyCameraImmediate({
        cx: cur.cx + vx,
        cy: cur.cy + vy,
        zoom: cur.zoom,
      });
      inertiaFrameRef.current = requestAnimationFrame(glide);
    };
    inertiaFrameRef.current = requestAnimationFrame(glide);
  }, [applyCameraImmediate, prefersReducedMotion]);

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 1) {
      const remaining = Array.from(activePointersRef.current.values())[0];
      lastDragPosRef.current = { x: remaining.x, y: remaining.y };
    } else if (activePointersRef.current.size === 0) {
      lastDragPosRef.current = null;
      setIsDragging(false);
      if (dragMovedRef.current) {
        startInertiaGlide();
        window.setTimeout(() => {
          dragMovedRef.current = false;
        }, 0);
      }
    }
  };

  const selectedNode: SeerahLocationNode | null = selectedLocId
    ? geoGraph.nodeById[selectedLocId] || null
    : null;

  // Docked panel always displays the explicitly selected waypoint or smoothly defaults to active journey location
  const dockedNode: SeerahLocationNode | null =
    selectedNode ||
    geoGraph.nodeById[geoGraph.activeLocationId] ||
    geoGraph.nodes.find((n) => n.events.length > 0) ||
    geoGraph.nodes[0] ||
    null;

  const displayedEvents = useMemo(() => {
    if (!dockedNode) return [];
    if (!revelationsOnly) return dockedNode.events;
    return dockedNode.events.filter((ev) => countRevealedHereLinks(ev) > 0);
  }, [dockedNode, revelationsOnly]);

  const buildSnapshot = useCallback(
    (overrideSelectedId?: SeerahLocationId | null): SeerahMapSnapshot => {
      const locId = overrideSelectedId !== undefined ? overrideSelectedId : selectedLocId;
      const loc = locId ? LOCATION_BY_ID[locId] : null;
      const label =
        loc?.returnLabel ||
        (effectiveRegion === 'makkah'
          ? 'Makkah'
          : effectiveRegion === 'madinah'
          ? 'Yathrib'
          : 'Arabia');
      return {
        mode: effectiveRegion === 'overview' ? 'macro' : 'region',
        activeRegion: effectiveRegion === 'overview' ? null : effectiveRegion,
        selectedWaypointId: locId,
        locationLabel: label,
        zoom: Number(cameraRef.current.zoom.toFixed(3)),
        center: [
          Number(cameraRef.current.cx.toFixed(1)),
          Number(cameraRef.current.cy.toFixed(1)),
        ],
      };
    },
    [effectiveRegion, selectedLocId]
  );

  // Persist snapshot smoothly across Seerah sub-tab switches
  useEffect(() => {
    if (!onSnapshotChange) return;
    const timer = window.setTimeout(() => {
      onSnapshotChange(buildSnapshot());
    }, 120);
    return () => window.clearTimeout(timer);
  }, [buildSnapshot, camera, onSnapshotChange]);

  const selectLocation = useCallback(
    (node: SeerahLocationNode, options?: { keepCurrentZoom?: boolean }) => {
      const loc = node.location;
      setSelectedLocId(loc.id);
      setHoveredLocId(null);
      if (dossierScrollRef.current) {
        dossierScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }

      // Semantic regional zoom transition when clicking Makkah or Madinah from Overview
      if (effectiveRegion === 'overview' && (loc.id === 'makkah' || loc.id === 'madinah')) {
        enterRegionFocus(loc.id, { x: loc.x, y: loc.y });
        return;
      }

      const parentRegion = getRegionParentForLocation(loc.id);
      if (parentRegion && (loc.regionScope !== 'overview' || effectiveRegion === parentRegion)) {
        setRegionMode(parentRegion);
        const targetZoom = options?.keepCurrentZoom
          ? cameraRef.current.zoom
          : Math.max(cameraRef.current.zoom, CAMERA_PRESETS[parentRegion].zoom);
        animateCameraTo({ cx: loc.x, cy: loc.y, zoom: targetZoom }, 360);
      } else {
        const targetZoom = options?.keepCurrentZoom
          ? cameraRef.current.zoom
          : Math.max(cameraRef.current.zoom, 1.25);
        animateCameraTo({ cx: loc.x, cy: loc.y, zoom: targetZoom }, 360);
      }
    },
    [animateCameraTo, effectiveRegion, enterRegionFocus]
  );

  const handleWaypointSelect = useCallback(
    (node: SeerahLocationNode) => {
      if (dragMovedRef.current) return;
      selectLocation(node);
    },
    [selectLocation]
  );

  const handleResetToCurrentStep = useCallback(() => {
    const activeLoc = LOCATION_BY_ID[geoGraph.activeLocationId];
    if (!activeLoc) {
      enterRegionFocus('overview');
      return;
    }
    setSelectedLocId(activeLoc.id);
    const parentRegion = getRegionParentForLocation(activeLoc.id);
    if (parentRegion && activeLoc.regionScope !== 'overview') {
      enterRegionFocus(parentRegion, { x: activeLoc.x, y: activeLoc.y });
    } else {
      setRegionMode('overview');
      animateCameraTo({ cx: activeLoc.x, cy: activeLoc.y, zoom: 1.45 }, 440);
    }
  }, [animateCameraTo, enterRegionFocus, geoGraph.activeLocationId]);

  const handleReturnOverview = useCallback(() => {
    setHoveredLocId(null);
    enterRegionFocus('overview');
  }, [enterRegionFocus]);

  // Visible waypoints filtered cleanly by Semantic Region Scope
  const visibleNodes = useMemo(() => {
    return geoGraph.nodes.filter((n) => {
      if (n.location.regionScope === 'overview') return true;
      if (effectiveRegion === 'makkah' && n.location.regionScope === 'makkah') return true;
      if (effectiveRegion === 'madinah' && n.location.regionScope === 'madinah') return true;
      return false;
    });
  }, [effectiveRegion, geoGraph.nodes]);

  // Tooltip node anchored neatly in rendered container coordinates
  const hoveredNode = useMemo(
    () => (hoveredLocId ? geoGraph.nodeById[hoveredLocId] || null : null),
    [geoGraph.nodeById, hoveredLocId]
  );

  const tooltipScreenPos = useMemo(() => {
    if (!hoveredNode) return null;
    const screenX = (hoveredNode.location.x - viewBox.x) * viewBox.pxPerUnit;
    const screenY = (hoveredNode.location.y - viewBox.y) * viewBox.pxPerUnit;
    const flipBelow = screenY < 165;
    const clampedX = Math.max(115, Math.min(viewportSize.w - 115, screenX));
    return {
      left: clampedX,
      top: flipBelow ? Math.min(viewportSize.h - 115, screenY + 26) : Math.max(14, screenY - 22),
      flipBelow,
    };
  }, [hoveredNode, viewBox, viewportSize]);

  const activeLocName =
    LOCATION_BY_ID[geoGraph.activeLocationId]?.shortNameEn || 'Makkah Sanctuary';

  const makkahLocalNodes = useMemo(
    () =>
      geoGraph.nodes.filter(
        (n) => n.location.id === 'makkah' || n.location.regionScope === 'makkah'
      ),
    [geoGraph.nodes]
  );
  const madinahLocalNodes = useMemo(
    () =>
      geoGraph.nodes.filter(
        (n) => n.location.id === 'madinah' || n.location.regionScope === 'madinah'
      ),
    [geoGraph.nodes]
  );

  const overviewTerritoryNodes = useMemo(
    () =>
      geoGraph.nodes
        .filter(
          (n) =>
            n.location.regionScope === 'overview' &&
            (n.events.length > 0 || n.location.id === 'makkah' || n.location.id === 'madinah')
        )
        .sort((a, b) => a.firstOrderIndex - b.firstOrderIndex),
    [geoGraph.nodes]
  );

  // Keyboard navigation inside Journey Map: Escape returns to overview, ArrowLeft/ArrowRight cycles waypoints
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'Escape' && regionMode !== 'overview') {
        handleReturnOverview();
        return;
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const list = [...visibleNodes]
          .filter((n) => n.events.length > 0 || n.location.id === 'makkah' || n.location.id === 'madinah')
          .sort((a, b) => a.firstOrderIndex - b.firstOrderIndex);
        if (list.length === 0) return;
        const curId = dockedNode?.location.id;
        const curIdx = Math.max(0, list.findIndex((n) => n.location.id === curId));
        const nextIdx =
          e.key === 'ArrowRight'
            ? (curIdx + 1) % list.length
            : (curIdx - 1 + list.length) % list.length;
        selectLocation(list[nextIdx], { keepCurrentZoom: true });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dockedNode, handleReturnOverview, regionMode, selectLocation, visibleNodes]);

  const dockedParentRegion = dockedNode
    ? getRegionParentForLocation(dockedNode.location.id)
    : null;
  const dossierPillNodes = useMemo(() => {
    if (dockedParentRegion === 'makkah') return makkahLocalNodes;
    if (dockedParentRegion === 'madinah') return madinahLocalNodes;
    return overviewTerritoryNodes;
  }, [dockedParentRegion, madinahLocalNodes, makkahLocalNodes, overviewTerritoryNodes]);

  return (
    <div className="seerah-map-workspace w-full animate-fade-in">
      {/* Return to Ayah deep-link pill (when arriving from Quran Reader) */}
      {returnToAyahPill && (
        <div
          className="px-3 sm:px-5 pt-2 pb-1 border-b pl-safe pr-safe shrink-0"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {returnToAyahPill}
        </div>
      )}

      {/* TOP COMMAND STRIP: All Journey Chrome strictly OUTSIDE & ABOVE the map frame */}
      <div
        className="seerah-command-strip border-b flex flex-wrap items-center justify-between gap-2 shrink-0 pl-safe pr-safe"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          {viewSwitcher}
          {effectiveRegion !== 'overview' && (
            <button
              type="button"
              onClick={handleReturnOverview}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors hover:opacity-85"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Overview</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink-0">
          {/* Slim Progress Indicator */}
          <div className="flex items-center gap-2 shrink-0">
            {loading && (
              <Loader2
                className="w-3 h-3 animate-spin shrink-0"
                style={{ color: 'var(--accent)' }}
                aria-label="Loading timeline"
              />
            )}
            <span
              className="text-[11px] font-medium tabular-nums whitespace-nowrap"
              style={{ color: 'var(--text-secondary)' }}
            >
              <strong style={{ color: 'var(--text-primary)' }}>
                {geoGraph.completedEpisodesCount}/{geoGraph.totalEpisodesCount}
              </strong>{' '}
              Ep
              <span className="mx-1 opacity-50">·</span>
              <span style={{ color: 'var(--accent)' }}>{geoGraph.percentIlluminated}%</span>
            </span>
            <div
              className="hidden sm:block h-1.5 w-16 lg:w-24 rounded-full overflow-hidden shrink-0"
              style={{ backgroundColor: 'var(--bg-muted)' }}
              aria-hidden="true"
            >
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${Math.max(
                    geoGraph.percentIlluminated,
                    geoGraph.completedEventsCount > 0 ? 3 : 0
                  )}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
          </div>

          {/* Resume Active Episode */}
          <button
            type="button"
            onClick={handleResetToCurrentStep}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
            title={`Center map on ${activeLocName}`}
          >
            <Crosshair className="w-3 h-3 shrink-0" />
            <span>
              {geoGraph.nextUnreadEpisodeNum
                ? `Resume Ep ${geoGraph.nextUnreadEpisodeNum}`
                : 'Current Step'}
            </span>
          </button>

          {/* Direct Revelations Filter Toggle */}
          <button
            type="button"
            onClick={() => setRevelationsOnly((v) => !v)}
            aria-pressed={revelationsOnly}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            style={{
              backgroundColor: revelationsOnly ? 'var(--accent-soft)' : 'var(--bg-canvas)',
              borderColor: revelationsOnly ? 'var(--accent)' : 'var(--border-hairline)',
              color: revelationsOnly ? 'var(--accent)' : 'var(--text-secondary)',
            }}
            title="Filter dossier to events with direct Quran revelations"
          >
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="hidden sm:inline">Direct Revelations</span>
            <span className="sm:hidden">Revelations</span>
          </button>

          {/* Language toggle shown on desktop command strip */}
          {langToggle && <div className="hidden xl:flex shrink-0">{langToggle}</div>}
        </div>
      </div>

      {/* MAIN RESPONSIVE SPLIT: Portrait Vertical Stack | Landscape 54/46 | Desktop Full-Viewport Flex */}
      <div className="seerah-map-split flex-1 min-h-0">
        {/* MAP COLUMN (Unobstructed SVG Canvas + Legend Footer completely OUTSIDE below border) */}
        <div
          className={`seerah-map-column min-w-0 flex flex-col ${
            mobileListExpanded ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Interactive Native-DPI SVG Cartographic Canvas */}
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUpOrCancel}
            onPointerCancel={handlePointerUpOrCancel}
            onMouseLeave={() => setHoveredLocId(null)}
            className={`seerah-map-canvas relative overflow-hidden select-none touch-none ${
              isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            style={{ backgroundColor: palette.sea }}
          >
            {/* Subtle Atmospheric Museum Vignette */}
            <div
              className="pointer-events-none absolute inset-0 z-10"
              style={{
                boxShadow:
                  theme === 'night'
                    ? 'inset 0 0 110px rgba(0,0,0,0.72)'
                    : 'inset 0 0 85px rgba(45,32,14,0.14)',
              }}
            />

          <svg
            viewBox={`${viewBox.x.toFixed(2)} ${viewBox.y.toFixed(2)} ${viewBox.w.toFixed(
              2
            )} ${viewBox.h.toFixed(2)}`}
            className="w-full h-full block"
            shapeRendering="geometricPrecision"
            textRendering="geometricPrecision"
            role="img"
            aria-label="Ghost of Tsushima style historical cartographic map of Arabia and the Hijaz during the Prophetic Seerah"
          >
            <defs>
              {/* Gold Leaf Foil Trail Gradient */}
              <linearGradient id="goldLeafFoil" x1="0%" y1="100%" x2="25%" y2="0%">
                <stop offset="0%" stopColor={palette.pathGoldStart} />
                <stop offset="48%" stopColor={palette.pathGoldMid} />
                <stop offset="100%" stopColor={palette.pathGoldEnd} />
              </linearGradient>

              {/* Soft Gold Brush Glow */}
              <filter id="goldBrushGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="3.4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>

              {/* Copperplate Sea Wave Hatch Pattern */}
              <pattern
                id="copperplateSea"
                width="64"
                height="28"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M 4 10 Q 16 6 28 10 T 52 10"
                  fill="none"
                  stroke={palette.seaWave}
                  strokeWidth="0.7"
                  opacity="0.28"
                />
                <path
                  d="M 18 22 Q 30 18 42 22 T 64 22"
                  fill="none"
                  stroke={palette.seaWave}
                  strokeWidth="0.65"
                  opacity="0.2"
                />
              </pattern>

              {/* Desert Dune Stipple Texture */}
              <pattern id="desertStipple" width="44" height="44" patternUnits="userSpaceOnUse">
                <circle cx="9" cy="12" r="0.75" fill={palette.desertDot} opacity="0.45" />
                <circle cx="28" cy="24" r="0.65" fill={palette.desertDot} opacity="0.35" />
                <circle cx="19" cy="36" r="0.7" fill={palette.desertDot} opacity="0.3" />
                <circle cx="38" cy="9" r="0.6" fill={palette.desertDot} opacity="0.32" />
              </pattern>

              {/* Curved Path for Red Sea Calligraphy Label */}
              <path id="redSeaLabelArc" d="M 272 340 C 310 470, 368 598, 434 745" />

              {/* Arabian Peninsula Land Wash */}
              <radialGradient id="hijazParchment" cx="47%" cy="54%" r="54%">
                <stop offset="0%" stopColor={palette.land} stopOpacity="1" />
                <stop offset="68%" stopColor={palette.landInner} stopOpacity="0.96" />
                <stop offset="100%" stopColor={palette.land} stopOpacity="0.94" />
              </radialGradient>

              <radialGradient id="axumParchment" cx="24%" cy="74%" r="38%">
                <stop offset="0%" stopColor={palette.landInner} stopOpacity="0.96" />
                <stop offset="100%" stopColor={palette.land} stopOpacity="0.9" />
              </radialGradient>
            </defs>

            {/* 1. Extended Sea Backdrop so panning never hits raw void */}
            <rect x="-800" y="-600" width="2800" height="2100" fill={palette.sea} />
            <rect x="-400" y="-300" width="2000" height="1500" fill="url(#copperplateSea)" />

            {/* 2. Landmass: Kingdom of Axum / East Africa Coastline (SW) */}
            <path
              d="M -300 320 L -20 345 C 45 352, 92 384, 138 436 C 194 494, 244 558, 294 636 C 336 700, 396 772, 462 960 L -300 960 Z"
              fill="url(#axumParchment)"
              stroke={palette.coastStroke}
              strokeWidth="2.1"
            />
            {/* Red Sea Copperplate Coastal Bathymetry Contours (African Side) */}
            <path
              d="M 10 375 C 70 400, 128 446, 178 504 C 228 564, 274 628, 318 704 C 350 760, 384 812, 420 890"
              fill="none"
              stroke={palette.bathymetry}
              strokeWidth="1.1"
              opacity="0.7"
            />
            <path
              d="M 48 408 C 102 436, 152 478, 198 534 C 244 590, 286 650, 328 724"
              fill="none"
              stroke={palette.bathymetry}
              strokeWidth="0.8"
              strokeDasharray="4 4"
              opacity="0.55"
            />
            {/* Axum Highland Contours */}
            <path
              d="M 28 558 C 88 566, 166 594, 224 652 C 266 694, 290 752, 304 832"
              fill="none"
              stroke={palette.contour}
              strokeWidth="1.15"
            />

            {/* 3. Landmass: Levant, Sinai Edge, and Arabian Peninsula */}
            <path
              d="
                M 255 -280
                L 1600 -280
                L 1600 1120
                L 585 1120
                C 566 955, 535 842, 502 762
                C 478 708, 456 660, 442 612
                C 428 564, 412 520, 390 478
                C 365 426, 352 374, 340 324
                C 330 280, 316 240, 300 204
                C 284 166, 273 184, 258 220
                C 242 254, 210 248, 196 202
                C 180 148, 222 86, 256 32
                Z
              "
              fill="url(#hijazParchment)"
              stroke={palette.coastStroke}
              strokeWidth="2.3"
            />
            {/* Subtle parchment desert stipple overlay */}
            <path
              d="M 380 40 L 1160 40 L 1160 830 L 540 830 C 495 725, 450 615, 410 495 C 370 375, 345 250, 310 155 Z"
              fill="url(#desertStipple)"
              className="pointer-events-none"
            />

            {/* Arabian / Persian Gulf Water Cutout (NE) */}
            <path
              d="M 1020 -260 L 1600 -260 L 1600 350 C 1380 340, 1185 288, 1110 198 C 1068 128, 1035 55, 1020 -260 Z"
              fill={palette.sea}
              stroke={palette.coastStroke}
              strokeWidth="2"
            />

            {/* Red Sea Copperplate Coastal Bathymetry Contours (Arabian Coastline) */}
            <g fill="none" stroke={palette.bathymetry}>
              <path
                d="M 272 238 C 296 276, 318 326, 338 386 C 362 456, 396 534, 424 614 C 450 688, 480 762, 514 845"
                strokeWidth="1.2"
                opacity="0.72"
              />
              <path
                d="M 256 264 C 282 304, 306 356, 326 414 C 350 484, 382 558, 410 638 C 436 710, 462 778, 492 848"
                strokeWidth="0.85"
                strokeDasharray="6 4"
                opacity="0.55"
              />
              <path
                d="M 244 295 C 270 338, 294 388, 314 446 C 338 516, 368 590, 396 668"
                strokeWidth="0.7"
                strokeDasharray="2 5"
                opacity="0.42"
              />
            </g>

            {/* 4. Subtle Rhumb / Cartographic Graticule Grid */}
            <g stroke={palette.gridLine} strokeWidth="0.8" strokeDasharray="3 7" opacity="0.7">
              <line x1="42" y1="180" x2="1158" y2="180" />
              <line x1="42" y1="360" x2="1158" y2="360" />
              <line x1="42" y1="540" x2="1158" y2="540" />
              <line x1="42" y1="720" x2="1158" y2="720" />
              <line x1="220" y1="28" x2="220" y2="832" />
              <line x1="460" y1="28" x2="460" y2="832" />
              <line x1="700" y1="28" x2="700" y2="832" />
              <line x1="940" y1="28" x2="940" y2="832" />
            </g>

            {/* 5. Layered Hand-Shaded Sarawat Mountain Range & Key Peaks */}
            <g className="pointer-events-none">
              {/* Topographic Escarpment Contours */}
              <g fill="none" stroke={palette.contour} strokeWidth="1.05">
                <path d="M 380 120 C 425 210, 468 312, 502 426 C 534 534, 588 648, 668 776" />
                <path d="M 416 105 C 466 200, 518 308, 560 432 C 600 554, 654 666, 734 786" />
                <ellipse cx="858" cy="446" rx="158" ry="118" strokeDasharray="5 6" opacity="0.8" />
                <ellipse cx="860" cy="448" rx="102" ry="74" opacity="0.6" />
                {/* Empty Quarter (Rub' al-Khali) sweeping sand dune lines */}
                <path d="M 790 660 Q 865 636 945 656 T 1095 642" opacity="0.65" />
                <path d="M 820 704 Q 900 680 985 700 T 1110 686" opacity="0.55" />
                <path d="M 845 748 Q 925 726 1015 744" opacity="0.45" />
              </g>

              {/* Hand-Shaded Sarawat Escarpment Ridgelines (Lit western slope + copperplate hachured eastern shadow) */}
              {[
                // Tabuk / Northern Hijaz range
                { cx: 365, cy: 108, w: 54, h: 20 },
                { cx: 446, cy: 184, w: 46, h: 17 },
                // Uhud granite ridge (north of Madinah)
                { cx: 536, cy: 292, w: 44, h: 18 },
                // Western Hijaz spine
                { cx: 432, cy: 386, w: 40, h: 16 },
                // Jabal al-Nour ridge
                { cx: 604, cy: 486, w: 42, h: 17 },
                // Jabal Thawr ridge
                { cx: 520, cy: 648, w: 42, h: 17 },
                // Ta'if Sarawat highlands (dramatic stepped escarpment)
                { cx: 718, cy: 684, w: 68, h: 24 },
                { cx: 752, cy: 742, w: 60, h: 22 },
                // Najd Shammar hills
                { cx: 758, cy: 318, w: 50, h: 16 },
              ].map((ridge, idx) => {
                const x0 = ridge.cx - ridge.w / 2;
                const xMid = ridge.cx - ridge.w * 0.06;
                const xPeak2 = ridge.cx + ridge.w * 0.18;
                const x1 = ridge.cx + ridge.w / 2;
                const yBase = ridge.cy + ridge.h * 0.4;
                const yPeak = ridge.cy - ridge.h * 0.65;
                const yPeak2 = ridge.cy - ridge.h * 0.35;

                return (
                  <g key={`ridge-${idx}`} opacity="0.88">
                    {/* Lit sunward slope */}
                    <path
                      d={`M ${x0} ${yBase} Q ${(x0 + xMid) / 2} ${ridge.cy} ${xMid} ${yPeak} L ${
                        xMid + 3
                      } ${yBase} Z`}
                      fill={palette.mountainLight}
                    />
                    {/* Shaded leeward eastern face */}
                    <path
                      d={`M ${xMid} ${yPeak} L ${xPeak2} ${yPeak2} L ${x1} ${yBase} L ${
                        xMid + 3
                      } ${yBase} Z`}
                      fill={palette.mountainShade}
                    />
                    {/* Copperplate ridge outline & eastern pen-hachures */}
                    <path
                      d={`M ${x0} ${yBase} Q ${(x0 + xMid) / 2} ${ridge.cy - 2} ${xMid} ${yPeak} L ${
                        xMid + 5
                      } ${ridge.cy - 3} L ${xPeak2} ${yPeak2} L ${x1} ${yBase}`}
                      fill="none"
                      stroke={palette.mountainStroke}
                      strokeWidth="1.15"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d={`M ${xMid + 2} ${yPeak + 4} L ${xMid + 8} ${yBase - 2} M ${xPeak2} ${
                        yPeak2 + 3
                      } L ${xPeak2 + 6} ${yBase - 2}`}
                      stroke={palette.mountainStroke}
                      strokeWidth="0.7"
                      opacity="0.65"
                    />
                  </g>
                );
              })}
            </g>

            {/* 6. Calligraphic Historical Territory & Maritime Watermarks (quiet antique ink) */}
            <g className="pointer-events-none">
              <text
                fill={palette.waterLabel}
                fontSize="11.5"
                letterSpacing="6"
                fontFamily="var(--font-editorial)"
                fontStyle="italic"
                opacity="0.36"
              >
                <textPath href="#redSeaLabelArc" startOffset="14%">
                  BAḤR AL-QULZUM · بَحْرُ الْقُلْزُم · THE RED SEA
                </textPath>
              </text>

              <text
                x="648"
                y="318"
                fontSize="13"
                letterSpacing="5"
                fontFamily="var(--font-editorial)"
                fontStyle="italic"
                fill={palette.waterLabel}
                opacity="0.35"
              >
                AL-ḤIJĀZ · الْحِجَاز
              </text>

              <text
                x="858"
                y="265"
                textAnchor="middle"
                fontSize="11.5"
                letterSpacing="4.5"
                fontFamily="var(--font-editorial)"
                fontStyle="italic"
                fill={palette.waterLabel}
                opacity="0.33"
              >
                NAJD PLATEAU · نَجْد
              </text>

              <text
                x="915"
                y="725"
                textAnchor="middle"
                fontSize="10.5"
                letterSpacing="4"
                fontFamily="var(--font-editorial)"
                fontStyle="italic"
                fill={palette.waterLabel}
                opacity="0.31"
              >
                AL-RUBʿ AL-KHĀLĪ
              </text>

              <text
                x="150"
                y="770"
                textAnchor="middle"
                fontSize="10.5"
                letterSpacing="3.5"
                fontFamily="var(--font-editorial)"
                fontStyle="italic"
                fill={palette.waterLabel}
                opacity="0.34"
              >
                BILĀD AL-ḤABASHAH
              </text>
            </g>

            {/* 7. Historic Portolan Compass Rose with Classical Wind Markers */}
            <g transform="translate(132, 466)" opacity="0.88" className="pointer-events-none">
              <circle
                cx="0"
                cy="0"
                r="48"
                fill="none"
                stroke={palette.frameStroke}
                strokeWidth="0.9"
                strokeDasharray="2 3"
              />
              <circle cx="0" cy="0" r="35" fill="none" stroke={palette.frameStroke} strokeWidth="0.85" />
              {/* Minor diagonal wind needles (NE, SE, SW, NW) */}
              <path
                d="M 0 -24 L 4 -4 L 24 0 L 4 4 L 0 24 L -4 4 L -24 0 L -4 -4 Z"
                transform="rotate(45)"
                fill={palette.landInner}
                stroke={palette.mountainStroke}
                strokeWidth="0.85"
              />
              {/* Major cardinal points */}
              <path
                d="M 0 -41 L 6 -6 L 41 0 L 6 6 L 0 41 L -6 6 L -41 0 L -6 -6 Z"
                fill={palette.land}
                stroke={palette.mountainStroke}
                strokeWidth="1.15"
              />
              {/* Shaded needle halves for copperplate realism */}
              <path d="M 0 -41 L 0 0 L 6 -6 Z" fill={palette.pathGoldEnd} opacity="0.9" />
              <path d="M 41 0 L 0 0 L 6 6 Z" fill={palette.mountainStroke} opacity="0.55" />
              <path d="M 0 41 L 0 0 L -6 6 Z" fill={palette.mountainStroke} opacity="0.55" />
              <path d="M -41 0 L 0 0 L -6 -6 Z" fill={palette.mountainStroke} opacity="0.55" />
              <circle cx="0" cy="0" r="3.2" fill={palette.pathGoldMid} stroke={palette.mountainStroke} strokeWidth="0.9" />

              <text
                x="0"
                y="-52"
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fontFamily="var(--font-editorial)"
                fill={palette.labelText}
              >
                N · الشَّمَال
              </text>
              <text
                x="0"
                y="60"
                textAnchor="middle"
                fontSize="9"
                fontFamily="var(--font-editorial)"
                fill={palette.labelMuted}
              >
                S · الْجَنُوب
              </text>
              <text
                x="56"
                y="3"
                textAnchor="start"
                fontSize="9"
                fontFamily="var(--font-editorial)"
                fill={palette.labelMuted}
              >
                E
              </text>
              <text
                x="-56"
                y="3"
                textAnchor="end"
                fontSize="9"
                fontFamily="var(--font-editorial)"
                fill={palette.labelMuted}
              >
                W
              </text>
            </g>

            {/* 8. Ambient Tsushima-Inspired Drift Wisps & Gold Dust Motes */}
            <g className="pointer-events-none">
              <path
                d="M 415 516 Q 468 494 525 508"
                fill="none"
                stroke={palette.emberColor}
                strokeWidth="1"
                strokeLinecap="round"
                opacity="0.34"
                className="seerah-wind-particle"
              />
              <path
                d="M 650 368 Q 710 348 772 362"
                fill="none"
                stroke={palette.emberColor}
                strokeWidth="0.9"
                strokeLinecap="round"
                opacity="0.28"
                className="seerah-wind-particle"
                style={{ animationDelay: '2.6s' }}
              />
              <path
                d="M 248 612 Q 302 590 356 602"
                fill="none"
                stroke={palette.emberColor}
                strokeWidth="0.9"
                strokeLinecap="round"
                opacity="0.26"
                className="seerah-wind-particle"
                style={{ animationDelay: '5.1s' }}
              />
              {[
                { x: 564, y: 542, d: '0.8s' },
                { x: 486, y: 422, d: '2.9s' },
                { x: 642, y: 618, d: '4.7s' },
                { x: 428, y: 276, d: '6.3s' },
              ].map((mote, i) => (
                <circle
                  key={`mote-${i}`}
                  cx={mote.x}
                  cy={mote.y}
                  r="1.7"
                  fill={palette.emberColor}
                  className="seerah-ember-mote"
                  style={{ animationDelay: mote.d }}
                />
              ))}
            </g>

            {/* 9. ONE Organic Historical Route ("Darb al-Hijaz / Incense Highway") + Single Illuminated Gold-Leaf Trail */}
            <g className="pointer-events-none">
              {/* Uncompleted Iron-Gall Ink Base Routes */}
              <path
                d={DARB_AL_HIJAZ_PATH}
                fill="none"
                stroke={palette.pathUnread}
                strokeWidth="1.9"
                strokeDasharray="6 6"
                strokeLinecap="round"
                opacity={revelationsOnly ? 0.28 : 0.56}
              />
              <path
                d={ABYSSINIA_PASSAGE_PATH}
                fill="none"
                stroke={palette.pathUnread}
                strokeWidth="1.45"
                strokeDasharray="3 6"
                strokeLinecap="round"
                opacity={revelationsOnly ? 0.24 : 0.48}
              />
              <path
                d={TAIF_PASS_PATH}
                fill="none"
                stroke={palette.pathUnread}
                strokeWidth="1.5"
                strokeDasharray="5 5"
                strokeLinecap="round"
                opacity={revelationsOnly ? 0.24 : 0.5}
              />
              <path
                d={NAJD_CARAVAN_PATH}
                fill="none"
                stroke={palette.pathUnread}
                strokeWidth="1.35"
                strokeDasharray="4 6"
                strokeLinecap="round"
                opacity={revelationsOnly ? 0.22 : 0.42}
              />

              {/* Illuminated Gold-Leaf Brush Trail along Darb al-Hijaz up to current episode */}
              <path
                d={DARB_AL_HIJAZ_PATH}
                pathLength={1000}
                fill="none"
                stroke={palette.pathLitGlow}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={`${Math.max(16, geoGraph.trailState.darbProgress * 1000).toFixed(
                  1
                )} 1000`}
                opacity={revelationsOnly ? 0.4 : 0.85}
                filter="url(#goldBrushGlow)"
              />
              <path
                d={DARB_AL_HIJAZ_PATH}
                pathLength={1000}
                fill="none"
                stroke="url(#goldLeafFoil)"
                strokeWidth="3.1"
                strokeLinecap="round"
                strokeDasharray={`${Math.max(16, geoGraph.trailState.darbProgress * 1000).toFixed(
                  1
                )} 1000`}
                opacity={revelationsOnly ? 0.5 : 0.96}
              />

              {/* Illuminated Sea Passage to Axum when reached */}
              {geoGraph.trailState.abyssiniaLit && (
                <>
                  <path
                    d={ABYSSINIA_PASSAGE_PATH}
                    fill="none"
                    stroke={palette.pathLitGlow}
                    strokeWidth="5"
                    strokeLinecap="round"
                    opacity={revelationsOnly ? 0.35 : 0.72}
                    filter="url(#goldBrushGlow)"
                  />
                  <path
                    d={ABYSSINIA_PASSAGE_PATH}
                    fill="none"
                    stroke="url(#goldLeafFoil)"
                    strokeWidth="2.2"
                    strokeDasharray="10 4"
                    strokeLinecap="round"
                    opacity={revelationsOnly ? 0.45 : 0.9}
                  />
                </>
              )}

              {/* Illuminated Ta'if Mountain Ascent when reached */}
              {geoGraph.trailState.taifLit && (
                <>
                  <path
                    d={TAIF_PASS_PATH}
                    fill="none"
                    stroke={palette.pathLitGlow}
                    strokeWidth="5"
                    strokeLinecap="round"
                    opacity={revelationsOnly ? 0.35 : 0.72}
                    filter="url(#goldBrushGlow)"
                  />
                  <path
                    d={TAIF_PASS_PATH}
                    fill="none"
                    stroke="url(#goldLeafFoil)"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    opacity={revelationsOnly ? 0.45 : 0.92}
                  />
                </>
              )}

              {/* Illuminated Najd / Arabia spur when reached */}
              {geoGraph.trailState.arabiaLit && (
                <path
                  d={NAJD_CARAVAN_PATH}
                  fill="none"
                  stroke="url(#goldLeafFoil)"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  opacity={revelationsOnly ? 0.4 : 0.85}
                />
              )}

              {/* Subtle Local Topographic Spurs when zoomed into Makkah Sanctuary */}
              {effectiveRegion === 'makkah' &&
                (['hira', 'thawr', 'arafat', 'hudaybiyyah', 'hunayn'] as SeerahLocationId[]).map(
                  (id) => {
                    const sub = LOCATION_BY_ID[id];
                    const mak = LOCATION_BY_ID.makkah;
                    const subNode = geoGraph.nodeById[id];
                    const lit = (subNode?.completedEventsCount || 0) > 0 || subNode?.isCurrentActive;
                    const mx = (mak.x + sub.x) / 2 + (sub.y - mak.y) * 0.12;
                    const my = (mak.y + sub.y) / 2 - (sub.x - mak.x) * 0.12;
                    return (
                      <path
                        key={`local-makkah-${id}`}
                        d={`M ${mak.x} ${mak.y} Q ${mx} ${my} ${sub.x} ${sub.y}`}
                        fill="none"
                        stroke={lit ? 'url(#goldLeafFoil)' : palette.pathUnread}
                        strokeWidth={lit ? 1.8 : 1.15}
                        strokeDasharray={lit ? undefined : '3 4'}
                        opacity={lit ? 0.88 : 0.52}
                      />
                    );
                  }
                )}

              {/* Subtle Local Topographic Spurs when zoomed into Yathrib / Madinah */}
              {effectiveRegion === 'madinah' &&
                (['quba', 'uhud', 'khandaq', 'qurayzah'] as SeerahLocationId[]).map((id) => {
                  const sub = LOCATION_BY_ID[id];
                  const mad = LOCATION_BY_ID.madinah;
                  const subNode = geoGraph.nodeById[id];
                  const lit = (subNode?.completedEventsCount || 0) > 0 || subNode?.isCurrentActive;
                  const mx = (mad.x + sub.x) / 2 + (sub.y - mad.y) * 0.12;
                  const my = (mad.y + sub.y) / 2 - (sub.x - mad.x) * 0.12;
                  return (
                    <path
                      key={`local-madinah-${id}`}
                      d={`M ${mad.x} ${mad.y} Q ${mx} ${my} ${sub.x} ${sub.y}`}
                      fill="none"
                      stroke={lit ? 'url(#goldLeafFoil)' : palette.pathUnread}
                      strokeWidth={lit ? 1.8 : 1.15}
                      strokeDasharray={lit ? undefined : '3 4'}
                      opacity={lit ? 0.88 : 0.52}
                    />
                  );
                })}
            </g>

            {/* 10. Subtle Sanctuary Boundary Halo when in Focused Region Mode */}
            {effectiveRegion === 'makkah' && (
              <circle
                cx={LOCATION_BY_ID.makkah.x}
                cy={LOCATION_BY_ID.makkah.y}
                r="138"
                fill="none"
                stroke={palette.pathGoldEnd}
                strokeWidth="1"
                strokeDasharray="4 6"
                opacity="0.38"
                className="pointer-events-none"
              />
            )}
            {effectiveRegion === 'madinah' && (
              <circle
                cx={LOCATION_BY_ID.madinah.x}
                cy={LOCATION_BY_ID.madinah.y}
                r="116"
                fill="none"
                stroke={palette.pathGoldEnd}
                strokeWidth="1"
                strokeDasharray="4 6"
                opacity="0.38"
                className="pointer-events-none"
              />
            )}

            {/* 11. Interactive Tsushima-Style Waypoints */}
            <g>
              {visibleNodes.map((node) => {
                const { location } = node;
                const isSelected = selectedLocId === location.id;
                const isHovered = hoveredLocId === location.id;
                const isMakOrMadMacro = location.id === 'makkah' || location.id === 'madinah';

                // In Overview, aggregate active & completed state across Makkah / Madinah cluster
                const cluster =
                  location.id === 'makkah'
                    ? geoGraph.regionClusters.makkah
                    : location.id === 'madinah'
                    ? geoGraph.regionClusters.madinah
                    : null;

                const isActiveNode =
                  effectiveRegion === 'overview' && isMakOrMadMacro
                    ? Boolean(cluster?.hasActiveChild) || node.isCurrentActive
                    : node.isCurrentActive;

                const isDoneNode =
                  effectiveRegion === 'overview' && cluster
                    ? cluster.totalEvents > 0 && cluster.completedEvents === cluster.totalEvents
                    : node.isFullyCompleted;

                const hasPartialNode =
                  effectiveRegion === 'overview' && cluster
                    ? cluster.completedEvents > 0 && cluster.completedEvents < cluster.totalEvents
                    : node.hasPartialProgress;

                const revealedCount =
                  effectiveRegion === 'overview' && cluster
                    ? cluster.revealedHereCount
                    : node.revealedHereCount;

                const hasRevealed = revealedCount > 0;
                const dimmedByFilter = revelationsOnly && !hasRevealed;

                // Keep icons comfortably readable at zoomed scales without bloating
                const zoomComp = Math.min(1, 1.35 / Math.max(1, camera.zoom));
                const baseRadius =
                  (isMakOrMadMacro ? 14 : location.regionScope === 'overview' ? 10.5 : 8.5) *
                  (effectiveRegion === 'overview' ? 1 : Math.max(0.74, zoomComp));

                const fill = isDoneNode
                  ? palette.nodeDoneFill
                  : hasPartialNode
                  ? palette.pathGoldEnd
                  : isActiveNode
                  ? palette.nodeActiveStroke
                  : palette.nodeMistFill;

                const stroke =
                  isSelected || isActiveNode || isHovered
                    ? palette.nodeActiveStroke
                    : isDoneNode || hasPartialNode
                    ? palette.nodeDoneStroke
                    : palette.nodeMistStroke;

                // Label placement — reserve vertical space above pin when active banner renders
                const fontScale = effectiveRegion === 'overview' ? 1 : Math.max(0.68, zoomComp);
                const resolvedPlacement =
                  isActiveNode && location.labelPlacement === 'top'
                    ? 'right'
                    : location.labelPlacement;

                let labelX = location.x;
                let labelY = location.y + baseRadius + 16 * fontScale;
                let textAnchor: 'start' | 'middle' | 'end' = 'middle';

                if (resolvedPlacement === 'right') {
                  labelX = location.x + baseRadius + 11 * fontScale;
                  labelY = location.y + 1 * fontScale;
                  textAnchor = 'start';
                } else if (resolvedPlacement === 'left') {
                  labelX = location.x - baseRadius - 11 * fontScale;
                  labelY = location.y + 1 * fontScale;
                  textAnchor = 'end';
                } else if (resolvedPlacement === 'top') {
                  labelX = location.x;
                  labelY = location.y - baseRadius - 22 * fontScale;
                  textAnchor = 'middle';
                }

                const titleFontSize = (isMakOrMadMacro ? 13.5 : 11.2) * fontScale;
                const subFontSize = 8.4 * fontScale;

                const subLabel =
                  revelationsOnly && hasRevealed
                    ? `${revealedCount} Ayah${revealedCount === 1 ? '' : 's'}`
                    : effectiveRegion === 'overview' && cluster
                    ? `${cluster.totalEvents} Events`
                    : location.id === 'abyssinia'
                    ? `Abyssinia · ${node.events.length} Events`
                    : `${node.events.length} Event${node.events.length === 1 ? '' : 's'}`;

                const pillW = Math.max(46, subLabel.length * 4.9 + 12) * fontScale;
                const pillH = 13.5 * fontScale;
                const pillX =
                  textAnchor === 'start'
                    ? labelX
                    : textAnchor === 'end'
                    ? labelX - pillW
                    : labelX - pillW / 2;
                const pillY = labelY + 5 * fontScale;

                const activeBannerText = geoGraph.nextUnreadEpisodeNum
                  ? `Current Journey · Ep ${geoGraph.nextUnreadEpisodeNum}`
                  : 'Current Journey';
                const bannerW = Math.max(120, activeBannerText.length * 5.2 + 24) * fontScale;

                return (
                  <g
                    key={location.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${location.nameEn} (${location.nameAr})${
                      isActiveNode ? ' — Current Journey' : ''
                    }`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleWaypointSelect(node);
                    }}
                    onMouseEnter={() => setHoveredLocId(location.id)}
                    onMouseLeave={() =>
                      setHoveredLocId((prev) => (prev === location.id ? null : prev))
                    }
                    onFocus={() => setHoveredLocId(location.id)}
                    onBlur={() =>
                      setHoveredLocId((prev) => (prev === location.id ? null : prev))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleWaypointSelect(node);
                      }
                    }}
                    style={{
                      opacity: dimmedByFilter ? 0.22 : 1,
                      transition: 'opacity 180ms ease',
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {/* Generous touch target */}
                    <circle cx={location.x} cy={location.y} r={Math.max(20, baseRadius + 12)} fill="transparent" />

                    {/* Direct Revelations Radiant Emerald-Gold Halo when toggled ON */}
                    {revelationsOnly && hasRevealed && (
                      <g>
                        <circle
                          cx={location.x}
                          cy={location.y}
                          r={baseRadius + 10 * fontScale}
                          fill="none"
                          stroke={palette.emeraldHalo}
                          strokeWidth={2 * fontScale}
                          className="seerah-revelation-halo"
                        />
                        <circle
                          cx={location.x}
                          cy={location.y}
                          r={baseRadius + 5.5 * fontScale}
                          fill="none"
                          stroke={palette.pathGoldMid}
                          strokeWidth={1.5 * fontScale}
                          opacity="0.9"
                        />
                      </g>
                    )}

                    {/* Pulsing Golden Beacon on Current Active Waypoint */}
                    {isActiveNode && (
                      <circle
                        cx={location.x}
                        cy={location.y}
                        r={baseRadius + 9 * fontScale}
                        fill="none"
                        stroke={palette.nodeActiveStroke}
                        strokeWidth={2 * fontScale}
                        className="seerah-pulse-ring"
                      />
                    )}

                    {/* Selected / Hovered Outer Wax-Seal Ring */}
                    {(isSelected || isHovered || isDoneNode) && (
                      <circle
                        cx={location.x}
                        cy={location.y}
                        r={baseRadius + 4.5 * fontScale}
                        fill="none"
                        stroke={isSelected ? palette.nodeActiveStroke : stroke}
                        strokeWidth={(isSelected ? 2 : 1.1) * fontScale}
                        strokeDasharray={isDoneNode && !isSelected ? '2 2' : undefined}
                        opacity={isSelected ? 0.95 : 0.72}
                      />
                    )}

                    {/* Main Waypoint Wax Seal / Medallion */}
                    <circle
                      cx={location.x}
                      cy={location.y}
                      r={baseRadius}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={(isActiveNode || isSelected ? 2.4 : 1.7) * fontScale}
                      filter={isDoneNode || isActiveNode ? 'url(#goldBrushGlow)' : undefined}
                    />

                    {/* Inner Medallion Emblem */}
                    {isDoneNode ? (
                      <path
                        d={`M ${location.x - 4 * fontScale} ${location.y} L ${
                          location.x - 1 * fontScale
                        } ${location.y + 3 * fontScale} L ${location.x + 4.5 * fontScale} ${
                          location.y - 3.5 * fontScale
                        }`}
                        fill="none"
                        stroke={theme === 'night' ? '#111315' : '#FFFDF8'}
                        strokeWidth={2 * fontScale}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ) : isActiveNode ? (
                      <circle
                        cx={location.x}
                        cy={location.y}
                        r={3.8 * fontScale}
                        fill={theme === 'night' ? '#111315' : '#FFFDF8'}
                      />
                    ) : (
                      <circle
                        cx={location.x}
                        cy={location.y}
                        r={2.5 * fontScale}
                        fill={
                          hasPartialNode
                            ? theme === 'night'
                              ? '#111315'
                              : '#FFFDF8'
                            : palette.nodeMistStroke
                        }
                      />
                    )}

                    {/* Floating "Current Journey · Ep X" Banner positioned cleanly above waypoint with zero label collision */}
                    {isActiveNode && (
                      <g
                        transform={`translate(${location.x}, ${
                          location.y - baseRadius - 26 * fontScale
                        })`}
                      >
                        <rect
                          x={-bannerW / 2}
                          y={-12 * fontScale}
                          width={bannerW}
                          height={21 * fontScale}
                          rx={5 * fontScale}
                          fill={theme === 'night' ? '#1C2128' : '#FFFDF8'}
                          stroke={palette.nodeActiveStroke}
                          strokeWidth={1.3 * fontScale}
                        />
                        <path
                          d={`M ${-5 * fontScale} ${9 * fontScale} L 0 ${
                            14 * fontScale
                          } L ${5 * fontScale} ${9 * fontScale} Z`}
                          fill={theme === 'night' ? '#1C2128' : '#FFFDF8'}
                          stroke={palette.nodeActiveStroke}
                          strokeWidth={1 * fontScale}
                        />
                        <text
                          x="0"
                          y={2.2 * fontScale}
                          textAnchor="middle"
                          fontSize={8.6 * fontScale}
                          fontWeight="700"
                          fontFamily="var(--font-ui)"
                          fill={palette.pathGoldEnd}
                        >
                          {activeBannerText}
                        </text>
                      </g>
                    )}

                    {/* Clean Historical Serif Title */}
                    <text
                      x={labelX}
                      y={labelY}
                      textAnchor={textAnchor}
                      fontSize={titleFontSize}
                      fontWeight={isMakOrMadMacro || isActiveNode || isSelected ? '700' : '600'}
                      fontFamily="var(--font-editorial)"
                      fill={palette.labelText}
                      stroke={palette.labelHalo}
                      strokeWidth={4.2 * fontScale}
                      paintOrder="stroke"
                    >
                      {location.shortNameEn}
                    </text>

                    {/* Tiny Subtle Muted Pill Below Title */}
                    <g opacity={revelationsOnly && hasRevealed ? 0.96 : 0.88}>
                      <rect
                        x={pillX}
                        y={pillY}
                        width={pillW}
                        height={pillH}
                        rx={pillH / 2}
                        fill={theme === 'night' ? 'rgba(26, 31, 38, 0.86)' : 'rgba(247, 241, 228, 0.88)'}
                        stroke={
                          revelationsOnly && hasRevealed
                            ? palette.emeraldHalo
                            : palette.frameStroke
                        }
                        strokeWidth={0.65 * fontScale}
                        strokeOpacity={0.55}
                      />
                      <text
                        x={pillX + pillW / 2}
                        y={pillY + pillH * 0.7}
                        textAnchor="middle"
                        fontSize={subFontSize}
                        fontWeight="500"
                        fontFamily="var(--font-ui)"
                        fill={
                          revelationsOnly && hasRevealed
                            ? palette.emeraldHalo
                            : palette.labelMuted
                        }
                      >
                        {subLabel}
                      </text>
                    </g>
                  </g>
                );
              })}
            </g>

            {/* 12. Museum Cartographic Double-Hairline Frame & Lat/Long Scales */}
            <g className="pointer-events-none">
              <rect
                x="18"
                y="18"
                width="1164"
                height="824"
                fill="none"
                stroke={palette.frameStroke}
                strokeWidth="1.6"
                opacity="0.72"
              />
              <rect
                x="24"
                y="24"
                width="1152"
                height="812"
                fill="none"
                stroke={palette.frameStroke}
                strokeWidth="0.75"
                opacity="0.52"
              />
              {[
                { x: 220, label: '36°E' },
                { x: 460, label: '40°E' },
                { x: 700, label: '44°E' },
                { x: 940, label: '48°E' },
              ].map((lon) => (
                <text
                  key={lon.label}
                  x={lon.x}
                  y="14"
                  textAnchor="middle"
                  fontSize="8.5"
                  fontFamily="var(--font-ui)"
                  fill={palette.labelMuted}
                  opacity="0.78"
                >
                  {lon.label}
                </text>
              ))}
              {[
                { y: 180, label: '28°N' },
                { y: 360, label: '24°N' },
                { y: 540, label: '21°N' },
                { y: 720, label: '18°N' },
              ].map((lat) => (
                <text
                  key={lat.label}
                  x="12"
                  y={lat.y + 3}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontFamily="var(--font-ui)"
                  fill={palette.labelMuted}
                  transform={`rotate(-90 12 ${lat.y})`}
                  opacity="0.78"
                >
                  {lat.label}
                </text>
              ))}
            </g>
          </svg>

          {/* Desktop Hover-Only Parchment Tooltip */}
          {hoveredNode && tooltipScreenPos && (
            <div
              className="hidden sm:block pointer-events-none absolute z-[15] w-56 rounded-xl border px-3 py-2 shadow-lg backdrop-blur-md transition-opacity duration-150"
              style={{
                left: `${tooltipScreenPos.left}px`,
                top: `${tooltipScreenPos.top}px`,
                transform: tooltipScreenPos.flipBelow
                  ? 'translate(-50%, 0)'
                  : 'translate(-50%, -100%)',
                backgroundColor: palette.glassBg,
                borderColor: palette.nodeActiveStroke,
              }}
            >
              <p
                dir="rtl"
                lang="ar"
                className="font-arabic-amiri text-base leading-snug"
                style={{ color: 'var(--accent)' }}
              >
                {hoveredNode.location.nameAr}
              </p>
              <p
                className="font-editorial text-sm font-semibold leading-tight mt-0.5"
                style={{ color: 'var(--text-primary)' }}
              >
                {hoveredNode.location.nameEn}
              </p>
              <p
                className="text-[11px] tabular-nums mt-1"
                style={{ color: 'var(--text-secondary)' }}
              >
                {effectiveRegion === 'overview' &&
                (hoveredNode.location.id === 'makkah' || hoveredNode.location.id === 'madinah')
                  ? `${
                      geoGraph.regionClusters[hoveredNode.location.id].totalEvents
                    } events across ${
                      geoGraph.regionClusters[hoveredNode.location.id].localSitesCount + 1
                    } sanctuary sites`
                  : `${hoveredNode.events.length} event${
                      hoveredNode.events.length === 1 ? '' : 's'
                    } · ${hoveredNode.episodeNumbers.length} episode${
                      hoveredNode.episodeNumbers.length === 1 ? '' : 's'
                    }`}
              </p>
              {hoveredNode.firstLinkedVerseKey && (
                <p
                  className="text-[10.5px] font-medium mt-1 flex items-center gap-1"
                  style={{ color: 'var(--link-revealed)' }}
                >
                  <BookOpen className="w-3 h-3 shrink-0" />
                  <span>
                    {hoveredNode.firstLinkedVerseIsDirect ? 'First revelation' : 'Linked Ayah'}:{' '}
                    {hoveredNode.firstLinkedVerseKey}
                  </span>
                </p>
              )}
            </div>
          )}

            {/* ONLY Edge Controls Inside Map Viewport: Ultra-compact + / - / Reset at bottom-right */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute bottom-2.5 right-2.5 z-20 flex flex-col rounded-lg border overflow-hidden shadow-md backdrop-blur-md"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--bg-elevated) 92%, transparent)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <button
                type="button"
                onClick={() => handleZoomBy(1.28)}
                className="w-8 h-8 lg:w-9 lg:h-9 flex items-center justify-center border-b cursor-pointer hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                aria-label="Zoom in map"
                title="Zoom in"
              >
                <Plus className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleZoomBy(0.78)}
                className="w-8 h-8 lg:w-9 lg:h-9 flex items-center justify-center border-b cursor-pointer hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                style={{ borderColor: 'var(--border-hairline)', color: 'var(--text-primary)' }}
                aria-label="Zoom out map"
                title="Zoom out"
              >
                <Minus className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetToCurrentStep}
                className="w-8 h-8 lg:w-9 lg:h-9 flex items-center justify-center cursor-pointer hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
                style={{ color: 'var(--accent)' }}
                aria-label="Center on current journey step"
                title="Center on Current Step"
              >
                <Navigation className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Muted Single-Line Legend Footer strictly OUTSIDE & BELOW the map border */}
          <footer
            className="px-3 sm:px-4 py-1.5 border-t border-b md:border-b-0 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-muted)',
            }}
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: palette.nodeDoneFill }}
                />
                Completed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full border-2 shrink-0"
                  style={{ borderColor: palette.nodeActiveStroke }}
                />
                Active
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full border shrink-0"
                  style={{
                    backgroundColor: palette.nodeMistFill,
                    borderColor: palette.nodeMistStroke,
                  }}
                />
                Unread
              </span>
            </div>

            <div className="hidden sm:flex items-center gap-1">
              {(
                [
                  { id: 'overview', label: 'Arabia' },
                  { id: 'makkah', label: 'Makkah' },
                  { id: 'madinah', label: 'Madinah' },
                ] as const
              ).map((r) => {
                const active = effectiveRegion === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() =>
                      r.id === 'overview' ? handleReturnOverview() : enterRegionFocus(r.id)
                    }
                    className="px-2 py-0.5 rounded font-medium cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      color: active ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    {r.label}
                  </button>
                );
              })}
            </div>
          </footer>
        </div>

        {/* DOCKED LOCATION DOSSIER (Natural flow below map on portrait; right split on landscape & desktop) */}
        {dockedNode && (
          <aside
            className="seerah-dossier-panel relative z-10 shrink-0 flex flex-col border-t md:border-t-0"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
            aria-label={`${dockedNode.location.nameEn} dossier`}
          >
            {/* Dossier Header */}
            <div
              className="px-4 py-2.5 sm:py-3 border-b flex items-start justify-between gap-2.5 shrink-0"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="min-w-0">
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-arabic-amiri text-base sm:text-lg leading-snug"
                  style={{ color: 'var(--accent)' }}
                >
                  {dockedNode.location.nameAr}
                </p>
                <h2
                  className="font-editorial text-sm sm:text-base font-medium leading-snug"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {dockedNode.location.nameEn}
                </h2>
                <p className="text-[10.5px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {dockedNode.location.regionLabel}
                </p>
              </div>

              {/* Portrait-only Expand Full List / Show Map toggle */}
              <button
                type="button"
                onClick={() => setMobileListExpanded((v) => !v)}
                className="seerah-portrait-only md:hidden shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--accent)',
                }}
              >
                {mobileListExpanded ? (
                  <>
                    <MapIcon className="w-3.5 h-3.5" />
                    <span>Show Map</span>
                  </>
                ) : (
                  <>
                    <List className="w-3.5 h-3.5" />
                    <span>Expand List</span>
                  </>
                )}
              </button>
            </div>

            {/* Horizontal Scrollable Sub-Site / Territory Pills (Always accessible without obscuring map) */}
            <div
              className="px-3 sm:px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {dossierPillNodes.map((pillNode) => {
                const active = pillNode.location.id === dockedNode.location.id;
                return (
                  <button
                    key={pillNode.location.id}
                    type="button"
                    onClick={() => selectLocation(pillNode)}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border cursor-pointer transition-colors whitespace-nowrap"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                      color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                    }}
                  >
                    {pillNode.isFullyCompleted && (
                      <Check className="w-2.5 h-2.5 shrink-0 opacity-90" />
                    )}
                    <span>{pillNode.location.shortNameEn}</span>
                  </button>
                );
              })}
            </div>

            {/* Independently Scrollable Body (pb-24 on portrait mobile so bottom nav never clips cards) */}
            <div
              ref={dossierScrollRef}
              className="flex-1 min-h-0 overflow-y-auto px-4 py-3 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-5 space-y-3"
            >
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {dockedNode.location.significance}
              </p>

              {/* Typographic Stats Line */}
              <div
                className="py-2 px-3 rounded-xl border text-[11px] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                <span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {dockedNode.events.length}
                  </strong>{' '}
                  Events
                </span>
                <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                  ·
                </span>
                <span>
                  <strong style={{ color: 'var(--text-primary)' }}>
                    {dockedNode.episodeNumbers.length}
                  </strong>{' '}
                  Episodes
                </span>
                <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                  ·
                </span>
                <span>
                  <strong style={{ color: 'var(--accent)' }}>
                    {dockedNode.revealedHereCount}
                  </strong>{' '}
                  Direct Revelations
                </span>
              </div>

              {displayedEvents.length === 0 ? (
                <div
                  className="py-8 px-4 rounded-xl border text-center space-y-2"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <MapPin
                    className="w-5 h-5 mx-auto opacity-60"
                    style={{ color: 'var(--text-muted)' }}
                  />
                  <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    {revelationsOnly && dockedNode.events.length > 0
                      ? 'No direct Quranic revelation markers are tagged at this exact waypoint.'
                      : 'No Seerah events mapped to this landmark yet in the loaded dataset.'}
                  </p>
                  {revelationsOnly && dockedNode.events.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setRevelationsOnly(false)}
                      className="text-xs font-medium underline cursor-pointer"
                      style={{ color: 'var(--accent)' }}
                    >
                      Show all {dockedNode.events.length} events here
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {displayedEvents.map((ev) => {
                    const epNums = getEpisodeNumbersForEvent(ev);
                    const primaryEp = epNums[0] ?? null;
                    const isDone = isEventConsideredCompleted(ev, completedEpSet, completedEvSet);
                    const revealedVerses = (ev.linked_verses || []).filter(
                      (lv) => lv.relation_type === 'revealed_here'
                    );

                    return (
                      <article
                        key={ev.event_id}
                        className="rounded-xl border p-3 space-y-2 transition-colors"
                        style={{
                          backgroundColor: isDone ? 'var(--bg-surface)' : 'var(--bg-canvas)',
                          borderColor: isDone ? 'var(--accent)' : 'var(--border-hairline)',
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p
                              className="text-[11px] font-semibold tabular-nums"
                              style={{ color: 'var(--accent)' }}
                            >
                              {primaryEp !== null ? `Ep ${primaryEp}` : ev.era_label}
                              {ev.date_hijri_approx ? ` · ${ev.date_hijri_approx}` : ''}
                            </p>
                            <h3
                              className="font-editorial text-sm font-medium leading-snug mt-0.5"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {ev.title}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (primaryEp !== null) {
                                onToggleEpisodeComplete(primaryEp);
                              } else {
                                onToggleEventComplete(ev.event_id);
                              }
                            }}
                            className="shrink-0 min-h-[28px] px-2.5 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                            style={{
                              backgroundColor: isDone
                                ? 'var(--accent-soft)'
                                : 'var(--bg-elevated)',
                              borderColor: isDone ? 'var(--accent)' : 'var(--border-hairline)',
                              color: isDone ? 'var(--accent)' : 'var(--text-muted)',
                            }}
                            title={
                              isDone
                                ? 'Marked completed — tap to undo'
                                : 'Mark episode completed'
                            }
                          >
                            <Check className="w-3 h-3" />
                            <span>{isDone ? 'Done' : 'Mark Done'}</span>
                          </button>
                        </div>

                        {ev.summary_en && (
                          <p
                            className="text-xs leading-relaxed line-clamp-3"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {ev.summary_en}
                          </p>
                        )}

                        {revealedVerses.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {revealedVerses.slice(0, 3).map((lv, idx) => (
                              <button
                                key={`${lv.verse_key}-${idx}`}
                                type="button"
                                onClick={() => onJumpToVerse(lv.surah_number, lv.ayah_number)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-medium cursor-pointer hover:opacity-85"
                                style={{
                                  backgroundColor: 'var(--link-revealed-bg)',
                                  color: 'var(--link-revealed)',
                                }}
                              >
                                <BookOpen className="w-3 h-3" />
                                <span>Revealed {lv.verse_key}</span>
                              </button>
                            ))}
                          </div>
                        )}

                        <div className="pt-0.5 flex items-center justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenEpisodeReader(ev.event_id, buildSnapshot(dockedNode.location.id))
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer hover:underline"
                            style={{ color: 'var(--accent)' }}
                          >
                            <span>Open Episode</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
