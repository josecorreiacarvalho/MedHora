import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Pressable,
  Text,
  View,
} from "react-native";
import {
  definirNotificacoesAtivas,
  notificacoesAtivas,
  sincronizarLembretes,
} from "../../notificacoes";

export default function SettingsScreen() {
  const [ativas, setAtivas] = useState(true);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const valor = await notificacoesAtivas();
        setAtivas(valor);
        if (valor) await sincronizarLembretes();
      } catch {
        Alert.alert("Notificações", "Não foi possível verificar os lembretes.");
      }
    })();
  }, []);

  async function alternarNotificacoes(valor: boolean) {
    setOcupado(true);
    try {
      const autorizado = await definirNotificacoesAtivas(valor);
      setAtivas(valor);
      if (valor && !autorizado)
        Alert.alert(
          "Permissão necessária",
          "Autorize as notificações do MedHora nas configurações do Android.",
        );
    } catch {
      Alert.alert("Erro", "Não foi possível atualizar os lembretes.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.topo}>
        <Text style={styles.titulo}>⚙️ Ajustes</Text>
        <Text style={styles.subtitulo}>Informações sobre o MedHora</Text>
      </View>

      <ScrollView
        style={styles.conteudo}
        contentContainerStyle={styles.conteudoInterno}
        showsVerticalScrollIndicator={false}
      >
        {/* Card 1: notificações */}
        <View style={styles.cartaoNotificacoes}>
          <View style={styles.linhaNotificacoes}>
            <View style={styles.textoNotificacoes}>
              <Text style={styles.tituloNotificacoes}>
                🔔 Lembretes de medicamentos
              </Text>
              <Text style={styles.descricaoNotificacoes}>
                Ativar ou desativar avisos nos horários cadastrados
              </Text>
              <View style={styles.linhaEstado}>
                <View
                  style={[
                    styles.pontoEstado,
                    { backgroundColor: ativas ? "#22C55E" : "#F87171" },
                  ]}
                />
                <Text
                  style={[
                    styles.textoEstado,
                    { color: ativas ? "#86EFAC" : "#FCA5A5" },
                  ]}
                >
                  {ativas ? "Ligado" : "Desligado"}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => alternarNotificacoes(!ativas)}
              disabled={ocupado}
              accessibilityRole="switch"
              accessibilityState={{
                checked: ativas,
                disabled: ocupado,
              }}
              accessibilityLabel="Ativar ou desativar notificações"
              style={[
                styles.interruptor,
                {
                  backgroundColor: ativas ? "#166534" : "#7F1D1D",
                  borderColor: ativas ? "#4ADE80" : "#F87171",
                  opacity: ocupado ? 0.5 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.interruptorCirculo,
                  {
                    alignSelf: ativas ? "flex-end" : "flex-start",
                  },
                ]}
              >
                <Ionicons
                  name={ativas ? "checkmark" : "close"}
                  size={20}
                  color={ativas ? "#166534" : "#991B1B"}
                />
              </View>
            </Pressable>
          </View>
        </View>

        {/* Card 2: informações do aplicativo */}
        <View style={styles.cartao}>
          <View style={styles.iconeFundo}>
            <Ionicons name="medical-outline" size={36} color="#93C5FD" />
          </View>
          <Text style={styles.nomeApp}>MedHora</Text>
          <Text style={styles.descricao}>
            Seu companheiro para lembrar dos medicamentos
          </Text>
          <View style={styles.versaoFundo}>
            <Text style={styles.versao}>Versão 2.1</Text>
          </View>
        </View>

        {/* Card 3: desenvolvimento */}
        <View style={styles.cartaoDesenvolvimento}>
          <View style={styles.dadosDesenvolvedor}>
            <Text style={styles.secao}>Desenvolvido por</Text>

            <Text style={styles.creditos}>José C Carvalho</Text>

            <Image
              source={require("../../assets/images/rubrica-dark.png")}
              style={styles.rubrica}
              resizeMode="contain"
            />
          </View>

          <Image
            source={require("../../assets/images/foto-jose.png")}
            style={styles.foto}
            resizeMode="cover"
          />
        </View>
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },

  topo: {
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },

  titulo: {
    fontFamily: "Poppins_700Bold",
    fontSize: 28,
    color: "#1F2937",
    textAlign: "center",
  },

  subtitulo: {
    fontFamily: "Poppins_400Regular",
    color: "#1F2937",
    fontSize: 15,
    textAlign: "center",
    marginTop: 8,
  },

  conteudo: {
    flex: 1,
  },

  conteudoInterno: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 90,
  },

  cartaoNotificacoes: {
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 18,
    padding: 20,
    marginBottom: 14,
  },

  linhaNotificacoes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  textoNotificacoes: {
    flex: 1,
  },

  tituloNotificacoes: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 16,
  },

  descricaoNotificacoes: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    fontSize: 13,
    marginTop: 7,
    lineHeight: 19,
  },

  linhaEstado: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 11,
  },

  pontoEstado: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },

  textoEstado: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
  },

  interruptor: {
    width: 66,
    height: 34,
    borderRadius: 20,
    borderWidth: 1,
    padding: 3,
    justifyContent: "center",
  },

  interruptorCirculo: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },

  cartao: {
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 18,
    padding: 22,
    alignItems: "center",
    marginBottom: 14,
  },

  iconeFundo: {
    backgroundColor: "rgba(30, 58, 138, 0.70)",
    width: 72,
    height: 72,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  nomeApp: {
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    fontSize: 26,
  },

  descricao: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 8,
  },

  versaoFundo: {
    backgroundColor: "rgba(17, 24, 39, 0.45)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    marginTop: 16,
  },

  versao: {
    fontFamily: "Poppins_600SemiBold",
    color: "#D1D5DB",
    fontSize: 13,
  },

  cartaoDesenvolvimento: {
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 18,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },

  dadosDesenvolvedor: {
    flex: 1,
    alignItems: "flex-start",
  },

  secao: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    fontSize: 12,
    marginBottom: 8,
  },

  foto: {
    width: 90,
    height: 120,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },

  creditos: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 16,
    textAlign: "center",
  },

  rubrica: {
    width: 90,
    height: 70,
    marginTop: 7,
    alignSelf: "center",
  },
});
