import React, { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { getAppIcon } from "../../../modules/package-manager";
import { colors, fonts, radii } from "../../theme/tokens";

interface AppIconProps {
  packageName: string;
  displayName: string;
  iconUri?: string | null;
  size?: number;
}

const iconMemoryCache = new Map<string, string>();

export const AppIcon: React.FC<AppIconProps> = ({
  packageName,
  displayName,
  iconUri,
  size = 36,
}) => {
  const [resolvedIcon, setResolvedIcon] = useState<string | null>(() => {
    return iconUri || iconMemoryCache.get(packageName) || null;
  });
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    if (resolvedIcon) return;
    setHasError(false);
    const existing = iconUri || iconMemoryCache.get(packageName) || null;
    if (existing) {
      setResolvedIcon(existing);
      return;
    }

    setResolvedIcon(null);
    let isMounted = true;
    getAppIcon(packageName)
      .then((iconBase64) => {
        if (isMounted && iconBase64) {
          iconMemoryCache.set(packageName, iconBase64);
          setResolvedIcon(iconBase64);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [packageName, iconUri]);

  const letter = (displayName || packageName || "?").charAt(0).toUpperCase();
  const radius = size > 40 ? radii.card : radii.avatar;

  if (resolvedIcon && !hasError) {
    return (
      <Image
        source={{ uri: resolvedIcon }}
        onError={() => setHasError(true)}
        style={[styles.iconImage, { width: size, height: size, borderRadius: radius }]}
      />
    );
  }

  return (
    <View
      style={[
        styles.iconPlaceholder,
        { width: size, height: size, borderRadius: radius },
      ]}
    >
      <Text style={[styles.iconLetter, { fontSize: Math.round(size * 0.44) }]}>
        {letter}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  iconImage: {
    backgroundColor: colors.surface2,
  },
  iconPlaceholder: {
    backgroundColor: colors.surface2,
    borderColor: colors.borderStrong,
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  iconLetter: {
    fontFamily: fonts.monoBold,
    color: colors.accent,
  },
});
