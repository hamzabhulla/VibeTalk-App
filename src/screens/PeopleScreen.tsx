import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
} from "react-native";
import { Q } from "@nozbe/watermelondb";
import { Search, X } from "lucide-react-native";
import { profilesCol, roomsCol, upsertById } from "../db";
import type { Profile } from "../db/models";
import { Avatar } from "../components/Avatar";
import { useObserved } from "../components/hooks";
import { useAuth } from "../lib/auth";
import { supabase } from "../lib/supabase";
import { colors, font } from "../theme";

type PeopleFilter = "all" | "online";

// People mirrors the web's public directory: profiles_public already
// applies every person's visibility choices server-side.
export function PeopleScreen({ navigation }: any) {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PeopleFilter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);

  const query = useMemo(
    () => profilesCol.query(Q.sortBy("display_name")).observe(),
    [],
  );
  const all = useObserved<Profile>(query as any);
  const others = useMemo(
    () => all.filter((p) => p.id !== user?.id),
    [all, user?.id],
  );
  const people = useMemo(() => {
    const q = search.trim().toLowerCase();
    return others.filter((p) => {
      if (filter === "online" && !p.isOnline) return false;
      if (!q) return true;
      return p.displayName.toLowerCase().includes(q);
    });
  }, [others, search, filter]);

  async function openDm(person: Profile) {
    if (!user || busyId) return;
    // Already have this DM locally? Jump straight in (offline-safe).
    const local = await roomsCol
      .query(Q.where("other_user_id", person.id))
      .fetch();
    if (local.length > 0) {
      navigation.navigate("ChatsTab", {
        screen: "Chat",
        params: { roomId: local[0].id, title: local[0].title },
      });
      return;
    }
    setBusyId(person.id);
    try {
      // The web creates DMs only through this RPC (atomic
      // find-or-create incl. both membership rows).
      const { data: roomId, error } = await supabase.rpc(
        "get_or_create_dm",
        { _other: person.id },
      );
      if (error || !roomId) throw error ?? new Error("Could not create chat");
      await upsertById(roomsCol as any, roomId as string, (rec: any) => {
        rec.isGroup = false;
        rec.isE2ee = false;
        rec.createdAt = new Date();
        rec.unreadCount = 0;
        rec.otherUserId = person.id;
        rec.otherUserName = person.displayName;
      });
      navigation.navigate("ChatsTab", {
        screen: "Chat",
        params: { roomId: roomId as string, title: person.displayName },
      });
    } catch {
      Alert.alert(
        "Could not start chat",
        "You need internet for the first chat with someone new. Your existing chats work fully offline.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const isFiltered = search.trim().length > 0 || filter !== "all";

  return (
    <View style={styles.screen}>
      <View style={styles.topControls}>
        <View style={styles.chipsRow}>
          {(
            [
              { key: "all", label: "All" },
              { key: "online", label: "Online" },
            ] as const
          ).map((f) => {
            const active = filter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setFilter(f.key)}
                activeOpacity={0.78}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.searchWrap}>
          <Search size={17} color={colors.placeholder} />
          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder={`Search people (${others.length})`}
            placeholderTextColor={colors.placeholder}
            returnKeyType="search"
          />
          {search.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearch("")}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityLabel="Clear search"
            >
              <X size={16} color={colors.muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <FlatList
        data={people}
        keyExtractor={(p) => p.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {isFiltered ? "No matching people" : "No people yet"}
            </Text>
            <Text style={styles.emptyBody}>
              {isFiltered
                ? "Try clearing your search or switching back to All."
                : "People appear here after your first sync — open the app online once and they will stay available offline."}
            </Text>
          </View>
        }
        renderItem={({ item: p }) => (
          <TouchableOpacity
            style={styles.row}
            activeOpacity={0.72}
            onPress={() => openDm(p)}
            disabled={busyId === p.id}
          >
            <View>
              <Avatar name={p.displayName} avatarUrl={p.avatarUrl} size={50} />
              {p.isOnline && <View style={styles.presenceDot} />}
            </View>
            <View style={styles.rowMain}>
              <Text style={styles.name} numberOfLines={1}>
                {p.displayName}
              </Text>
              <Text style={styles.status} numberOfLines={1}>
                {p.customStatus || p.bio || (p.isOnline ? "Online" : "Offline")}
              </Text>
            </View>
            <View style={styles.msgPill}>
              <Text style={styles.msgPillText}>
                {busyId === p.id ? "…" : "CHAT"}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topControls: { gap: 10, paddingBottom: 6 },
  chipsRow: { flexDirection: "row", paddingHorizontal: 16, gap: 8, paddingTop: 2 },
  chip: {
    backgroundColor: colors.chipBg,
    borderWidth: 1,
    borderColor: colors.chipBorder,
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: colors.chipActiveBg,
    borderColor: colors.chipActiveBg,
  },
  chipText: { fontFamily: font.bold, fontSize: 13.5, color: colors.ink },
  chipTextActive: { color: colors.chipActiveText },
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    marginHorizontal: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 10,
  },
  search: {
    flex: 1,
    fontFamily: font.medium,
    fontSize: 14.5,
    color: colors.ink,
    paddingVertical: 0,
  },
  list: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 112 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 22,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 9,
  },
  presenceDot: {
    position: "absolute",
    right: -1,
    bottom: -1,
    width: 13,
    height: 13,
    borderRadius: 999,
    backgroundColor: colors.online,
    borderWidth: 2.5,
    borderColor: colors.surface,
  },
  rowMain: { flex: 1, minWidth: 0 },
  name: { fontFamily: font.bold, fontSize: 15.5, color: colors.ink },
  status: {
    fontFamily: font.medium,
    fontSize: 12.5,
    color: colors.muted,
    marginTop: 2,
  },
  msgPill: {
    backgroundColor: colors.mint,
    borderWidth: 1,
    borderColor: "rgba(0, 184, 92, 0.25)",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  msgPillText: {
    fontFamily: font.extrabold,
    fontSize: 11.5,
    letterSpacing: 0.4,
    color: colors.greenDark,
  },
  empty: { alignItems: "center", paddingTop: 72, paddingHorizontal: 30 },
  emptyTitle: {
    fontFamily: font.bold,
    fontSize: 19,
    color: colors.ink,
    marginBottom: 8,
  },
  emptyBody: {
    fontFamily: font.regular,
    fontSize: 13.5,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 20,
  },
});
