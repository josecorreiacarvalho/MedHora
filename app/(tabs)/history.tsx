import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type DiaHistorico = { data: string; medicamentos: string[] };
type MedicamentoSalvo = {
  id?: string;
  nome: string;
  dosagem: string;
  horario: string;
};

function detalharRegistro(registro: string) {
  if (registro.startsWith("[")) {
    try {
      const dados = JSON.parse(registro);
      if (Array.isArray(dados) && dados.length >= 3) {
        return {
          nome: String(dados[0]),
          dosagem: String(dados[1]),
          horario: String(dados[2]),
        };
      }
    } catch {
      // Registros antigos podem ter outro formato.
    }
  }
  return { nome: registro, dosagem: "", horario: "" };
}

export default function HistoryScreen() {
  const [historicoCompleto, setHistoricoCompleto] = useState<DiaHistorico[]>(
    [],
  );
  const [dataParaExcluir, setDataParaExcluir] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  const [alturaLista, setAlturaLista] = useState(0);

  const excluirHistorico = async (data: string) => {
    if (excluindo) return;
    setExcluindo(true);
    try {
      await AsyncStorage.removeItem(`@medhora_tomados_${data}`);
      setHistoricoCompleto((anterior) =>
        anterior.filter((dia) => dia.data !== data),
      );
      setDataParaExcluir(null);
    } catch {
      Alert.alert("Erro", "Não foi possível excluir o histórico.");
    } finally {
      setExcluindo(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      const carregarRegistros = async () => {
        try {
          const chaves = await AsyncStorage.getAllKeys();
          const medicamentosSalvos = await AsyncStorage.getItem(
            "@medhora_medicamentos",
          );
          const medicamentosCadastrados: MedicamentoSalvo[] = medicamentosSalvos
            ? JSON.parse(medicamentosSalvos)
            : [];

          const datas = chaves
            .filter((chave) => chave.startsWith("@medhora_tomados_"))
            .map((chave) => chave.replace("@medhora_tomados_", ""))
            .sort()
            .reverse();
          const chavesHistorico = datas.map(
            (data) => `@medhora_tomados_${data}`,
          );
          const dadosHistorico = await AsyncStorage.multiGet(chavesHistorico);
          const historicoOrganizado: DiaHistorico[] = dadosHistorico.map(
            ([chave, valor]) => ({
              data: chave.replace("@medhora_tomados_", ""),
              medicamentos: valor
                ? (JSON.parse(valor) as string[]).map((id) => {
                    const medicamento = medicamentosCadastrados.find(
                      (item) => item.id === id,
                    );
                    return medicamento
                      ? JSON.stringify([
                          medicamento.nome,
                          medicamento.dosagem,
                          medicamento.horario,
                        ])
                      : id;
                  })
                : [],
            }),
          );
          if (ativo) setHistoricoCompleto(historicoOrganizado);
        } catch {
          if (ativo)
            Alert.alert("Erro", "Não foi possível carregar o histórico.");
        }
      };
      carregarRegistros();
      return () => {
        ativo = false;
      };
    }, []),
  );

  const diasComRegistros = historicoCompleto.filter(
    (dia) => dia.medicamentos.length > 0,
  );

  return (
    <View style={styles.container}>
      <View style={styles.topo}>
        <Text style={styles.title}>📋 Histórico</Text>
        <Text style={styles.subtitle}>Acompanhe seus medicamentos tomados</Text>
      </View>

      <ScrollView
        style={styles.lista}
        onLayout={(event) => setAlturaLista(event.nativeEvent.layout.height)}
        contentContainerStyle={styles.listaConteudo}
        showsVerticalScrollIndicator={false}
      >
        {diasComRegistros.length === 0 ? (
          <Text style={styles.vazio}>
            Nenhum medicamento registrado no histórico.
          </Text>
        ) : (
          diasComRegistros.map((dia) => (
            <View
              key={dia.data}
              style={[
                styles.card,
                { minHeight: Math.max(0, alturaLista - 20) },
              ]}
            >
              <View style={styles.cabecalhoDia}>
                <View style={styles.dataGrupo}>
                  <Text style={styles.iconeData}>▦</Text>
                  <Text style={styles.dataTexto}>
                    {dia.data.split("-").reverse().join("/")}
                  </Text>
                </View>
                <View style={styles.contador}>
                  <Text style={styles.contadorTexto}>
                    {dia.medicamentos.length}{" "}
                    {dia.medicamentos.length === 1 ? "tomado" : "tomados"}
                  </Text>
                </View>
              </View>

              <View style={styles.separador} />

              {dia.medicamentos.map((registro, index) => {
                const medicamento = detalharRegistro(registro);
                return (
                  <View
                    key={`${registro}-${index}`}
                    style={styles.linhaMedicamento}
                  >
                    <View style={styles.iconeTomado}>
                      <Text style={styles.check}>✓</Text>
                    </View>
                    <View style={styles.detalhes}>
                      <Text style={styles.nome}>{medicamento.nome}</Text>
                      {medicamento.dosagem ? (
                        <Text style={styles.dosagem}>
                          {medicamento.dosagem}
                        </Text>
                      ) : null}
                    </View>
                    {medicamento.horario ? (
                      <Text style={styles.horario}>{medicamento.horario}</Text>
                    ) : null}
                  </View>
                );
              })}

              <View style={styles.separador} />
              <Pressable
                style={styles.excluirDia}
                onPress={() => setDataParaExcluir(dia.data)}
                accessibilityRole="button"
                accessibilityLabel={`Excluir histórico do dia ${dia.data.split("-").reverse().join("/")}`}
              >
                <Text style={styles.excluirTexto}>🗑️ Excluir este dia</Text>
              </Pressable>
            </View>
          ))
        )}
        <View style={styles.espacoFinal} />
      </ScrollView>

      <Modal
        transparent
        visible={dataParaExcluir !== null}
        animationType="fade"
        onRequestClose={() => setDataParaExcluir(null)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitulo}>🗑️ Excluir histórico</Text>
            <Text style={styles.modalMensagem}>
              Deseja apagar os registros deste dia?
            </Text>
            <View style={styles.modalAcoes}>
              <Pressable
                disabled={excluindo}
                onPress={() => setDataParaExcluir(null)}
                style={styles.botaoCancelar}
              >
                <Text style={styles.cancelarTexto}>CANCELAR</Text>
              </Pressable>
              <Pressable
                disabled={excluindo}
                onPress={() => {
                  if (dataParaExcluir !== null)
                    excluirHistorico(dataParaExcluir);
                }}
                style={styles.botaoExcluir}
              >
                <Text style={styles.confirmarTexto}>
                  {excluindo ? "EXCLUINDO..." : "EXCLUIR"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  topo: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 12,
  },

  title: {
    fontFamily: "Poppins_700Bold",
    color: "#1F2937",
    fontSize: 28,
    textAlign: "center",
  },

  subtitle: {
    fontFamily: "Poppins_400Regular",
    color: "#1F2937",
    fontSize: 15,
    textAlign: "center",
    marginTop: 8,
  },

  lista: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 10,
    marginBottom: 8,
  },

  listaConteudo: {
    paddingTop: 12,
    paddingBottom: 8,
  },

  espacoFinal: {
    height: 0,
  },

  vazio: {
    fontFamily: "Poppins_400Regular",
    color: "#E2E8F0",
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    borderRadius: 14,
    padding: 20,
    fontSize: 16,
    marginTop: 15,
    textAlign: "center",
  },

  card: {
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },

  cabecalhoDia: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },

  dataGrupo: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 1,
  },

  iconeData: {
    color: "#93C5FD",
    fontSize: 24,
    marginRight: 8,
  },

  dataTexto: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 17,
  },

  contador: {
    backgroundColor: "rgba(20, 83, 45, 0.65)",
    borderRadius: 30,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },

  contadorTexto: {
    fontFamily: "Poppins_600SemiBold",
    color: "#BBF7D0",
    fontSize: 12,
  },

  separador: {
    height: 1,
    backgroundColor: "#BBF7D0",
    marginVertical: 14,
  },

  linhaMedicamento: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 7,
    gap: 12,
  },

  iconeTomado: {
    backgroundColor: "rgba(20, 83, 45, 0.65)",
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },

  check: {
    color: "#4ADE80",
    fontSize: 24,
    fontWeight: "bold",
  },
  detalhes: {
    flex: 1,
    gap: 4,
  },
  nome: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 16,
  },
  dosagem: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    fontSize: 13,
  },
  horario: {
    fontFamily: "Poppins_500Medium",
    color: "#93C5FD",
    fontSize: 15,
  },
  excluirDia: {
    alignSelf: "flex-end",
    marginTop: "auto",
    paddingVertical: 6,
    paddingLeft: 12,
  },
  excluirTexto: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FCA5A5",
    fontSize: 14,
  },
  modalFundo: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 25,
  },
  modalCard: {
    backgroundColor: "#1F2937",
    padding: 24,
    borderRadius: 16,
  },
  modalTitulo: {
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    fontSize: 20,
  },
  modalMensagem: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    marginTop: 15,
    fontSize: 16,
  },
  modalAcoes: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 25,
    gap: 12,
  },
  botaoCancelar: {
    padding: 10,
  },
  botaoExcluir: {
    padding: 10,
  },
  cancelarTexto: {
    fontFamily: "Poppins_600SemiBold",
    color: "#93C5FD",
  },
  confirmarTexto: {
    fontFamily: "Poppins_600SemiBold",
    color: "#F87171",
  },
});
