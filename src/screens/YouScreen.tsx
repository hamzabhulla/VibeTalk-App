import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Q } from "@nozbe/watermelondb";
import { LogOut, RefreshCw } from "lucide-react-native";
import { profilesCol } from "../db";
import type { Profile } from "../db/models";
import { Avatar } from "../components/Avatar";
import { useObserved } from "../components/hooks";
import { useAuth } from "../lib/auth";
import { pullEverything, pushPending } from "../lib/sync";
import { colors, font } from "../theme";

export function YouScreen() {
  const { user, signOut } = useAuth();
  const [syncing, setSyncing] = useState(false);
  const userId = user?.id;
  const query = useMemo(
    () =>
      userId
        ? profilesCol.query(Q.where("id", userId)).observe()
        : null,
    [userId],
  );
  const mine = useObserved<Profile>(query as any);
  const me = mine[0];
  const name =
    me?.displayName ??
    (user?.user_metadata?.display_name as string | undefined) ??
    "You";

  async function onSyncNow() {
    if (!user || syncing) return;
    setSyncing(true);
    try {
      await pushPending(user.id);
      await pullEverything(user.id);
    } catch {
      Alert.alert("Sync failed", "Check your connection and try again.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.card}>
        <Avatar name={name} avatarUrl={me?.avatarUrl} size={78} />
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        {me?.customStatus ? (
          <View style={styles.statusPill}>
            <Text style={styles.status}>{me.customStatus}</Text>
          </View>
        ) : null}
        {me?.bio ? <Text style={styles.bio}>{me.bio}</Text> : null}
      </View>

      <Text style={styles.sectionKicker}>ACCOUNT & SYNC</Text>
      <View style={styles.group}>
        <TouchableOpacity
          style={styles.action}
          onPress={onSyncNow}
          activeOpacity={0.72}
        >
          <View style={styles.iconTile}>
            <RefreshCw size={18} color={colors.greenDark} />
          </View>
          <Text style={styles.actionText}>Sync now</Text>
          {syncing && <ActivityIndicator size="small" color={colors.green} />}
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity
          style={styles.action}
          onPress={() =>
            Alert.alert(
              "Sign out?",
              "Your offline chats on this device will be removed. They stay safe on the server and on the web.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Sign out",
                  style: "destructive",
                  onPress: () => void signOut(),
                },
              ],
            )
          }
          activeOpacity={0.72}
        >
          <View style={styles.iconTileDanger}>
            <LogOut size={18} color={colors.destructive} />
          </View>
          <Text style={[styles.actionText, { color: colors.destructive }]}>
            Sign out
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.footnote}>
        VibeTalk for Android — offline-first. Messages you send without
        internet are stored on this device and delivered automatically
        when you are back online.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 112 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 26,
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 20,
    marginBottom: 18,
  },
  name: {
    fontFamily: font.extrabold,
    fontSize: 22,
    color: colors.ink,
    letterSpacing: -0.45,
    marginTop: 14,
  },
  email: {
    fontFamily: font.medium,
    fontSize: 13.5,
    color: colors.muted,
    marginTop: 3,
  },
  statusPill: {
    marginTop: 10,
    backgroundColor: colors.mint,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  status: {
    fontFamily: font.semibold,
    fontSize: 12.5,
    color: colors.greenDark,
  },
  bio: {
    fontFamily: font.regular,
    fontSize: 13.5,
    color: colors.muted,
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
  },
  sectionKicker: {
    fontFamily: font.extrabold,
    fontSize: 11,
    letterSpacing: 1.2,
    color: colors.muted,
    marginBottom: 8,
    paddingHorizontal: 6,
  },
  group: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 22,
    overflow: "hidden",
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  divider: {
    height: 1,
    backgroundColor: colors.line,
    marginLeft: 64,
  },
  iconTile: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  iconTileDanger: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: "rgba(240, 91, 102, 0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  actionText: { fontFamily: font.bold, fontSize: 15.5, color: colors.ink, flex: 1 },
  footnote: {
    fontFamily: font.regular,
    fontSize: 12.5,
    color: colors.muted,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 20,
    paddingHorizontal: 16,
  },
});
