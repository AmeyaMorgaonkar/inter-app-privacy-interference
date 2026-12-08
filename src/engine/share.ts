import { AppNode, CorrelationGraph, Edge, SdkNode } from "../types/graph";

interface CompactApp {
  i: string;
  l: string;
  s: number;
  src: "device" | "exodus" | "exodus-only" | "simulated";
  p: { n: string; g: boolean }[];
}

interface CompactSdk {
  i: string;
  l: string;
  c: string;
  v: string;
  a: string[];
}

export interface CompactGraphPayload {
  v: 1;
  a: CompactApp[];
  s: CompactSdk[];
  t: number;
}

function base64UrlEncode(str: string): string {
  let base64 = "";
  if (typeof Buffer !== "undefined") {
    base64 = Buffer.from(str, "utf8").toString("base64");
  } else {
    base64 = btoa(unescape(encodeURIComponent(str)));
  }
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(str: string): string {
  let base64 = str.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4 !== 0) {
    base64 += "=";
  }
  if (typeof Buffer !== "undefined") {
    return Buffer.from(base64, "base64").toString("utf8");
  }
  return decodeURIComponent(escape(atob(base64)));
}

export function serializeGraphToUrlParam(graph: CorrelationGraph): string {
  const payload: CompactGraphPayload = {
    v: 1,
    a: graph.appNodes.map((app) => ({
      i: app.id,
      l: app.label,
      s: app.riskScore,
      src: app.source,
      p: app.permissions.map((p) => ({ n: p.name, g: p.granted })),
    })),
    s: graph.sdkNodes.map((sdk) => ({
      i: sdk.id,
      l: sdk.label,
      c: sdk.category,
      v: sdk.vendor,
      a: sdk.appIds,
    })),
    t: graph.timestamp,
  };

  const jsonStr = JSON.stringify(payload);
  return base64UrlEncode(jsonStr);
}

export function deserializeGraphFromUrlParam(
  param: string
): CorrelationGraph | null {
  try {
    const jsonStr = base64UrlDecode(param);
    const payload: CompactGraphPayload = JSON.parse(jsonStr);

    if (payload.v !== 1) return null;

    const appNodes: AppNode[] = payload.a.map((app) => ({
      id: app.i,
      type: "app",
      label: app.l,
      installed: app.src !== "simulated",
      permissions: app.p.map((p) => ({ name: p.n, granted: p.g })),
      riskScore: app.s,
      source: app.src,
    }));

    const sdkNodes: SdkNode[] = payload.s.map((sdk) => ({
      id: sdk.i,
      type: "sdk",
      label: sdk.l,
      category: sdk.c,
      vendor: sdk.v,
      appIds: sdk.a,
    }));

    const edges: Edge[] = [];
    for (const sdk of sdkNodes) {
      for (const appId of sdk.appIds) {
        edges.push({
          source: appId,
          target: sdk.id,
          relation: "embeds",
        });
      }
    }

    return {
      nodes: [...appNodes, ...sdkNodes],
      appNodes,
      sdkNodes,
      edges,
      timestamp: payload.t,
    };
  } catch {
    return null;
  }
}

export function generateShareUrl(
  graph: CorrelationGraph,
  baseUrl = "https://privacy-interference.web.app"
): string {
  const serialized = serializeGraphToUrlParam(graph);
  return `${baseUrl}/share?graph=${serialized}`;
}

