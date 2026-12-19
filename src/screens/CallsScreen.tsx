import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from "react-native";
import { Q } from "@nozbe/watermelondb";
import {
  PhoneOutgoing,
  PhoneIncoming,
  PhoneMissed,
  Video,
  Phone,
} from "lucide-react-native";
import { messagesCol, roomsCol } from "../db";
import type { Message, Room } from "../db/models";
import { useObserved } from "../components/hooks";
import { useAuth } from "../lib/auth";
import { pullEverything } from "../lib/sync";
import { startCall, type CallType } from "../lib/calls";
import { Avatar } from "../components/Avatar";
import { colors, font } from "../theme";

type CallFilter = "all" | "missed";

// Call history is derived from the call entries in the local database
// (the caller posts one into the chat for EVERY call - web and mobile
// alike).
type CallEntry = {
  id: string;
  roomId: string;
  peerId: string;
  peerName: string;
  type: CallType;
  outgoing: boolean;
  status: string;
  duration: number | null;
  at: number;
};

function parseCall(m: Message): {
  type: CallType;
  status: string;
  duration: number | null;
} {
  try {
    const p = JSON.parse(m.body);
    return {
      type: (p.type ?? p.call) === "video" ? "video" : "voice",
      status: String(p.status ?? "completed"),
      duration: typeof p.duration === "number" ? p.duration : null,
    };
  } catch {
    return { type: "voice", status: "completed", duration: null };
  }
}

export function CallsScreen() {
  const { user } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<CallFilter>("all");

  const callsQuery = useMemo(
    () =>
      messagesCol
        .query(
          Q.where("msg_type", "call"),
          Q.sortBy("created_at", Q.desc),
          Q.take(100),
        )
        .observe(),
    [],
  );
  const roomsQuery = useMemo(() => roomsCol.query().observe(), []);
  const callMsgs = useObserved<Message>(callsQuery as any);
  const rooms = useObserved<Room>(roomsQuery as any);

  const entries = useMemo<CallEntry[]>(() => {
    const roomById = new Map<string, any>(rooms.map((r: any) => [r.id, r]));
    const out: CallEntry[] = [];
    for (const m of callMsgs as any[]) {
      const room = roomById.get(m.roomId);
      if (!room?.otherUserId) continue; // 1:1 calls only
      const info = parseCall(m);
      out.push({
        id: m.id,
        roomId: m.roomId,
        peerId: room.otherUserId,
        peerName: room.otherUserName ?? "Someone",
        type: info.type,
        outgoing: m.senderId === user?.id,
        status: info.status,
        duration: info.duration,
        at: m.createdAt.getTime(),
      });
    }
    return out;
  }, [callMsgs, rooms, user?.id]);

  const visibleEntries = useMemo(() => {
    if (filter === "all") return entries;
    return entries.filter(
      (e) =>
        !e.outgoing && (e.status === "missed" || e.status === "cancelled"),
    );
  }, [entries, filter]);

  async function onRefresh() {
    if (!user) return;
    setRefreshing(true);
    try {
      await pullEverything(user.id);
    } catch {
      /* offline - the local history stays */
    }
    setRefreshing(false);
  }

  async function redial(e: CallEntry, type: CallType) {
    const ok = await startCall(e.peerId, e.peerName, type, e.roomId);
    if (!ok) {
      Alert.alert(
        "Couldn't start the call",
        "Check the microphone/camera permission and your connection.",
      );
    }
  }

  function when(ms: number) {
    const d = new Date(ms);
    const today = new Date().toDateString() === d.toDateString();
    return today
      ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
      : d.toLocaleDateString([], { month: "short", day: "numeric" });
  }

  function statusText(e: CallEntry) {
    if (e.status === "missed") return e.outgoing ? "No answer" : "Missed";
    if (e.status === "declined") return "Declined";
    if (e.status === "cancelled") return e.outgoing ? "Cancelled" : "Missed";
    if (e.status === "failed") return "Failed";
    if (e.duration && e.duration > 0) {
      return `${Math.floor(e.duration / 60)}:${String(e.duration % 60).padStart(2, "0")}`;
    }
    return "";
  }

  return (
    <View style={styles.screen}>
      <View style={styles.chipsRow}>
        {(
          [
            { key: "all", label: "All" },
            { key: "missed", label: "Missed" },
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
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={visibleEntries}
        keyExtractor={(e) => e.id}
        contentContainerStyle={styles.list}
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
              {filter === "missed" ? "No missed calls" : "No calls yet"}
            </Text>
            <Text style={styles.emptyBody}>
              {filter === "missed"
                ? "You're all caught up on missed calls."
                : "Voice and video calls you make or receive will show up here. Start one from any one-to-one chat — tap the phone or video icon at the top."}
            </Text>
          </View>
        }
        renderItem={({ item: e }) => {
          const missed =
            !e.outgoing && (e.status === "missed" || e.status === "cancelled");
          const Icon = missed
            ? PhoneMissed
            : e.outgoing
              ? PhoneOutgoing
              : PhoneIncoming;
          const iconColor = missed ? colors.destructive : colors.greenDark;
          const st = statusText(e);
          return (
            <View style={styles.row}>
              <Avatar name={e.peerName} size={46} />
              <View style={styles.mid}>
                <Text
                  style={[styles.name, missed && styles.nameMissed]}
                  numberOfLines={1}
                >
                  {e.peerName}
                </Text>
                <View style={styles.subRow}>
                  <Icon size={13} color={iconColor} />
                  <Text style={styles.sub} numberOfLines={1}>
                    {e.type === "video" ? "Video" : "Voice"} · {when(e.at)}
                    {st ? ` · ${st}` : ""}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.callBtn}
                onPress={() => void redial(e, "voice")}
                accessibilityLabel="Call back"
                activeOpacity={0.75}
              >
                <Phone size={17} color={colors.greenDark} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.callBtn}
                onPress={() => void redial(e, "video")}
                accessibilityLabel="Video call back"
                activeOpacity={0.75}
              >
                <Video size={18} color={colors.greenDark} />
              </TouchableOpacity>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  chipsRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 8,
    paddingTop: 2,
    paddingBottom: 6,
  },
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
  list: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 112 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 22,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 9,
  },
  mid: { flex: 1, gap: 3, minWidth: 0 },
  name: { fontFamily: font.bold, fontSize: 15.5, color: colors.ink },
  nameMissed: { color: colors.destructive },
  subRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  sub: { fontFamily: font.medium, fontSize: 12.5, color: colors.muted, flexShrink: 1 },
  callBtn: {
    width: 38,
    height: 38,
    borderRadius: 999,
    backgroundColor: colors.mint,
    borderWidth: 1,
    borderColor: "rgba(0, 184, 92, 0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    alignItems: "center",
    paddingHorizontal: 36,
    paddingTop: 80,
    gap: 8,
  },
  emptyTitle: {
    fontFamily: font.bold,
    fontSize: 19,
    color: colors.ink,
    textAlign: "center",
  },
  emptyBody: {
    fontFamily: font.regular,
    fontSize: 13.5,
    color: colors.muted,
    textAlign: "center",
    lineHeight: 20,
  },
});
