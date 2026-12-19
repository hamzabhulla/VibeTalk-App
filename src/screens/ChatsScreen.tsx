import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  RefreshControl,
} from "react-native";
import { Q } from "@nozbe/watermelondb";
import { Lock, Search, X } from "lucide-react-native";
import { roomsCol } from "../db";
import type { Room } from "../db/models";
import { Avatar } from "../components/Avatar";
import { useObserved, formatListTime } from "../components/hooks";
import { useAuth } from "../lib/auth";
import { pullEverything, pushPending } from "../lib/sync";
import { colors, font } from "../theme";

type ChatFilter = "all" | "unread" | "groups" | "e2ee";

const FILTERS: { key: ChatFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "groups", label: "Groups" },
  { key: "e2ee", label: "Encrypted" },
];

export function ChatsScreen({ navigation }: any) {
  const { user } = useAuth();
  const query = useMemo(
    () => roomsCol.query(Q.sortBy("last_message_at", Q.desc)).observe(),
    [],
  );
  const rooms = useObserved<Room>(query as any);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ChatFilter>("all");

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (filter === "unread" && !(r.unreadCount > 0)) return false;
      if (filter === "groups" && !r.isGroup) return false;
      if (filter === "e2ee" && !r.isE2ee) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        (r.lastMessageBody ?? "").toLowerCase().includes(q)
      );
    });
  }, [rooms, search, filter]);

  // Pull-to-refresh: flush the outbox, then fetch anything missed.
  async function onRefresh() {
    if (!user) return;
    setRefreshing(true);
    try {
      await pushPending(user.id);
      await pullEverything(user.id);
    } catch {
      /* offline - local data stays as is */
    }
    setRefreshing(false);
  }

  const isFiltered = search.trim().length > 0 || filter !== "all";

  return (
    <View style={styles.screen}>
      <View style={styles.topControls}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {FILTERS.map((f) => {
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
        </ScrollView>

        <View style={styles.searchWrap}>
          <Search size={17} color={colors.placeholder} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder={`Search chats (${rooms.length})`}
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
        data={filteredRooms}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.green}
            colors={[colors.green]}
            progressBackgroundColor={colors.surface}
          />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {isFiltered ? "No matching chats" : "No chats yet"}
            </Text>
            <Text style={styles.emptyBody}>
              {isFiltered
                ? "Try clearing your search or switching back to All."
                : "Start a conversation from the People tab — it will live here, on this device, even without internet."}
            </Text>
          </View>
        }
        renderItem={({ item: room }) => {
          const mine = room.lastSenderId === user?.id;
          return (
            <TouchableOpacity
              style={styles.row}
              activeOpacity={0.72}
              onPress={() =>
                navigation.navigate("Chat", {
                  roomId: room.id,
                  title: room.title,
                })
              }
            >
              <Avatar name={room.title} size={52} />
              <View style={styles.rowMain}>
                <View style={styles.rowTop}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {room.title}
                    </Text>
                    {room.isE2ee && (
                      <Lock size={12} color={colors.greenDark} strokeWidth={2.4} />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.time,
                      room.unreadCount > 0 && styles.timeUnread,
                    ]}
                  >
                    {formatListTime(room.lastMessageAt)}
                  </Text>
                </View>
                <View style={styles.rowBottom}>
                  <Text
                    style={[
                      styles.preview,
                      room.unreadCount > 0 && styles.previewUnread,
                    ]}
                    numberOfLines={1}
                  >
                    {room.lastMessageBody
                      ? `${mine ? "You: " : ""}${room.lastMessageBody}`
                      : "Say hello 👋"}
                  </Text>
                  {room.unreadCount > 0 && (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {room.unreadCount > 99 ? "99+" : room.unreadCount}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  topControls: { gap: 10, paddingBottom: 6 },
  chipsRow: { paddingHorizontal: 16, gap: 8, paddingTop: 2 },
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
  chipText: {
    fontFamily: font.bold,
    fontSize: 13.5,
    color: colors.ink,
  },
  chipTextActive: {
    color: colors.chipActiveText,
  },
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
  searchInput: {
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
    paddingVertical: 12,
    marginBottom: 9,
  },
  rowMain: { flex: 1, minWidth: 0 },
  rowTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontFamily: font.bold,
    fontSize: 15.5,
    color: colors.ink,
    flexShrink: 1,
  },
  time: { fontFamily: font.medium, fontSize: 11.5, color: colors.timeMuted },
  timeUnread: { color: colors.greenDark, fontFamily: font.bold },
  rowBottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 3,
  },
  preview: {
    fontFamily: font.medium,
    fontSize: 13.5,
    color: colors.muted,
    flex: 1,
  },
  previewUnread: { color: colors.foreground, fontFamily: font.semibold },
  badge: {
    backgroundColor: colors.green,
    borderRadius: 999,
    minWidth: 21,
    height: 21,
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    color: colors.badgeText,
    fontFamily: font.extrabold,
    fontSize: 11,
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
