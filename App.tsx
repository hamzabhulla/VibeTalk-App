import React, { useMemo } from "react";
import {
  View,
  Image,
  StyleSheet,
  TouchableOpacity,
  Text,
  StatusBar,
  Platform,
} from "react-native";
import { DarkTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from "@react-navigation/bottom-tabs";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  MessageCircle,
  Users,
  Phone,
  CircleUserRound,
} from "lucide-react-native";
import { AuthProvider, useAuth } from "./src/lib/auth";
import "./src/lib/media"; // registers the media uploader with the sync engine
import "./src/lib/e2ee"; // registers the E2EE hooks with the sync engine
import { roomsCol } from "./src/db";
import type { Room } from "./src/db/models";
import { useObserved } from "./src/components/hooks";
import { LoginScreen } from "./src/screens/LoginScreen";
import { RegisterScreen } from "./src/screens/RegisterScreen";
import { ChatsScreen } from "./src/screens/ChatsScreen";
import { ChatScreen } from "./src/screens/ChatScreen";
import { PeopleScreen } from "./src/screens/PeopleScreen";
import { CallsScreen } from "./src/screens/CallsScreen";
import { YouScreen } from "./src/screens/YouScreen";
import { ScreenHead } from "./src/components/ScreenHead";
import { CallOverlay } from "./src/components/CallOverlay";
import { CrashGuard } from "./src/components/CrashGuard";
import { ChatHeader } from "./src/components/ChatHeader";
import { colors, font } from "./src/theme";

const AuthStack = createNativeStackNavigator();
const ChatsStack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const NavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.surface,
    text: colors.ink,
    border: colors.line,
    primary: colors.green,
    notification: colors.green,
  },
};

function ChatsStackNavigator() {
  return (
    <ChatsStack.Navigator
      screenOptions={{ contentStyle: { backgroundColor: colors.bg } }}
    >
      <ChatsStack.Screen
        name="Chats"
        component={ChatsScreen}
        options={{ header: () => <ScreenHead title="Chats" /> }}
      />
      <ChatsStack.Screen
        name="Chat"
        component={ChatScreen}
        options={{
          header: ({ route, navigation }: any) => (
            <ChatHeader route={route} navigation={navigation} />
          ),
        }}
      />
    </ChatsStack.Navigator>
  );
}

const TAB_DEFS = [
  { name: "ChatsTab", label: "Chats", Icon: MessageCircle },
  { name: "People", label: "People", Icon: Users },
  { name: "Calls", label: "Calls", Icon: Phone },
  { name: "You", label: "You", Icon: CircleUserRound },
];

// Floating pill tab bar. No blur shader, so labels stay sharp.
function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const roomsQuery = useMemo(() => roomsCol.query().observe(), []);
  const rooms = useObserved<Room>(roomsQuery as any);
  const totalUnread = useMemo(
    () => rooms.reduce((sum, r) => sum + (r.unreadCount > 0 ? r.unreadCount : 0), 0),
    [rooms],
  );

  // Hide the floating tab bar inside an active conversation so the
  // composer has full bottom clearance and no overlapping chrome.
  const activeRoute = state.routes[state.index];
  const nestedState = (activeRoute as any)?.state;
  if (
    activeRoute?.name === "ChatsTab" &&
    nestedState &&
    typeof nestedState.index === "number" &&
    nestedState.routes?.[nestedState.index]?.name === "Chat"
  ) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabBarWrap,
        { bottom: Math.max(insets.bottom, 12) },
      ]}
    >
      <View style={styles.tabBar}>
        {state.routes.map((route, i) => {
          const def = TAB_DEFS.find((d) => d.name === route.name) ?? TAB_DEFS[i];
          const active = state.index === i;
          const Icon = def.Icon;
          const badge = route.name === "ChatsTab" ? totalUnread : 0;
          return (
            <TouchableOpacity
              key={route.key}
              style={[styles.tabItem, active && styles.tabItemActive]}
              onPress={() => {
                // Standard tabPress flow so a tab can reset/scroll-to-top and
                // listeners can veto it.
                const event = navigation.emit({
                  type: "tabPress",
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!active && !event.defaultPrevented) {
                  navigation.navigate(route.name);
                }
              }}
              activeOpacity={0.78}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={def.label}
            >
              <View style={styles.iconWrap}>
                <Icon
                  size={20}
                  color={active ? colors.tabActiveFg : colors.navIdle}
                  strokeWidth={active ? 2.4 : 1.9}
                />
                {badge > 0 && (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>
                      {badge > 99 ? "99+" : badge}
                    </Text>
                  </View>
                )}
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  { color: active ? colors.tabActiveFg : colors.navIdle },
                ]}
                numberOfLines={1}
              >
                {def.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function MainTabs() {
  return (
    <Tabs.Navigator
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="ChatsTab"
        component={ChatsStackNavigator}
        options={{ headerShown: false }}
      />
      <Tabs.Screen
        name="People"
        component={PeopleScreen}
        options={{ header: () => <ScreenHead title="People" /> }}
      />
      <Tabs.Screen
        name="Calls"
        component={CallsScreen}
        options={{ header: () => <ScreenHead title="Calls" /> }}
      />
      <Tabs.Screen
        name="You"
        component={YouScreen}
        options={{ header: () => <ScreenHead title="You" /> }}
      />
    </Tabs.Navigator>
  );
}

function Root() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <View style={styles.splash}>
        <Image
          source={require("./assets/logo-mark.png")}
          style={styles.splashLogo}
          resizeMode="contain"
        />
      </View>
    );
  }
  return (
    <NavigationContainer theme={NavTheme}>
      {user ? (
        <>
          <MainTabs />
          <CallOverlay />
        </>
      ) : (
        <AuthStack.Navigator
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar
        barStyle="light-content"
        backgroundColor={colors.bg}
        translucent={false}
      />
      <CrashGuard>
        <AuthProvider>
          <Root />
        </AuthProvider>
      </CrashGuard>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
  },
  splashLogo: { width: 108, height: 108 },
  tabBarWrap: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "center",
  },
  tabBar: {
    flexDirection: "row",
    width: "100%",
    maxWidth: 460,
    backgroundColor: colors.surfaceGlass,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 4,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.45,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 10 },
      },
      android: {
        elevation: 14,
      },
    }),
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingVertical: 8,
    borderRadius: 999,
  },
  tabItemActive: {
    backgroundColor: colors.tabActiveBg,
  },
  iconWrap: {
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },
  tabBadge: {
    position: "absolute",
    top: -5,
    right: -11,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: 999,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: colors.surface,
  },
  tabBadgeText: {
    color: colors.badgeText,
    fontFamily: font.extrabold,
    fontSize: 9.5,
    lineHeight: 11,
  },
  tabLabel: {
    fontFamily: font.bold,
    fontSize: 10.5,
    letterSpacing: 0.1,
  },
});
