import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

type Medicamento = {
  id?: string;
  nome: string;
  dosagem: string;
  horario: string;
  frequencia?: string;
  diasSelecionados?: string[];
};

type Registro = string;

const DIAS = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];
const ABREVIADOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function chaveData(data: Date) {
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
}

function estaProgramado(medicamento: Medicamento, data: Date) {
  return (
    medicamento.frequencia !== "Dias específicos" ||
    (medicamento.diasSelecionados || []).includes(DIAS[data.getDay()])
  );
}

function foiTomado(medicamento: Medicamento, registros: Registro[]) {
  const formatoAntigo = JSON.stringify([
    medicamento.nome,
    medicamento.dosagem,
    medicamento.horario,
  ]);
  return (
    registros.includes(formatoAntigo) ||
    (!!medicamento.id && registros.includes(medicamento.id))
  );
}

export default function Calendar() {
  const [mesVisualizado, setMesVisualizado] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [diaSelecionado, setDiaSelecionado] = useState<number | null>(
    new Date().getDate(),
  );
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [registrosPorData, setRegistrosPorData] = useState<
    Record<string, Registro[]>
  >({});
  const [carregando, setCarregando] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      const carregar = async () => {
        setCarregando(true);
        try {
          const [dadosMedicamentos, chaves] = await Promise.all([
            AsyncStorage.getItem("@medhora_medicamentos"),
            AsyncStorage.getAllKeys(),
          ]);
          const chavesHistorico = chaves.filter((chave) =>
            chave.startsWith("@medhora_tomados_"),
          );
          const valores = chavesHistorico.length
            ? await AsyncStorage.multiGet(chavesHistorico)
            : [];
          const mapa: Record<string, Registro[]> = {};
          for (const [chave, valor] of valores) {
            try {
              const parsed = valor ? JSON.parse(valor) : [];
              mapa[chave.replace("@medhora_tomados_", "")] = Array.isArray(
                parsed,
              )
                ? parsed
                : [];
            } catch {
              mapa[chave.replace("@medhora_tomados_", "")] = [];
            }
          }
          if (ativo) {
            const parsed = dadosMedicamentos
              ? JSON.parse(dadosMedicamentos)
              : [];
            setMedicamentos(Array.isArray(parsed) ? parsed : []);
            setRegistrosPorData(mapa);
          }
        } catch (erro) {
          console.log("Erro ao carregar calendário:", erro);
        } finally {
          if (ativo) setCarregando(false);
        }
      };
      carregar();
      return () => {
        ativo = false;
      };
    }, []),
  );

  const ano = mesVisualizado.getFullYear();
  const mes = mesVisualizado.getMonth();
  const quantidadeDias = new Date(ano, mes + 1, 0).getDate();
  const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
  const dias = Array.from(
    { length: primeiroDiaSemana + quantidadeDias },
    (_, indice) =>
      indice < primeiroDiaSemana ? null : indice - primeiroDiaSemana + 1,
  );
  const nomeMes = mesVisualizado.toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
  const hoje = new Date();
  const chaveHoje = chaveData(hoje);

  const mudarMes = (deslocamento: number) => {
    setMesVisualizado(new Date(ano, mes + deslocamento, 1));
    setDiaSelecionado(null);
  };

  const irParaHoje = () => {
    const agora = new Date();
    setMesVisualizado(new Date(agora.getFullYear(), agora.getMonth(), 1));
    setDiaSelecionado(agora.getDate());
  };

  const dataSelecionada =
    diaSelecionado === null ? null : new Date(ano, mes, diaSelecionado);
  const chaveSelecionada = dataSelecionada ? chaveData(dataSelecionada) : null;
  const registrosSelecionados = chaveSelecionada
    ? registrosPorData[chaveSelecionada] || []
    : [];
  const programados = dataSelecionada
    ? medicamentos
        .filter((medicamento) => estaProgramado(medicamento, dataSelecionada))
        .sort((a, b) => a.horario.localeCompare(b.horario))
    : [];
  const tomadosProgramados = programados.filter((medicamento) =>
    foiTomado(medicamento, registrosSelecionados),
  ).length;
  const registrosAvulsos = registrosSelecionados.filter(
    (registro) =>
      !programados.some(
        (medicamento) =>
          registro === medicamento.id ||
          registro ===
            JSON.stringify([
              medicamento.nome,
              medicamento.dosagem,
              medicamento.horario,
            ]),
      ),
  );

  const statusDia = (dia: number) => {
    const data = new Date(ano, mes, dia);
    const chave = chaveData(data);
    const lista = medicamentos.filter((medicamento) =>
      estaProgramado(medicamento, data),
    );
    const registros = registrosPorData[chave] || [];
    const tomadas = lista.filter((medicamento) =>
      foiTomado(medicamento, registros),
    ).length;
    if (lista.length === 0) return registros.length ? "#22C55E" : "transparent";
    if (tomadas === lista.length) return "#22C55E";
    if (chave > chaveHoje) return "#60A5FA";
    return "#F59E0B";
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>📅 Calendário</Text>
      <Text style={styles.subtitle}>
        Acompanhe seus medicamentos dia a dia.
      </Text>

      <View style={styles.calendarioCard}>
        <View style={styles.cabecalhoMes}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mês anterior"
            onPress={() => mudarMes(-1)}
            style={styles.seta}
          >
            <Text style={styles.setaTexto}>❮</Text>
          </Pressable>
          <Text style={styles.mesTexto}>
            {nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Próximo mês"
            onPress={() => mudarMes(1)}
            style={styles.seta}
          >
            <Text style={styles.setaTexto}>❯</Text>
          </Pressable>
        </View>

        <View style={styles.grade}>
          {ABREVIADOS.map((dia) => (
            <View key={dia} style={styles.celula}>
              <Text style={styles.diaSemana}>{dia}</Text>
            </View>
          ))}
          {dias.map((dia, indice) => {
            if (dia === null)
              return <View key={`vazio-${indice}`} style={styles.celula} />;
            const chave = chaveData(new Date(ano, mes, dia));
            const selecionado = diaSelecionado === dia;
            return (
              <View key={chave} style={styles.celula}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Dia ${dia}`}
                  onPress={() => setDiaSelecionado(dia)}
                  style={[
                    styles.diaBotao,
                    chave === chaveHoje && styles.diaHoje,
                    selecionado && styles.diaSelecionado,
                  ]}
                >
                  <Text
                    style={[
                      styles.numeroDia,
                      selecionado && styles.numeroSelecionado,
                    ]}
                  >
                    {dia}
                  </Text>
                  <View
                    style={[styles.ponto, { backgroundColor: statusDia(dia) }]}
                  />
                </Pressable>
              </View>
            );
          })}
        </View>

        <View style={styles.legenda}>
          <Text style={styles.legendaTexto}>🟢 Registrados</Text>
          <Text style={styles.legendaTexto}>🟠 Sem registro</Text>
          <Text style={styles.legendaTexto}>🔵 Futuros</Text>
        </View>
        <Pressable onPress={irParaHoje} style={styles.botaoHoje}>
          <Text style={styles.botaoHojeTexto}>Hoje</Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.rolagem}
        contentContainerStyle={styles.conteudoRolagem}
      >
        {carregando && (
          <Text style={styles.textoSecundario}>Atualizando calendário...</Text>
        )}
        {dataSelecionada ? (
          <View style={styles.detalhesCard}>
            <Text style={styles.detalhesTitulo}>
              {String(diaSelecionado).padStart(2, "0")}/
              {String(mes + 1).padStart(2, "0")}/{ano}
            </Text>
            <Text style={styles.resumo}>
              {programados.length
                ? `${tomadosProgramados} de ${programados.length} medicamentos registrados como tomados`
                : "Nenhum medicamento programado para esta data"}
            </Text>
            {programados.map((medicamento, indice) => {
              const tomado = foiTomado(medicamento, registrosSelecionados);
              return (
                <View
                  key={`${medicamento.id || medicamento.nome}-${indice}`}
                  style={styles.medicamentoLinha}
                >
                  <Text style={styles.iconeMedicamento}>
                    {tomado ? "✅" : "💊"}
                  </Text>
                  <View style={styles.medicamentoInfo}>
                    <Text style={styles.medicamentoNome}>
                      {medicamento.nome}
                    </Text>
                    <Text style={styles.medicamentoDescricao}>
                      {medicamento.dosagem} · {medicamento.horario}
                    </Text>
                    <Text
                      style={[
                        styles.estado,
                        { color: tomado ? "#4ADE80" : "#FCD34D" },
                      ]}
                    >
                      {tomado
                        ? "Tomado"
                        : chaveSelecionada && chaveSelecionada > chaveHoje
                          ? "Programado"
                          : "Sem registro de tomada"}
                    </Text>
                  </View>
                </View>
              );
            })}
            {registrosAvulsos.length > 0 && (
              <View style={styles.avulsos}>
                <Text style={styles.avulsosTitulo}>
                  Outros registros do histórico
                </Text>
                {registrosAvulsos.map((registro, indice) => {
                  let descricao = registro;
                  try {
                    const parsed = JSON.parse(registro);
                    if (Array.isArray(parsed)) descricao = parsed.join(" · ");
                  } catch {}
                  return (
                    <Text
                      key={`${indice}-${registro}`}
                      style={styles.textoSecundario}
                    >
                      ✅ {descricao}
                    </Text>
                  );
                })}
              </View>
            )}
          </View>
        ) : (
          <View style={styles.detalhesCard}>
            <Text style={styles.textoSecundario}>
              Toque em um dia para ver os medicamentos programados e os
              registros de tomada.
            </Text>
          </View>
        )}
        <Text style={styles.observacao}>
          Os dias anteriores usam os medicamentos cadastrados atualmente. Se
          você mudou horários, dias ou excluiu medicamentos, a programação
          antiga pode ter sido diferente. Sem registro não significa
          necessariamente dose esquecida.
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "transparent",
    paddingTop: 35,
    paddingHorizontal: 10,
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
    fontSize: 14,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 10,
  },
  calendarioCard: {
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    borderWidth: 1,
    borderColor:"#BBF7D0",
    borderRadius: 18,
    paddingVertical: 7,
    paddingHorizontal: 2,
  },
  cabecalhoMes: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  seta: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  setaTexto: {
    color: "#93C5FD",
    fontSize: 23,
    fontWeight: "bold",
  },
  mesTexto: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 18,
  },
  grade: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  celula: {
    width: "14.2857%",
    height: 40,
    paddingHorizontal: 3,
    paddingVertical: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  diaSemana: {
    fontFamily: "Poppins_600SemiBold",
    color: "#93C5FD",
    fontSize: 12,
  },
  diaBotao: {
    width: "100%",
    height: 36,
    backgroundColor: "rgba(17, 24, 39, 0.55)",
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  diaHoje: {
    borderWidth: 1,
    borderColor: "#93C5FD",
  },
  diaSelecionado: {
    backgroundColor: "rgba(37, 99, 235, 0.80)",
    borderColor: "#2563EB",
  },
  numeroDia: {
    fontFamily: "Poppins_500Medium",
    color: "#FFFFFF",
    fontSize: 15,
  },
  numeroSelecionado: {
    fontFamily: "Poppins_700Bold",
  },
  ponto: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  legenda: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 12,
    marginTop: 7,
  },
  legendaTexto: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    fontSize: 11,
  },
  botaoHoje: {
    alignSelf: "center",
    backgroundColor: "rgba(37, 99, 235, 0.80)",
    borderRadius: 10,
    paddingHorizontal: 24,
    paddingVertical: 6,
    marginTop: 7,
  },
  botaoHojeTexto: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
  },
  rolagem: {
    flex: 1,
    marginTop: 10,
  },
  conteudoRolagem: {
    paddingBottom: 8,
  },
  detalhesCard: {
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor:"#BBF7D0",
  },
  detalhesTitulo: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 18,
  },
  resumo: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    fontSize: 13,
    marginTop: 7,
    marginBottom: 8,
  },
  medicamentoLinha: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#BBF7D0",
  },
  iconeMedicamento: {
    fontSize: 22,
  },
  medicamentoInfo: {
    flex: 1,
  },
  medicamentoNome: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 16,
  },
  medicamentoDescricao: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    fontSize: 13,
    marginTop: 4,
  },
  estado: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    marginTop: 5,
  },
  avulsos: {
    borderTopWidth: 1,
    borderTopColor: "#374151",
    paddingTop: 12,
    marginTop: 8,
    gap: 8,
  },
  avulsosTitulo: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
  },
  textoSecundario: {
    fontFamily: "Poppins_400Regular",
    color: "#CBD5E1",
    fontSize: 14,
    lineHeight: 21,
  },
  observacao: {
    fontFamily: "Poppins_400Regular",
    color: "#E2E8F0",
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    borderRadius: 10,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
    padding: 12,
  },
});
