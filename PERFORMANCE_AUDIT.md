# Performance Audit Report

## Summary
The top 5 root causes of lag in this application, ranked by likely impact:

1. **Full-Table Network Downloads on Sync**: `getMergedAppData()` in `src/services/merge.ts` queries the entire `exodus_app_trackers` table across all catalogued apps over the network instead of sending a batched `.in("app_handle", packageNames)` query for on-device packages.
2. **Synchronous Bulk Icon Processing in Native Module**: `PackageManagerModule.kt` enumerates packages and encodes app icons into base64 PNGs synchronously in bulk on every invocation, blocking native execution and pushing multi-megabyte payloads across the React Native bridge.
3. **Decentralized State & Redundant Computation**: `HomeScreen`, `VisualizationScreen`, and `AppEnumerationDebugScreen` maintain independent `useState` copies without TanStack Query or a shared Zustand store, repeatedly running SQLite queries, O(n) JSON parsing, and graph construction.
4. **SVG Re-render Storm on Graph Gestures**: `GraphCanvas.tsx` renders hundreds of SVG elements (`react-native-svg`) with unmemoized node components (`AppGraphNode`, `SdkGraphNode`) while handling pan and pinch gestures on the JS thread.
5. **Unvirtualized Lists & Inline Render Computations**: `HomeScreen.tsx` renders lists using `ScrollView` with `.map()`, while `FlatList` instances lack virtualization tuning (`getItemLayout`, `windowSize`, `removeClippedSubviews`) and execute nested searches (`graph.appNodes.find`) inside `renderItem`.

---

## Findings Table

