import raw from "./babel-catalog.json";
import type { Catalog, Concept } from "./types";

export const catalog = raw as Catalog;
export const concepts: Concept[] = catalog.concepts;

export const conceptById: ReadonlyMap<string, Concept> = new Map(
  concepts.map((concept) => [concept.id, concept]),
);

export const domains: string[] = [...new Set(concepts.map((concept) => concept.domains[0]))].sort(
  (a, b) => a.localeCompare(b),
);
