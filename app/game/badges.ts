import type { Lang } from "./interpreter";

export const BADGES: Record<Lang, { tag: string; color: string; about: string }> = {
  javascript: { tag: "JS", color: "#eab308", about: "The language of the web" },
  python: { tag: "Py", color: "#2563eb", about: "Short and readable" },
  java: { tag: "Jv", color: "#ea580c", about: "Big apps and Android" },
  cpp: { tag: "C++", color: "#7c3aed", about: "Fast and close to the machine" },
  csharp: { tag: "C#", color: "#16a34a", about: "Games and Windows apps" },
};
