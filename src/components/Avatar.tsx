import React from "react";
import { View, Text, Image, StyleSheet } from "react-native";
import { paletteFor, initialsOf, font, colors } from "../theme";

// Photo if the person has one, else a dark-tuned tinted tile with
// high-contrast initials (stable hash per name).
export function Avatar({
  name,
  avatarUrl,
  size = 50,
}: {
  name: string;
  avatarUrl?: string | null;
  size?: number;
}) {
  const radius = size / 2.6;
  if (avatarUrl) {
    return (
      <Image
        source={{ uri: avatarUrl }}
        style={[
          styles.image,
          { width: size, height: size, borderRadius: radius },
        ]}
      />
    );
  }
  const pal = paletteFor(name || "?");
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: pal.bg,
        },
      ]}
    >
      <Text
        style={{
          color: pal.fg,
          fontFamily: font.bold,
          fontSize: size * 0.36,
          letterSpacing: -0.3,
        }}
      >
        {initialsOf(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: colors.line,
  },
  image: {
    borderWidth: 1,
    borderColor: colors.line,
  },
});
