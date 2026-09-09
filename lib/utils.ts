import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Shorten an opaque account/post uid for display. */
export function short(uid: string, n = 7): string {
  if (!uid) return "—";
  return uid.length > n ? uid.slice(0, n) : uid;
}

/** Compact number formatting (1.2k, 3.4M). */
export function compact(n: number): string {
  return Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

/** Deterministic vivid color for a community id (glass-friendly palette). */
const COMMUNITY_COLORS = [
  "#7c8bff", // indigo
  "#3dd0e3", // cyan
  "#a577ff", // violet
  "#34e0a1", // emerald
  "#ffb454", // amber
  "#ff6b8b", // rose
  "#5ad1c8", // teal
  "#f28fff", // pink
];
export function communityColor(community: number): string {
  if (community < 0) return "#8b93a7";
  return COMMUNITY_COLORS[community % COMMUNITY_COLORS.length];
}

/** Map a polarity in [-1,1] to a semantic color. */
export function sentimentColor(polarity: number): string {
  if (polarity > 0.12) return "#34e0a1";
  if (polarity < -0.12) return "#ff6b8b";
  return "#8b93a7";
}

/** Format an ISO timestamp compactly. */
export function fmtTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
