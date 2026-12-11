import { AppNode, CorrelationGraph, Edge, SdkNode } from "../types/graph";

interface CompactApp {
  i: string;
  l: string;
  s: number;
  src: "device" | "exodus" | "exodus-only" | "simulated";
  sys?: boolean;
  p?: { n: string; g: boolean }[];
}

interface CompactSdk {
  i: string;
  l: string;
  c: string;
  v: string;
  a: string[];
  est?: boolean;
}

export interface CompactGraphPayload {
  v: 1;
  a: CompactApp[];
  s: CompactSdk[];
  t: number;
}

export interface SerializeGraphOptions {
  minimal?: boolean;
}

const DEFAULT_SHARE_WEB_URL = "https://privacy-interference.web.app";

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  const CHUNK_SIZE = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, i + CHUNK_SIZE);
    parts.push(String.fromCharCode(...chunk));
  }
  return btoa(parts.join(""));
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64UrlEncode(str: string): string {
  let base64: string;
  if (typeof TextEncoder !== "undefined") {
    base64 = bytesToBase64(new TextEncoder().encode(str));
  } else if (typeof Buffer !== "undefined") {
    base64 = Buffer.from(str, "utf8").toString("base64");
  } else {
    base64 = btoa(unescape(encodeURIComponent(str)));
  }
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(str: string): string {
  let base64 = str.trim().replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4 !== 0) {
    base64 += "=";
  }
  if (typeof TextDecoder !== "undefined") {
    return new TextDecoder("utf-8").decode(base64ToBytes(base64));
  }
  if (typeof Buffer !== "undefined") {
    return Buffer.from(base64, "base64").toString("utf8");
  }
  return decodeURIComponent(escape(atob(base64)));
}

export function extractGraphParamFromLocation(
  search: string,
  hash: string
): string | null {
  if (hash) {
    const cleanHash = hash.startsWith("#") ? hash.slice(1) : hash;
    const hashParams = new URLSearchParams(cleanHash);
    const fromHash = hashParams.get("graph") || hashParams.get("data");
    if (fromHash) return fromHash;
  }
  if (search) {
    const searchParams = new URLSearchParams(search);
    const fromSearch = searchParams.get("graph") || searchParams.get("data");
    if (fromSearch) return fromSearch;
  }
  return null;
}

export function serializeGraphToUrlParam(
  graph: CorrelationGraph,
  options?: SerializeGraphOptions
): string {
  const minimal = Boolean(options?.minimal);

  const payload: CompactGraphPayload = {
    v: 1,
    a: graph.appNodes.map((app) => {
      const compact: CompactApp = {
        i: app.id,
        l: app.label,
        s: app.riskScore,
        src: app.source,
      };
      if (app.isSystemApp) {
        compact.sys = true;
      }
      if (!minimal && app.permissions.length > 0) {
        compact.p = app.permissions.map((p) => ({ n: p.name, g: p.granted }));
      }
      return compact;
    }),
    s: graph.sdkNodes.map((sdk) => {
      const compact: CompactSdk = {
        i: sdk.id,
        l: sdk.label,
        c: sdk.category,
        v: sdk.vendor,
        a: sdk.appIds,
      };
      if (sdk.isEstimated) {
        compact.est = true;
      }
      return compact;
    }),
    t: graph.timestamp,
  };

  return base64UrlEncode(JSON.stringify(payload));
}

export function deserializeGraphFromUrlParam(
  param: string
): CorrelationGraph | null {
  try {
    const jsonStr = base64UrlDecode(param);
    const payload: CompactGraphPayload = JSON.parse(jsonStr);

    if (payload.v !== 1 || !Array.isArray(payload.a) || !Array.isArray(payload.s)) {
      return null;
    }

    const appNodes: AppNode[] = payload.a.map((app) => ({
      id: app.i,
      type: "app",
      label: app.l,
      installed: app.src !== "simulated",
      isSystemApp: Boolean(app.sys),
      permissions: Array.isArray(app.p)
        ? app.p.map((p) => ({ name: p.n, granted: Boolean(p.g) }))
        : [],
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
      isEstimated: Boolean(sdk.est),
    }));

    const sdkMap = new Map<string, SdkNode>();
    for (const sdk of sdkNodes) {
      sdkMap.set(sdk.id, sdk);
    }

    const edges: Edge[] = [];
    for (const sdk of sdkNodes) {
      for (const appId of sdk.appIds) {
        edges.push({
          source: appId,
          target: sdk.id,
          relation: "embeds",
          isEstimated: sdk.isEstimated,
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

export function getShareWebBaseUrl(): string {
  const configured =
    typeof process !== "undefined" ? process.env?.EXPO_PUBLIC_SHARE_WEB_URL : undefined;
  const trimmed = configured?.trim();
  return trimmed && trimmed.length > 0 ? trimmed.replace(/\/+$/, "") : DEFAULT_SHARE_WEB_URL;
}

export function generateShareUrl(
  graph: CorrelationGraph,
  baseUrl?: string,
  options?: SerializeGraphOptions
): string {
  const resolvedBase = (baseUrl ?? getShareWebBaseUrl()).replace(/\/+$/, "");
  const serialized = serializeGraphToUrlParam(graph, options);
  return `${resolvedBase}/share#graph=${serialized}`;
}
