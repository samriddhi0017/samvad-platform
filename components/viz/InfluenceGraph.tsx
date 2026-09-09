"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from "d3-force";
import { Maximize2, MousePointer2 } from "lucide-react";
import type { GraphEdge, GraphNode } from "@/lib/api";
import { communityColor, short } from "@/lib/utils";

interface SimNode extends SimulationNodeDatum {
  id: string;
  pagerank: number;
  community: number;
  post_count: number;
  r: number;
}
type SimLink = SimulationLinkDatum<SimNode> & { value: number };

interface Transform {
  k: number;
  x: number;
  y: number;
}

const WIDTH = 900;
const HEIGHT = 560;
const MIN_K = 0.3;
const MAX_K = 6;

function buildSim(nodes: GraphNode[], edges: GraphEdge[]) {
  const prs = nodes.map((n) => n.pagerank);
  const minPr = Math.min(...prs, 0);
  const maxPr = Math.max(...prs, 1e-9);
  const rOf = (pr: number) => {
    const t = maxPr > minPr ? (pr - minPr) / (maxPr - minPr) : 0.5;
    return 7 + Math.sqrt(t) * 15;
  };

  const simNodes: SimNode[] = nodes.map((n) => ({
    id: n.account_uid,
    pagerank: n.pagerank,
    community: n.community,
    post_count: n.post_count,
    r: rOf(n.pagerank),
    x: WIDTH / 2 + (Math.random() - 0.5) * 200,
    y: HEIGHT / 2 + (Math.random() - 0.5) * 200,
  }));
  const ids = new Set(simNodes.map((n) => n.id));

  const maxW = Math.max(1e-9, ...edges.map((e) => e.weight));
  const simLinks: SimLink[] = edges
    .filter((e) => ids.has(e.source) && ids.has(e.target) && e.source !== e.target)
    .map((e) => ({ source: e.source, target: e.target, value: e.weight / maxW }));

  const sim = forceSimulation<SimNode>(simNodes)
    .force("charge", forceManyBody<SimNode>().strength(-280).distanceMax(460))
    .force(
      "link",
      forceLink<SimNode, SimLink>(simLinks)
        .id((d) => d.id)
        .distance(82)
        .strength((l) => 0.06 + l.value * 0.14),
    )
    .force("center", forceCenter(WIDTH / 2, HEIGHT / 2))
    .force("collide", forceCollide<SimNode>().radius((d) => d.r + 4).strength(0.9))
    .force("x", forceX(WIDTH / 2).strength(0.04))
    .force("y", forceY(HEIGHT / 2).strength(0.06))
    .alpha(1)
    .alphaDecay(0.028);

  return { sim, simNodes, simLinks };
}

