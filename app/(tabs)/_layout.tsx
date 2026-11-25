import { Tabs } from "expo-router";
import { ImageBackground, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ACTIVE = "#BBF7D0";
const INACTIVE = "#7DD3FC";
export const unstable_settings = {
  initialRouteName: "index",
};

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  return (
    <ImageBackground
      source={require("../../assets/images/medhora-fundo.png")}
      style={styles.background}
      resizeMode="cover"
    >
      <StatusBar hidden />

      <Tabs
        screenOptions={{
          headerShown: false,

          sceneStyle: {
            backgroundColor: "transparent",
          },

          tabBarActiveTintColor: ACTIVE,
          tabBarInactiveTintColor: INACTIVE,

          tabBarStyle: [
            styles.tabBar,
            {
              marginBottom: 3,
            },
          ],

          tabBarLabelStyle: {
            fontFamily: "Poppins_500Medium",
            fontSize: 10,
            marginBottom: 2,
          },

          tabBarIconStyle: {
            marginTop: 2,
          },

          tabBarItemStyle: {
            paddingTop: 4,
            paddingBottom: 4,
          },

          tabBarHideOnKeyboard: true,
        }}
      >
        <Tabs.Screen
          name="medications"
          options={{
            title: "Remédios",
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name="medical-outline"
                color={focused ? ACTIVE : INACTIVE}
                size={22}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="calendar"
          options={{
            title: "Calendário",
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name="calendar-outline"
                color={focused ? ACTIVE : INACTIVE}
                size={22}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="index"
          options={{
            title: "Início",
            tabBarIcon: ({ focused }) => (
              <View
                style={[
                  styles.homeButton,
                  {
                    backgroundColor: focused
                      ? ACTIVE
                      : "rgba(125, 211, 252, 0.15)",
                  },
                ]}
              >
                <Ionicons
                  name="pulse-outline"
                  size={26}
                  color={focused ? "#1F2937" : INACTIVE}
                />
              </View>
            ),
          }}
        />

        <Tabs.Screen
          name="history"
          options={{
            title: "Histórico",
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name="time-outline"
                color={focused ? ACTIVE : INACTIVE}
                size={22}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="settings"
          options={{
            title: "Ajustes",
            tabBarIcon: ({ focused }) => (
              <Ionicons
                name="settings-outline"
                color={focused ? ACTIVE : INACTIVE}
                size={22}
              />
            ),
          }}
        />
      </Tabs>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },

  tabBar: {
  position: "relative",

  marginHorizontal: 10,
  marginTop: 0,

  height: 62,
  paddingTop: 2,
  paddingBottom: 5,

  backgroundColor: "rgba(31, 41, 55, 0.70)",

  borderRadius: 20,
  borderWidth: 1,
  borderTopWidth: 1,
  borderColor: "rgba(125, 211, 252, 0.30)",

  elevation: 0,
  shadowOpacity: 0,
},

  homeButton: {
    width: 38,
    height: 38,
    borderRadius: 19,

    alignItems: "center",
    justifyContent: "center",

    marginTop: -8,

    borderWidth: 1,
    borderColor: "rgba(187, 247, 208, 0.50)",
  },
});
