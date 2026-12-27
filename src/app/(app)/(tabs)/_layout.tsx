import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";
import { FixFlowPalette } from "@/constants/theme";
import { useAuth } from "@/providers/auth-provider";

export default function RoleTabsLayout() {
  const { profile } = useAuth();
  const role = profile?.role ?? "reporter";

  const isReporter = role === "reporter";
  const isAdmin = role === "admin";
  const isTechnician = role === "technician";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: FixFlowPalette.charcoal,
        tabBarInactiveTintColor: FixFlowPalette.charcoalSubtle,
        tabBarStyle: {
          backgroundColor: FixFlowPalette.white,
          borderTopColor: FixFlowPalette.lightGrey,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => (
            <SymbolView
              name={{ ios: "house.fill", android: "home", web: "home" }}
              tintColor={color}
              size={size}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="report"
        options={{
          title: "Report",
          href: isReporter ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <SymbolView
              name={{
                ios: "plus.circle.fill",
                android: "add_circle",
                web: "add_circle",
              }}
              tintColor={color}
              size={size}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="complaints"
        options={{
          title: isAdmin ? "Complaints" : "My Issues",
          href: isReporter || isAdmin ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <SymbolView
              name={{ ios: "list.bullet.rectangle", android: "list_alt", web: "list_alt" }}
              tintColor={color}
              size={size}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="tasks"
        options={{
          title: "Tasks",
          href: isTechnician ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <SymbolView
              name={{
                ios: "wrench.and.screwdriver.fill",
                android: "assignment",
                web: "assignment",
              }}
              tintColor={color}
              size={size}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="members"
        options={{
          title: "Members",
          href: isAdmin ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <SymbolView
              name={{ ios: "person.3.fill", android: "group", web: "group" }}
              tintColor={color}
              size={size}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="notifications"
        options={{
          title: "Alerts",
          tabBarIcon: ({ color, size }) => (
            <SymbolView
              name={{
                ios: "bell.fill",
                android: "notifications",
                web: "notifications",
              }}
              tintColor={color}
              size={size}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => (
            <SymbolView
              name={{ ios: "person.crop.circle", android: "person", web: "person" }}
              tintColor={color}
              size={size}
            />
          ),
        }}
      />
    </Tabs>
  );
}