| Item | Category | Status | Evidence (File:Line) | Severity | Proposed Fix |
|---|---|---|---|---|---|
| 1.1 | Screens redoing work | FOUND | `src/screens/HomeScreen.tsx:46-76` | HIGH | Remove fetch/compute from `useEffect`; move data to TanStack Query and Zustand with `staleTime`. |
| 1.2 | Screens redoing work | FOUND | `src/screens/VisualizationScreen.tsx:43-59` | HIGH | Read precomputed correlation graph and risk summary from shared Zustand store instead of rebuilding on mount. |
| 1.3 | Screens redoing work | FOUND | `src/screens/AppEnumerationDebugScreen.tsx:35-59` | MEDIUM | Connect to TanStack Query cache instead of re-reading SQLite on mount. |
| 1.4 | State management | FOUND | `App.tsx:32-35, 163-207` | HIGH | Introduce Zustand store with selectors for normalized apps, graph, and metadata. |
| 2.1 | Re-renders | FOUND | `src/components/graph/AppGraphNode.tsx:16-103` | HIGH | Wrap component in `React.memo` with stable props. |
| 2.2 | Re-renders | FOUND | `src/components/graph/SdkGraphNode.tsx:16-95` | HIGH | Wrap component in `React.memo` with stable props. |
| 2.3 | Re-renders | FOUND | `src/components/ui/ListRow.tsx:28-112` | MEDIUM | Wrap in `React.memo` and stabilize callbacks. |
| 2.4 | Re-renders | FOUND | `src/components/ui/Badge.tsx:30-80` | LOW | Wrap in `React.memo`. |
| 2.5 | Re-renders | FOUND | `src/screens/HomeScreen.tsx:234-259` | MEDIUM | Hoist inline arrow callbacks to `useCallback`. |
| 3.1 | Graph rendering | FOUND | `src/components/graph/GraphCanvas.tsx:142-232` | HIGH | Migrate to `@shopify/react-native-skia` Canvas or memoize SVG node groups with LOD culling. |
| 3.2 | Graph layout | FOUND | `src/engine/layout.ts:55-179` | HIGH | Cache node positions keyed by an input hash of installed package set; run fixed ticks off render path. |
| 3.3 | Graph gestures | FOUND | `src/components/graph/GraphCanvas.tsx:81-178` | HIGH | Migrate pan/zoom gestures to `react-native-gesture-handler` + `react-native-reanimated` shared values. |
| 3.4 | Level of Detail | FOUND | `src/components/graph/GraphCanvas.tsx:180-230` | MEDIUM | Implement zoom-threshold culling for text labels and off-screen nodes. |
| 4.1 | Lists | FOUND | `src/screens/HomeScreen.tsx:217-260, 271-296` | HIGH | Replace `ScrollView` + `.map()` with tuned `FlatList` or `FlashList`. |
| 4.2 | Lists | FOUND | `src/screens/AppEnumerationDebugScreen.tsx:186-274` | MEDIUM | Add `getItemLayout`, `windowSize={5}`, `initialNumToRender={10}`, and precompute permissions. |
| 4.3 | Lists | FOUND | `src/components/graph/ListFallback.tsx:70-111` | MEDIUM | Precompute `embeddingAppLabels` map instead of running `find` on every render. |
| 4.4 | Image loading | FOUND | `src/screens/HomeScreen.tsx:241`, `AppEnumerationDebugScreen.tsx:214` | MEDIUM | Replace React Native `<Image>` with `expo-image` with disk/memory caching and lazy loading. |
| 5.1 | Native module | FOUND | `modules/package-manager/android/.../PackageManagerModule.kt:23-67` | HIGH | Dispatch enumeration on `Dispatchers.IO` and cache packages in memory. |
| 5.2 | Native module | FOUND | `modules/package-manager/android/.../PackageManagerModule.kt:43, 83-94` | HIGH | Stop bulk icon encoding; implement separate lazy `getAppIcon(packageName)` method. |
| 5.3 | Native module | FOUND | `modules/package-manager/android/.../PackageManagerModule.kt` | HIGH | Add broadcast receivers for `PACKAGE_ADDED`, `PACKAGE_REMOVED`, and `PACKAGE_REPLACED` for incremental sync. |
| 6.1 | Backend query | FOUND | `src/services/merge.ts:132-134` | HIGH | Replace full `exodus_app_trackers` query with batched `.in("app_handle", installedPackages)` lookup. |
| 6.2 | Backend payload | FOUND | `src/services/merge.ts:124-126` | MEDIUM | Select only required tracker columns (`id, name, category, website`). |
| 6.3 | Backend indexes | FOUND | `supabase/migrations/20260830000000_exodus_sync_schema.sql:38-39` | LOW | Verified foreign key indexes exist; add composite index for batch joins if needed. |
| 7.1 | JS computation | FOUND | `src/engine/graph.ts:203-221` | MEDIUM | Replace O(N^2 * M) matrix calculation with inverted index lookup `trackerId -> Set<appId>`. |
| 7.2 | JS computation | FOUND | `src/db/repositories/mergedAppRepository.ts:55-85` | MEDIUM | Avoid double `JSON.parse` per row on UI path by retaining parsed objects in Zustand memory cache. |
| 7.3 | SQLite writes | FOUND | `src/db/repositories/mergedAppRepository.ts:24-53` | MEDIUM | Batch insert statements into multi-row statements to reduce native SQLite bridge invocations. |
| 8.1 | Build hygiene | FOUND | Root directory (missing `babel.config.js`) | LOW | Add `babel.config.js` with `babel-plugin-transform-remove-console` in production env. |
| 8.2 | Build hygiene | FOUND | `src/utils/perf.ts` | LOW | Create `src/utils/perf.ts` with `__DEV__` guarded instrumentation timers. |
| 8.3 | Hermes | NOT FOUND | `android/app/build.gradle:177` | LOW | Hermes is properly enabled and compiled. |
| 8.4 | d3 imports | NOT FOUND | `src/engine/layout.ts:1-8` | LOW | Specific imports from `d3-force` are used (not whole bundle). |
| 9.1 | Animations | NOT FOUND | `src/screens/ComponentGallery.tsx:72` | LOW | Existing Animated scroll interpolations use `useNativeDriver: true`. |
| 9.2 | View nesting | FOUND | `src/screens/AppEnumerationDebugScreen.tsx:207-272` | LOW | Flatten card hierarchies to reduce view depth below 6 levels. |

---

## Risks
1. **Zustand & TanStack Query Migration**: Moving from direct local `useState` in screens to a centralized store must preserve existing simulated install/uninstall behaviors and ensure all UI elements receive reactive updates.
2. **Batch Query Replacement**: Querying Supabase only for installed packages (`.in("app_handle", packages)`) means apps not currently installed won't have local Exodus tracker records cached offline unless pre-warmed or queried on search.
3. **Lazy Icon Loading**: Switching from bulk base64 icons to lazy loading requires fallbacks (initials) to render synchronously while individual icons load asynchronously.

---

## Needs User Measurement
The following cannot be verified in code analysis or simulator environments and require physical device measurement:
- **On-Device UI Thread FPS**: Frame drops during pinch-to-zoom and canvas panning on Android hardware.
- **Cold App Startup Duration**: Time from app process creation to interactive dashboard screen render.
- **Native Bridge Memory Footprint**: Android heap memory usage during package enumeration across 200+ installed applications.

