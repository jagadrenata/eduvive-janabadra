"use client";

import { create } from "zustand";
import {
  normalizeRelationType,
  type VisionHorizon,
  type VisionLink,
  type VisionNode,
  type VisionRelationType,
} from "@/lib/vision-map";

export type VisionStoreNode = {
  id: string;
  horizon: VisionHorizon;
  text: string;
};

export type VisionStoreEdge = {
  id: string;
  source: string;
  target: string;
  type: VisionRelationType;
};

type VisionNetworkState = {
  nodes: VisionStoreNode[];
  edges: VisionStoreEdge[];
  selectedId: string | null;
  filter: VisionHorizon | "all";
  hydrate: (nodes: VisionNode[], links: VisionLink[]) => void;
  select: (id: string | null) => void;
  setFilter: (filter: VisionHorizon | "all") => void;
  updateText: (id: string, text: string) => void;
  changeHorizon: (id: string, horizon: VisionHorizon) => void;
  moveNode: (id: string, dir: -1 | 1) => void;
  addNode: (horizon: VisionHorizon, text?: string) => string;
  deleteNode: (id: string) => void;
  toggleEdge: (source: string, target: string) => void;
  setEdgeType: (source: string, target: string, type: VisionRelationType) => void;
};

/**
 * State global peta jaringan visi (diadaptasi dari VISION.MD).
 * ID node/edge memakai UUID database agar setiap perubahan bisa langsung disimpan.
 */
export const useVisionStore = create<VisionNetworkState>((set) => ({
  nodes: [],
  edges: [],
  selectedId: null,
  filter: "all",

  hydrate: (nodes, links) =>
    set((state) => ({
      nodes: nodes.map((n) => ({ id: n.id, horizon: n.horizon, text: n.text })),
      edges: links
        .filter((l) => nodes.some((n) => n.id === l.from_node_id) && nodes.some((n) => n.id === l.to_node_id))
        .map((l) => ({
          id: l.id,
          source: l.from_node_id,
          target: l.to_node_id,
          type: normalizeRelationType(l.label),
        })),
      selectedId: nodes.some((n) => n.id === state.selectedId) ? state.selectedId : null,
    })),

  select: (id) => set({ selectedId: id }),

  setFilter: (filter) => set({ filter }),

  updateText: (id, text) =>
    set((state) => ({
      nodes: state.nodes.map((n) => (n.id === id ? { ...n, text } : n)),
    })),

  changeHorizon: (id, horizon) =>
    set((state) => {
      const node = state.nodes.find((n) => n.id === id);
      if (!node) return {};
      // Pindahkan ke akhir array agar menjadi urutan terakhir di horizon baru.
      const rest = state.nodes.filter((n) => n.id !== id);
      return { nodes: [...rest, { ...node, horizon }] };
    }),

  moveNode: (id, dir) =>
    set((state) => {
      const node = state.nodes.find((n) => n.id === id);
      if (!node) return {};
      const group = state.nodes.filter((n) => n.horizon === node.horizon);
      const idx = group.indexOf(node);
      const neighbor = group[idx + dir];
      if (!neighbor) return {};
      const nodes = [...state.nodes];
      const i1 = nodes.indexOf(node);
      const i2 = nodes.indexOf(neighbor);
      [nodes[i1], nodes[i2]] = [nodes[i2], nodes[i1]];
      return { nodes };
    }),

  addNode: (horizon, text = "Visi baru") => {
    const id = crypto.randomUUID();
    set((state) => ({
      nodes: [...state.nodes, { id, horizon, text }],
      selectedId: id,
    }));
    return id;
  },

  deleteNode: (id) =>
    set((state) => ({
      nodes: state.nodes.filter((n) => n.id !== id),
      edges: state.edges.filter((e) => e.source !== id && e.target !== id),
      selectedId: state.selectedId === id ? null : state.selectedId,
    })),

  toggleEdge: (source, target) =>
    set((state) => {
      if (source === target) return {};
      const exists = state.edges.find(
        (e) => (e.source === source && e.target === target) || (e.source === target && e.target === source),
      );
      if (exists) {
        return { edges: state.edges.filter((e) => e.id !== exists.id) };
      }
      return {
        edges: [...state.edges, { id: crypto.randomUUID(), source, target, type: "DEVELOPMENT" }],
      };
    }),

  setEdgeType: (source, target, type) =>
    set((state) => ({
      edges: state.edges.map((e) =>
        (e.source === source && e.target === target) || (e.source === target && e.target === source) ? { ...e, type } : e,
      ),
    })),
}));
