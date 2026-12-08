import React from "react";
import { StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { StatCard } from "../ui/StatCard";
import { spacing } from "../../theme/tokens";

export interface StatChipData {
  id: string;
  label: string;
  value: number | string;
  icon?: keyof typeof Feather.glyphMap;
  onPress?: () => void;
}

interface StatChipsProps {
  chips: StatChipData[];
}

const StatChipsComponent: React.FC<StatChipsProps> = ({ chips }) => {
  return (
    <View style={styles.grid}>
      {chips.map((chip) => (
        <View key={chip.id} style={styles.itemWrapper}>
          <StatCard
            id={chip.id}
            label={chip.label}
            value={chip.value}
            icon={chip.icon}
            onPress={chip.onPress}
          />
        </View>
      ))}
    </View>
  );
};

export const StatChips = React.memo(StatChipsComponent);

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  itemWrapper: {
    flexBasis: "48%",
    flexGrow: 1,
  },
});
