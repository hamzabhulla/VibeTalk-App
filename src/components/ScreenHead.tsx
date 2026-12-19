import React from "react";
import { View, Text, Image, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, font } from "../theme";

// Large screen header with the VibeTalk emblem.
export function ScreenHead({
  title,
  right,
}: {
  title: string;
  right?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.head, { paddingTop: insets.top + 10 }]}>
      <View style={styles.left}>
        <Image
          source={require("../../assets/logo-mark.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <View>
          <Text style={styles.kicker}>VIBETALK</Text>
          <Text style={styles.title}>{title}</Text>
        </View>
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 10,
    backgroundColor: colors.bg,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  right: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logo: { width: 32, height: 32, borderRadius: 9 },
  kicker: {
    fontFamily: font.extrabold,
    fontSize: 9.5,
    letterSpacing: 1.8,
    color: colors.green,
    marginBottom: -2,
  },
  title: {
    fontFamily: font.extrabold,
    fontSize: 32,
    color: colors.ink,
    letterSpacing: -0.9,
    lineHeight: 36,
  },
});
