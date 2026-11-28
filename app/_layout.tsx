import AsyncStorage from "@react-native-async-storage/async-storage";
import { Stack } from "expo-router";
import { useEffect } from "react";

import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
} from "@expo-google-fonts/poppins";

import { sincronizarLembretes } from "../notificacoes";

const CHAVE_MIGRACAO = "@medhora_notificacoes_migracao_v2";

let migracaoEmAndamento = false;

async function migrarNotificacoes() {
  if (migracaoEmAndamento) return;

  migracaoEmAndamento = true;

  try {
    const migrado = await AsyncStorage.getItem(CHAVE_MIGRACAO);

    if (migrado === "true") return;

    const sucesso = await sincronizarLembretes();

    if (sucesso) {
      await AsyncStorage.setItem(CHAVE_MIGRACAO, "true");

      console.log("MedHora: notificações atualizadas com sucesso.");
    }
  } catch (erro) {
    console.error("MedHora: erro ao atualizar notificações:", erro);
  } finally {
    migracaoEmAndamento = false;
  }
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  useEffect(() => {
    migrarNotificacoes();
  }, []);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
      }}
    />
  );
}