export function InfluenceGraph({
  nodes,
  edges,
  clusterUids,
  activeUids,
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusterUids?: Set<string>;
  activeUids?: Set<string> | null;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hover, setHover] = useState<SimNode | null>(null);
  const [pointer, setPointer] = useState<{ x: number; y: number }>({ x: 12, y: 12 });
  const [transform, setTransform] = useState<Transform>({ k: 1, x: 0, y: 0 });
  // A frame counter forces re-render each simulation tick without cloning arrays.
  const [, setFrame] = useState(0);

  const { sim, simNodes, simLinks } = useMemo(
    () => buildSim(nodes, edges),
    [nodes, edges],
  );

  // Drive the live simulation with an animation loop; reheat on data change.
  useEffect(() => {
    const s: Simulation<SimNode, SimLink> = sim;
    let raf = 0;
    const loop = () => {
      setFrame((f) => f + 1);
      if (s.alpha() > s.alphaMin()) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      s.stop();
    };
  }, [sim]);

  // ----- coordinate helpers (screen px -> world/sim coords) -----
  const toWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const px = ((clientX - rect.left) / rect.width) * WIDTH;
      const py = ((clientY - rect.top) / rect.height) * HEIGHT;
      return { x: (px - transform.x) / transform.k, y: (py - transform.y) / transform.k };
    },
    [transform],
  );

  // ----- zoom (wheel, anchored at cursor) -----
  const onWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return;
      const px = ((e.clientX - rect.left) / rect.width) * WIDTH;
      const py = ((e.clientY - rect.top) / rect.height) * HEIGHT;
      setTransform((t) => {
        const k = Math.min(MAX_K, Math.max(MIN_K, t.k * (e.deltaY < 0 ? 1.12 : 0.89)));
        // keep the point under the cursor fixed
        const x = px - ((px - t.x) / t.k) * k;
        const y = py - ((py - t.y) / t.k) * k;
        return { k, x, y };
      });
    },
    [],
  );

  // ----- drag: node (reheat + fix) or background (pan) -----
  const drag = useRef<
    | { mode: "node"; node: SimNode }
    | { mode: "pan"; startX: number; startY: number; ox: number; oy: number }
    | null
  >(null);

  const onPointerDownNode = (e: React.PointerEvent, node: SimNode) => {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { mode: "node", node };
    sim.alphaTarget(0.3).restart();
  };
  const onPointerDownBg = (e: React.PointerEvent) => {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    drag.current = {
      mode: "pan",
      startX: e.clientX,
      startY: e.clientY,
      ox: transform.x,
      oy: transform.y,
    };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (rect) setPointer({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    const d = drag.current;
    if (!d) return;
    if (d.mode === "node") {
      const w = toWorld(e.clientX, e.clientY);
      d.node.fx = w.x;
      d.node.fy = w.y;
    } else {
      const rct = svgRef.current?.getBoundingClientRect();
      const sx = rct ? WIDTH / rct.width : 1;
      const sy = rct ? HEIGHT / rct.height : 1;
      setTransform((t) => ({
        ...t,
        x: d.ox + (e.clientX - d.startX) * sx,
        y: d.oy + (e.clientY - d.startY) * sy,
      }));
    }
  };
  const endDrag = () => {
    const d = drag.current;
    if (d?.mode === "node") {
      d.node.fx = null;
      d.node.fy = null;
      sim.alphaTarget(0);
    }
    drag.current = null;
  };

  const resetView = () => setTransform({ k: 1, x: 0, y: 0 });

  const neighbors = useMemo(() => {
    if (!hover) return null;
    const set = new Set<string>([hover.id]);
    for (const e of edges) {
      if (e.source === hover.id) set.add(e.target);
      if (e.target === hover.id) set.add(e.source);
    }
    return set;
  }, [hover, edges]);

  if (nodes.length === 0) {
    return (
      <div className="flex h-[360px] items-center justify-center text-sm text-[color:var(--muted)]">
        No graph yet — run analysis.
      </div>
    );
  }

  const dimmed = (uid: string) => {
    if (neighbors) return !neighbors.has(uid);
    if (activeUids) return !activeUids.has(uid);
    return false;
  };
  const linkId = (n: SimNode | string) => (typeof n === "string" ? n : n.id);
  const tf = `translate(${transform.x},${transform.y}) scale(${transform.k})`;

  return (
    <div className="relative">
      {/* controls */}
      <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5">
        <span className="chip hidden items-center gap-1 rounded-full px-2.5 py-1 text-[10px] text-[color:var(--muted)] sm:flex">
          <MousePointer2 size={11} /> scroll = zoom · drag = move
        </span>
        <button
          onClick={resetView}
          className="chip flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] text-[color:var(--muted)] transition hover:text-[color:var(--fg)]"
          title="Reset view"
        >
          <Maximize2 size={11} /> Fit
        </button>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="xMidYMid meet"
        className="w-full touch-none select-none"
        style={{ height: "clamp(380px, 50vh, 600px)", cursor: drag.current?.mode === "pan" ? "grabbing" : "grab" }}
        onWheel={onWheel}
        onPointerDown={onPointerDownBg}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
      >
        <g transform={tf}>
          {/* edges */}
          <g>
            {simLinks.map((l, i) => {
              const s = l.source as SimNode;
              const t = l.target as SimNode;
              const su = linkId(s);
              const tu = linkId(t);
              const dim = dimmed(su) || dimmed(tu);
              const active = neighbors && neighbors.has(su) && neighbors.has(tu);
              return (
                <line
                  key={i}
                  x1={s.x}
                  y1={s.y}
                  x2={t.x}
                  y2={t.y}
                  stroke={active ? "var(--accent)" : "var(--muted)"}
                  strokeWidth={active ? 1.8 : 0.6 + l.value * 2.4}
                  strokeOpacity={dim ? 0.05 : active ? 0.85 : 0.2}
                />
              );
            })}
          </g>

          {/* nodes */}
          <g>
            {simNodes.map((p) => {
              const color = communityColor(p.community);
              const inCluster = clusterUids?.has(p.id);
              const dim = dimmed(p.id);
              const isHover = hover?.id === p.id;
              return (
                <g
                  key={p.id}
                  transform={`translate(${p.x},${p.y})`}
                  opacity={dim ? 0.2 : 1}
                  style={{ transition: "opacity 0.25s ease", cursor: "pointer" }}
                  onPointerDown={(e) => onPointerDownNode(e, p)}
                  onMouseEnter={() => setHover(p)}
                  onMouseLeave={() => setHover(null)}
                >
                  {inCluster && (
                    <circle
                      r={p.r + 6}
                      fill="none"
                      stroke="var(--rose)"
                      strokeWidth={1.6}
                      strokeOpacity={0.85}
                      strokeDasharray="3 3"
                      className="pulse-dot"
                    />
                  )}
                  <circle
                    r={p.r}
                    fill={color}
                    fillOpacity={0.9}
                    stroke="var(--bg)"
                    strokeWidth={isHover ? 3 : 1.6}
                  />
                  {isHover && (
                    <circle r={p.r} fill="none" stroke="var(--fg)" strokeWidth={1.5} strokeOpacity={0.9} />
                  )}
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {hover && (
        <div
          className="pointer-events-none absolute z-10 rounded-xl px-3 py-2 text-xs chip"
          style={{ minWidth: 160, left: Math.min(pointer.x + 14, WIDTH - 180), top: pointer.y + 14 }}
        >
          <div className="font-mono text-[11px] text-[color:var(--fg)]">@{short(hover.id, 10)}</div>
          <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[color:var(--muted)]">
            <span>PageRank</span>
            <span className="text-right text-[color:var(--fg)]">{hover.pagerank.toFixed(3)}</span>
            <span>Posts</span>
            <span className="text-right text-[color:var(--fg)]">{hover.post_count}</span>
            <span>Community</span>
            <span className="text-right text-[color:var(--fg)]">
              <span className="mr-1 inline-block h-2 w-2 rounded-full align-middle" style={{ background: communityColor(hover.community) }} />
              {hover.community < 0 ? "—" : hover.community}
            </span>
          </div>
          {clusterUids?.has(hover.id) && <div className="mt-1 text-[10px] text-[color:var(--rose)]">● in coordinated cluster</div>}
        </div>
      )}
    </div>
  );
}
