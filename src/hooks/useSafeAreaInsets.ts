import { useMemo } from "react";
import { Platform, StatusBar } from "react-native";

export interface EdgeInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export function useSafeAreaInsets(): EdgeInsets {
  return useMemo(
    () => ({
      top: Platform.OS === "android" ? (StatusBar.currentHeight ?? 24) : 44,
      bottom: Platform.OS === "android" ? 14 : 28,
      left: 0,
      right: 0,
    }),
    []
  );
}
