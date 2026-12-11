import React, { useCallback, useRef } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ViewStyle,
} from "react-native";
import { Feather, Ionicons } from "@expo/vector-icons";
import { fontSizes, fonts, layout, radii, spacing, useTheme } from "../../theme/tokens";

export type SearchInputVariant = "default" | "hero";

export interface SearchInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  variant?: SearchInputVariant;
  isLoading?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  onSubmitEditing?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const SearchInputComponent: React.FC<SearchInputProps> = ({
  value,
  onChangeText,
  placeholder = "Search...",
  variant = "default",
  isLoading = false,
  onFocus,
  onBlur,
  onSubmitEditing,
  style,
  accessibilityLabel = "Search",
}) => {
  const { colors } = useTheme();
  const inputRef = useRef<TextInput | null>(null);
  const isHero = variant === "hero";

  const handleContainerPress = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  const handleClear = useCallback(() => {
    onChangeText("");
  }, [onChangeText]);

  return (
    <Pressable
      onPress={handleContainerPress}
      accessible={false}
      style={[
        styles.container,
        isHero ? styles.heroContainer : styles.defaultContainer,
        {
          backgroundColor: isHero ? colors.surface2 : colors.surface1,
          borderColor: isHero ? colors.borderStrong : colors.border,
        },
        style,
      ]}
    >
      {isHero ? (
        <Ionicons
          name="search-outline"
          size={layout.searchHeroIconSize}
          color={colors.foregroundMuted}
          style={styles.heroIcon}
        />
      ) : (
        <Feather
          name="search"
          size={15}
          color={colors.foregroundSubtle}
          style={styles.icon}
        />
      )}

      <TextInput
        ref={inputRef}
        style={[
          styles.input,
          isHero ? styles.heroInput : styles.defaultInput,
          { color: colors.foreground },
        ]}
        placeholder={placeholder}
        placeholderTextColor={colors.foregroundSubtle}
        value={value}
        onChangeText={onChangeText}
        onFocus={onFocus}
        onBlur={onBlur}
        onSubmitEditing={onSubmitEditing}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel={accessibilityLabel}
      />

      {isLoading ? (
        <ActivityIndicator
          size="small"
          color={colors.accent}
          style={styles.rightAccessory}
        />
      ) : value.length > 0 ? (
        <TouchableOpacity
          onPress={handleClear}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Clear search"
          style={styles.clearButton}
        >
          <Feather name="x" size={15} color={colors.foregroundMuted} />
        </TouchableOpacity>
      ) : null}
    </Pressable>
  );
};

export const SearchInput = React.memo(SearchInputComponent);

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },
  defaultContainer: {
    borderRadius: radii.control,
    paddingHorizontal: spacing.md,
    minHeight: 40,
  },
  heroContainer: {
    borderRadius: radii.full,
    paddingHorizontal: spacing.lg,
    height: layout.searchHeroHeight,
  },
  icon: {
    marginRight: spacing.sm,
  },
  heroIcon: {
    marginRight: spacing.md,
  },
  input: {
    flex: 1,
    fontFamily: fonts.sans,
  },
  defaultInput: {
    fontSize: fontSizes.sm,
    paddingVertical: spacing.xs + 2,
  },
  heroInput: {
    fontSize: fontSizes.md,
    paddingVertical: 0,
    height: "100%",
  },
  rightAccessory: {
    marginLeft: spacing.xs,
  },
  clearButton: {
    marginLeft: spacing.xs,
    padding: spacing.xs / 2,
  },
});
