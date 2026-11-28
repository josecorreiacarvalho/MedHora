import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { sincronizarLembretes } from "../../notificacoes";

const diasDaSemana = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

type Medicamento = {
  id?: string;
  nome: string;
  dosagem: string;
  horario: string;
  frequencia?: string;
  diasSelecionados?: string[];
};

export default function MedicationsScreen() {
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const [nome, setNome] = useState("");
  const [dosagem, setDosagem] = useState("");
  const [horario, setHorario] = useState("");
  const [frequencia, setFrequencia] = useState("Diariamente");
  const [diasSelecionados, setDiasSelecionados] = useState<string[]>([]);
  const alternarDia = (dia: string) => {
    setDiasSelecionados((diasAtuais) =>
      diasAtuais.includes(dia)
        ? diasAtuais.filter((item) => item !== dia)
        : [...diasAtuais, dia],
    );
  };
  const [mostrarRelogio, setMostrarRelogio] = useState(false);
  const [horaTemporaria, setHoraTemporaria] = useState(new Date());
  const [mostrarAlerta, setMostrarAlerta] = useState(false);
  const [mostrarExclusao, setMostrarExclusao] = useState(false);
  const [indiceExclusao, setIndiceExclusao] = useState<number | null>(null);
  const [mensagemAlerta, setMensagemAlerta] = useState(
    "Medicamento cadastrado com sucesso!",
  );
  const [indiceEdicao, setIndiceEdicao] = useState<number | null>(null);
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);

  useEffect(() => {
    async function carregarMedicamentos() {
      try {
        const dadosSalvos = await AsyncStorage.getItem("@medhora_medicamentos");

        if (dadosSalvos !== null) {
          setMedicamentos(JSON.parse(dadosSalvos));
        }
      } catch (erro) {
        Alert.alert(
          "Erro",
          "Não foi possível carregar os medicamentos salvos.",
        );
      }
    }

    carregarMedicamentos();
  }, []);

  return (
    <>
      <View style={styles.tela}>
        <Text style={styles.title}>💊 Meus Medicamentos</Text>
        <ScrollView
          ref={scrollRef}
          style={styles.container}
          contentContainerStyle={{ paddingBottom: 90 }}
        >
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {indiceEdicao !== null ? "Editar medicamento" : "Cadastrar medicamento"}
            </Text>
            <Text style={styles.inputLabel}>Nome do medicamento</Text>

            <TextInput
              style={styles.input}
              placeholder="Ex.: Nome do medicamento"
              placeholderTextColor="#9CA3AF"
              value={nome}
              onChangeText={setNome}
            />
            <Text style={styles.inputLabel}>Dosagem</Text>

            <TextInput
              style={styles.input}
              placeholder="Ex.: 1 comprimido, 5 ml, 20 mg"
              placeholderTextColor="#9CA3AF"
              value={dosagem}
              onChangeText={setDosagem}
            />
            <Text style={styles.inputLabel}>Horário do medicamento</Text>

            <Pressable
              style={styles.input}
              onPress={() => {
                const data = new Date();
                if (horario) {
                  const [horas, minutos] = horario.split(":").map(Number);
                  data.setHours(horas, minutos, 0, 0);
                } else {
                  data.setHours(8, 0, 0, 0);
                }
                setHoraTemporaria(data);
                setMostrarRelogio(true);
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 16, fontFamily: "Poppins_400Regular" }}>
                {horario || "⏰ Escolher horário"}
              </Text>
            </Pressable>

            <Text style={styles.inputLabel}>Frequência</Text>

            <Pressable
              style={styles.input}
              onPress={() =>
                setFrequencia(
                  frequencia === "Diariamente"
                    ? "Dias específicos"
                    : "Diariamente",
                )
              }
            >
              <Text style={{ color: "#FFFFFF", fontSize: 16, fontFamily: "Poppins_400Regular" }}>
                {frequencia}
              </Text>
            </Pressable>

            {frequencia === "Dias específicos" && (
              <View>
                {diasDaSemana.map((dia) => (
                  <Pressable
                    key={dia}
                    onPress={() => alternarDia(dia)}
                    style={styles.input}
                  >
                    <Text style={{ color: "#FFFFFF", fontFamily: "Poppins_400Regular" }}>
                      {diasSelecionados.includes(dia) ? "☑" : "☐"} {dia}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}

            <Pressable
              style={styles.saveButton}
              onPress={async () => {
                if (!nome.trim() || !dosagem.trim() || !horario.trim()) {
                  Alert.alert(
                    "Atenção",
                    "Preencha o nome, a dosagem e o horário do medicamento.",
                  );
                  return;
                }

                const horarioValido = /^([01]\d|2[0-3]):[0-5]\d$/.test(horario);

                if (!horarioValido) {
                  Alert.alert(
                    "Horário inválido",
                    "Digite um horário válido, como 08:00 ou 20:30.",
                  );
                  return;
                }

                if (
                  frequencia === "Dias específicos" &&
                  diasSelecionados.length === 0
                ) {
                  Alert.alert(
                    "Selecione um dia",
                    "Escolha pelo menos um dia da semana.",
                  );
                  return;
                }

                const medicamentoAtualizado = {
                  nome: nome.trim(),
                  dosagem: dosagem.trim(),
                  horario: horario,
                  frequencia: frequencia,
                  diasSelecionados:
                    frequencia === "Diariamente" ? [] : diasSelecionados,
                };

                const novaLista =
                  indiceEdicao !== null
                    ? medicamentos.map((medicamento, index) =>
                        index === indiceEdicao
                          ? { ...medicamentoAtualizado, id: medicamento.id }
                          : medicamento,
                      )
                    : [
                        ...medicamentos,
                        {
                          ...medicamentoAtualizado,
                          id: `${Date.now()}-${Math.random()}`,
                        },
                      ];

                try {
                  await AsyncStorage.setItem(
                    "@medhora_medicamentos",
                    JSON.stringify(novaLista),
                  );

                  setMedicamentos(novaLista);
                  try {
                    const programado = await sincronizarLembretes(novaLista);
                    if (!programado)
                      Alert.alert(
                        "Notificações",
                        "Medicamento salvo, mas o Android ainda não autorizou os lembretes.",
                      );
                  } catch {
                    Alert.alert(
                      "Notificações",
                      "Medicamento salvo, mas não foi possível programar os lembretes.",
                    );
                  }
                } catch (erro) {
                  Alert.alert("Erro", "Não foi possível salvar o medicamento.");
                  return;
                }

                setMensagemAlerta(
                  indiceEdicao !== null
                    ? "Medicamento atualizado com sucesso!"
                    : "Medicamento cadastrado com sucesso!",
                );

                setMostrarAlerta(true);

                setNome("");
                setDosagem("");
                setHorario("");
                setFrequencia("Diariamente");
                setDiasSelecionados([]);
                setIndiceEdicao(null);
              }}
            >
              <Text style={styles.saveButtonText}>
                {indiceEdicao !== null ? "💾 Salvar alterações" : "💾 Salvar medicamento"}
              </Text>
            </Pressable>

            {indiceEdicao !== null && (
              <Pressable
                style={styles.editButton}
                onPress={() => {
                  setNome("");
                  setDosagem("");
                  setHorario("");
                  setFrequencia("Diariamente");
                  setDiasSelecionados([]);
                  setIndiceEdicao(null);
                }}
              >
                <Text style={styles.editButtonText}>Cancelar edição</Text>
              </Pressable>
            )}

            <Text style={styles.description}>
              Aqui você poderá cadastrar seus medicamentos, dosagens e horários.
            </Text>
          </View>
          <View style={styles.listaCabecalho}>
            <Text style={styles.listaTitulo}>Meus medicamentos</Text>
            <View style={styles.contadorSelo}>
              <Text style={styles.contadorTexto}>
                {medicamentos.length} cadastrados
              </Text>
            </View>
          </View>

          {medicamentos
            .map((medicamento, index) => ({ medicamento, index }))
            .sort((a, b) =>
              a.medicamento.horario.localeCompare(b.medicamento.horario),
            )
            .map(({ medicamento, index }) => (
              <View
                key={medicamento.id || index}
                style={styles.medicamentoCard}
              >
                <View style={styles.medicamentoLinha}>
                  <View style={styles.medicamentoIcone}>
                    <Text style={styles.medicamentoIconeTexto}>💊</Text>
                  </View>
                  <View style={styles.medicamentoInfo}>
                    <Text style={styles.medicamentoNome} numberOfLines={2}>
                      {medicamento.nome}
                    </Text>
                    <Text style={styles.medicamentoDosagem}>
                      {medicamento.dosagem}
                    </Text>
                  </View>
                  <View style={styles.medicamentoHorarioBox}>
                    <Text style={styles.medicamentoHorario}>
                      ⏰ {medicamento.horario}
                    </Text>
                  </View>
                </View>

                <View style={styles.medicamentoDivisor} />

                <View style={styles.medicamentoRodape}>
                  <Text style={styles.medicamentoFrequencia}>
                    📅{" "}
                    {medicamento.frequencia === "Dias específicos"
                      ? (medicamento.diasSelecionados || []).join(", ") ||
                        "Dias específicos"
                      : "Todos os dias"}
                  </Text>
                  <View style={styles.medicamentoAcoes}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Editar ${medicamento.nome}`}
                      style={styles.medicamentoEditar}
                      onPress={() => {
                        setNome(medicamento.nome);
                        setDosagem(medicamento.dosagem);
                        setHorario(medicamento.horario);
                        setFrequencia(medicamento.frequencia || "Diariamente");
                        setDiasSelecionados(medicamento.diasSelecionados || []);
                        setIndiceEdicao(index);
                        scrollRef.current?.scrollTo({ y: 0, animated: true });
                      }}
                    >
                      <Text style={styles.medicamentoEditarTexto}>✏️</Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Excluir ${medicamento.nome}`}
                      style={styles.medicamentoExcluir}
                      onPress={() => {
                        setIndiceExclusao(index);
                        setMostrarExclusao(true);
                      }}
                    >
                      <Text style={styles.medicamentoExcluirTexto}>🗑️</Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ))}
        </ScrollView>
      </View>

      <Modal
        visible={mostrarAlerta}
        transparent
        animationType="fade"
        onRequestClose={() => setMostrarAlerta(false)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitulo}>💊 MedHora</Text>

            <Text style={styles.modalMensagem}>{mensagemAlerta}</Text>

            <Pressable
              style={styles.modalBotao}
              onPress={() => setMostrarAlerta(false)}
            >
              <Text style={styles.modalBotaoTexto}>Entendi</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal
        visible={mostrarRelogio}
        transparent
        animationType="fade"
        onRequestClose={() => setMostrarRelogio(false)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitulo}>⏰ Escolher horário</Text>
            <Text style={styles.relogioSubtitulo}>
              Ajuste a hora do medicamento
            </Text>

            <View style={styles.relogioLinha}>
              <View style={styles.relogioColuna}>
                <Text style={styles.relogioLegenda}>HORAS</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Aumentar horas"
                  style={styles.relogioControle}
                  onPress={() =>
                    setHoraTemporaria((anterior) => {
                      const proxima = new Date(anterior);
                      proxima.setHours((anterior.getHours() + 1) % 24);
                      return proxima;
                    })
                  }
                >
                  <Text style={styles.relogioControleTexto}>+</Text>
                </Pressable>
                <View style={styles.relogioVisor}>
                  <Text style={styles.relogioValor}>
                    {String(horaTemporaria.getHours()).padStart(2, "0")}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Diminuir horas"
                  style={styles.relogioControle}
                  onPress={() =>
                    setHoraTemporaria((anterior) => {
                      const proxima = new Date(anterior);
                      proxima.setHours((anterior.getHours() + 23) % 24);
                      return proxima;
                    })
                  }
                >
                  <Text style={styles.relogioControleTexto}>−</Text>
                </Pressable>
              </View>

              <Text style={styles.relogioDoisPontos}>:</Text>

              <View style={styles.relogioColuna}>
                <Text style={styles.relogioLegenda}>MINUTOS</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Aumentar minutos"
                  style={styles.relogioControle}
                  onPress={() =>
                    setHoraTemporaria((anterior) => {
                      const proxima = new Date(anterior);
                      proxima.setMinutes((anterior.getMinutes() + 1) % 60);
                      return proxima;
                    })
                  }
                >
                  <Text style={styles.relogioControleTexto}>+</Text>
                </Pressable>
                <View style={styles.relogioVisor}>
                  <Text style={styles.relogioValor}>
                    {String(horaTemporaria.getMinutes()).padStart(2, "0")}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Diminuir minutos"
                  style={styles.relogioControle}
                  onPress={() =>
                    setHoraTemporaria((anterior) => {
                      const proxima = new Date(anterior);
                      proxima.setMinutes((anterior.getMinutes() + 59) % 60);
                      return proxima;
                    })
                  }
                >
                  <Text style={styles.relogioControleTexto}>−</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.relogioAcoes}>
              <Pressable
                style={styles.relogioCancelar}
                onPress={() => setMostrarRelogio(false)}
              >
                <Text style={styles.relogioBotaoTexto}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={styles.relogioConfirmar}
                onPress={() => {
                  const horas = String(horaTemporaria.getHours()).padStart(
                    2,
                    "0",
                  );
                  const minutos = String(horaTemporaria.getMinutes()).padStart(
                    2,
                    "0",
                  );
                  setHorario(`${horas}:${minutos}`);
                  setMostrarRelogio(false);
                }}
              >
                <Text style={styles.relogioBotaoTexto}>Confirmar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        visible={mostrarExclusao}
        transparent
        animationType="fade"
        onRequestClose={() => setMostrarExclusao(false)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitulo}>🗑️ Excluir medicamento?</Text>

            <Text style={styles.modalMensagem}>
              Tem certeza de que deseja excluir este medicamento?
            </Text>

            <Pressable
              style={styles.modalBotao}
              onPress={() => {
                setMostrarExclusao(false);
                setIndiceExclusao(null);
              }}
            >
              <Text style={styles.modalBotaoTexto}>Cancelar</Text>
            </Pressable>
            <Pressable
              style={{
                backgroundColor: "#DC2626",
                paddingVertical: 14,
                paddingHorizontal: 25,
                borderRadius: 12,
                marginTop: 12,
              }}
              onPress={async () => {
                if (indiceExclusao === null) return;

                try {
                  const listaAtualizada = medicamentos.filter(
                    (_, index) => index !== indiceExclusao,
                  );

                  await AsyncStorage.setItem(
                    "@medhora_medicamentos",
                    JSON.stringify(listaAtualizada),
                  );

                  setMedicamentos(listaAtualizada);
                  if (indiceEdicao === indiceExclusao) {
                    setNome("");
                    setDosagem("");
                    setHorario("");
                    setFrequencia("Diariamente");
                    setDiasSelecionados([]);
                    setIndiceEdicao(null);
                  } else if (indiceEdicao !== null && indiceEdicao > indiceExclusao) {
                    setIndiceEdicao(indiceEdicao - 1);
                  }
                  try {
                    await sincronizarLembretes(listaAtualizada);
                  } catch {
                    Alert.alert(
                      "Notificações",
                      "Medicamento excluído, mas houve um problema ao atualizar os lembretes.",
                    );
                  }
                  setIndiceExclusao(null);
                  setMostrarExclusao(false);
                } catch (erro) {
                  Alert.alert(
                    "Erro",
                    "Não foi possível excluir o medicamento.",
                  );
                }
              }}
            >
              <Text style={styles.modalBotaoTexto}>Excluir medicamento</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  tela: {
    flex: 1,
    backgroundColor: "transparent",
    paddingTop: 63,
  },

  listaCabecalho: {
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    padding: 12,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 25,
    marginBottom: 15,
  },

  listaTitulo: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 20,
  },

  contadorSelo: {
    backgroundColor: "#1E3A8A",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },

  contadorTexto: {
    fontFamily: "Poppins_500Medium",
    color: "#BFDBFE",
    fontSize: 12,
  },

  medicamentoCard: {
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    borderWidth: 1,
    borderColor:"#BBF7D0",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },

  medicamentoLinha: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  medicamentoIcone: {
    width: 44,
    height: 44,
    backgroundColor: "rgba(37, 99, 235, 0.85)",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  medicamentoIconeTexto: {
    fontSize: 22,
  },

  medicamentoInfo: {
    flex: 1,
    minWidth: 0,
  },

  medicamentoNome: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 16,
  },

  medicamentoDosagem: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    fontSize: 14,
    marginTop: 4,
  },

  medicamentoHorarioBox: {
    paddingLeft: 2,
  },

  medicamentoHorario: {
    fontFamily: "Poppins_500Medium",
    color: "#FFFFFF",
    fontSize: 14,
  },

  medicamentoDivisor: {
    height: 1,
    backgroundColor: "#374151",
    marginVertical: 14,
  },

  medicamentoRodape: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  medicamentoFrequencia: {
    fontFamily: "Poppins_400Regular",
    flex: 1,
    color: "#D1D5DB",
    fontSize: 12,
    lineHeight: 18,
  },

  medicamentoAcoes: {
    flexDirection: "row",
    gap: 8,
  },

  medicamentoEditar: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: "rgba(37, 99, 235, 0.85)",
    alignItems: "center",
    justifyContent: "center",
  },

  medicamentoExcluir: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: "#45303A",
    alignItems: "center",
    justifyContent: "center",
  },

  medicamentoEditarTexto: {
    fontSize: 19,
  },

  medicamentoExcluirTexto: {
    fontSize: 19,
  },

  container: {
    fontFamily: "Poppins_600SemiBold",
  flex: 1,
  backgroundColor: "transparent",
  paddingHorizontal: 10,
  paddingTop: 12,
},

  title: {
    fontFamily: "Poppins_700Bold",
    fontSize: 26,
    color: "#1F2937",
    textAlign: "center",
    marginBottom: 12,
    paddingHorizontal: 20,
  },

  card: {
    backgroundColor: "rgba(31, 41, 55, 0.60)",
    borderWidth: 1,
    borderColor:"#BBF7D0",
    padding: 20,
    borderRadius: 15,
    marginBottom: 12,
  },

  cardTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 18,
    color: "#FFFFFF",
    marginBottom: 12,
  },

  description: {
    fontFamily: "Poppins_400Regular",
    fontSize: 15,
    color: "#CBD5E1",
    lineHeight: 23,
  },

  inputLabel: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 15,
    marginTop: 20,
    marginBottom: 8,
  },

  input: {
    fontFamily: "Poppins_400Regular",
    backgroundColor: "rgba(17, 24, 39, 0.45)",
    color: "#FFFFFF",
    fontSize: 16,
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor:"#BBF7D0",
  },

  saveButton: {
    backgroundColor: "rgba(37, 99, 235, 0.85)",
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 25,
    alignItems: "center",
  },

  saveButtonText: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 16,
  },

  listTitle: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 20,
    marginTop: 25,
    marginBottom: 15,
  },

  deleteButton: {
    marginTop: 15,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#F87171",
    alignItems: "center",
  },

  deleteButtonText: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FCA5A5",
    fontSize: 15,
  },

  editButton: {
    backgroundColor: "rgba(37, 99, 235, 0.80)",
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 15,
    alignItems: "center",
  },

  editButtonText: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 15,
  },

  modalFundo: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    paddingHorizontal: 25,
  },

  modalCard: {
    fontFamily: "Poppins_600SemiBold",
  backgroundColor: "rgba(31, 41, 55, 0.70)",
  borderRadius: 20,
  padding: 25,
  alignItems: "center",
  borderWidth: 1,
  borderColor: "#94A3B8",
},

  modalTitulo: {
    color: "#FFFFFF",
    fontSize: 22,
    marginBottom: 15,
  },

  modalMensagem: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    fontSize: 16,
    textAlign: "center",
    marginBottom: 25,
  },

  modalBotao: {
    backgroundColor: "rgba(37, 99, 235, 0.70)",
    paddingVertical: 14,
    paddingHorizontal: 35,
    borderRadius: 12,
  },

  modalBotaoTexto: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 16,
  },

  relogioSubtitulo: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    fontSize: 14,
    marginBottom: 24,
    textAlign: "center",
  },

  relogioLinha: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 28,
  },

  relogioColuna: {
    alignItems: "center",
    width: 96,
    gap: 10,
  },

  relogioLegenda: {
    fontFamily: "Poppins_600SemiBold",
    color: "#93C5FD",
    fontSize: 12,
    letterSpacing: 1,
    marginBottom: 3,
  },

  relogioControle: {
    backgroundColor: "#374151",
    width: 64,
    height: 43,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#64748B",
  },

  relogioControleTexto: {
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    fontSize: 28,
    lineHeight: 33,
  },

  relogioVisor: {
    width: 86,
    height: 78,
    borderRadius: 16,
    backgroundColor: "#2563EB",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#93C5FD",
  },

  relogioValor: {
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    fontSize: 37,
  },

  relogioDoisPontos: {
    fontFamily: "Poppins_700Bold",
    color: "#FFFFFF",
    fontSize: 35,
    marginHorizontal: 4,
    marginTop: 20,
  },

  relogioAcoes: {
    flexDirection: "row",
    width: "100%",
    gap: 10,
  },

  relogioCancelar: {
    flex: 1,
    backgroundColor: "#374151",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },

  relogioConfirmar: {
    flex: 1,
    backgroundColor: "#2563EB",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },

  relogioBotaoTexto: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 15,
  },
});
