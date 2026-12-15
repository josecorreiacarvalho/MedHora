import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import {
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Medicamento = {
  id?: string;
  nome: string;
  dosagem: string;
  horario: string;
  frequencia?: string;
  diasSelecionados?: string[];
};

const identificarMedicamento = (medicamento: Medicamento) =>
  medicamento.id ??
  JSON.stringify([medicamento.nome, medicamento.dosagem, medicamento.horario]);

const diasDaSemana = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

export default function HomeScreen() {
  const router = useRouter();
  const listaRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [alturaLista, setAlturaLista] = useState(0);
  const alturaCard = Math.floor((alturaLista - 16) / 2);
  const [medicamentos, setMedicamentos] = useState<Medicamento[]>([]);
  const [medicamentosTomados, setMedicamentosTomados] = useState<string[]>([]);
  const [dataAtual, setDataAtual] = useState(new Date());

  useFocusEffect(
    useCallback(() => {
      let ativo = true;
      let versao = 0;

      const carregarDados = async () => {
        const tentativa = ++versao;

        try {
          const agora = new Date();

          const hoje = [
            agora.getFullYear(),
            String(agora.getMonth() + 1).padStart(2, "0"),
            String(agora.getDate()).padStart(2, "0"),
          ].join("-");

          const [dadosMedicamentos, dadosTomados] = await Promise.all([
            AsyncStorage.getItem("@medhora_medicamentos"),
            AsyncStorage.getItem(`@medhora_tomados_${hoje}`),
          ]);

          if (!ativo || tentativa !== versao) return;

          setDataAtual(agora);

          setMedicamentos(
            dadosMedicamentos ? JSON.parse(dadosMedicamentos) : [],
          );

          setMedicamentosTomados(dadosTomados ? JSON.parse(dadosTomados) : []);
        } catch (erro) {
          console.log("Erro ao carregar dados da Home:", erro);
        }
      };

      listaRef.current?.scrollTo({
        y: 0,
        animated: false,
      });

      carregarDados();

      const assinatura = AppState.addEventListener("change", (estado) => {
        if (estado === "active") {
          carregarDados();
        }
      });

      return () => {
        ativo = false;
        assinatura.remove();
      };
    }, []),
  );

  const foiTomado = (medicamento: Medicamento) =>
    medicamentosTomados.includes(identificarMedicamento(medicamento)) ||
    medicamentosTomados.includes(medicamento.nome);

  const alternarTomado = async (medicamento: Medicamento) => {
    try {
      const agora = new Date();

      const hoje = [
        agora.getFullYear(),
        String(agora.getMonth() + 1).padStart(2, "0"),
        String(agora.getDate()).padStart(2, "0"),
      ].join("-");

      const chave = `@medhora_tomados_${hoje}`;

      const dados = await AsyncStorage.getItem(chave);

      const tomados: string[] = dados ? JSON.parse(dados) : [];

      const id = identificarMedicamento(medicamento);

      const marcado =
        tomados.includes(id) || tomados.includes(medicamento.nome);

      const novaLista = marcado
        ? tomados.filter((item) => item !== id && item !== medicamento.nome)
        : [...tomados, id];

      await AsyncStorage.setItem(chave, JSON.stringify(novaLista));

      setDataAtual(agora);
      setMedicamentosTomados(novaLista);
    } catch (erro) {
      console.log("Erro ao salvar medicamento tomado:", erro);
    }
  };

  const diaAtual = diasDaSemana[dataAtual.getDay()];
  const medicamentosDeHoje = medicamentos
    .filter(
      (medicamento) =>
        !medicamento.frequencia ||
        medicamento.frequencia === "Diariamente" ||
        (medicamento.diasSelecionados || []).includes(diaAtual),
    )
    .sort((a, b) => {
      const aTomado = foiTomado(a);
      const bTomado = foiTomado(b);
      if (aTomado !== bTomado) return aTomado ? 1 : -1;
      return a.horario.localeCompare(b.horario);
    });

  const totalTomadosHoje = medicamentosDeHoje.filter(foiTomado).length;
  const pendentes = medicamentosDeHoje.length - totalTomadosHoje;
  const progresso = medicamentosDeHoje.length
    ? Math.round((totalTomadosHoje / medicamentosDeHoje.length) * 100)
    : 0;

  return (
    <View style={styles.container}>
      <View style={styles.topo}>
        <Text style={styles.title}>MedHora 💊</Text>
        <Text style={styles.subtitle}>Seus medicamentos de hoje</Text>

        <View style={styles.resumoCard}>
          <View style={styles.resumoCabecalho}>
            <Text style={styles.resumoTitulo}>Progresso de hoje</Text>
            <Text style={styles.progressoNumero}>{progresso}%</Text>
          </View>
          <View style={styles.barraFundo}>
            <View
              style={[styles.barraPreenchida, { width: `${progresso}%` }]}
            />
          </View>
          <View style={styles.resumoLinha}>
            <View style={styles.resumoBloco}>
              <Text style={styles.numeroTomado}>{totalTomadosHoje}</Text>
              <Text style={styles.resumoLegenda}>Tomados</Text>
            </View>
            <View style={styles.resumoBloco}>
              <Text style={styles.numeroPendente}>{pendentes}</Text>
              <Text style={styles.resumoLegenda}>Pendentes</Text>
            </View>
          </View>
          {medicamentosDeHoje.length > 0 && pendentes === 0 && (
            <Text style={styles.concluido}>
              🎉 Todos os medicamentos de hoje foram tomados!
            </Text>
          )}
        </View>

        <Pressable
          style={styles.cadastrarBotao}
          onPress={() => router.push("/medications")}
        >
          <Text style={styles.cadastrarTexto}>Cadastrar medicamento</Text>
        </Pressable>
        <View style={styles.listaCabecalho}>
          <Text style={styles.listaTitulo}>Medicamentos de hoje</Text>

          <Text style={styles.listaContador}>
            {medicamentosDeHoje.length} medicamentos
          </Text>
        </View>
      </View>

      <ScrollView
        ref={listaRef}
        onLayout={(event) => setAlturaLista(event.nativeEvent.layout.height)}
        style={styles.lista}
        contentContainerStyle={styles.listaConteudo}
        showsVerticalScrollIndicator={false}
      >
        {medicamentosDeHoje.length === 0 ? (
          <View style={styles.vazioCard}>
            <Text style={styles.vazioTexto}>
              {medicamentos.length === 0
                ? "Nenhum medicamento cadastrado."
                : "Nenhum medicamento programado para hoje."}
            </Text>
          </View>
        ) : (
          medicamentosDeHoje.map((medicamento, index) => {
            const tomado = foiTomado(medicamento);
            return (
              <View
                key={
                  medicamento.id ??
                  `${identificarMedicamento(medicamento)}-${index}`
                }
                style={[
                  styles.medicamentoCard,
                  alturaCard >= 150 && { minHeight: alturaCard },
                  tomado && styles.medicamentoCardTomado,
                ]}
              >
                <View style={styles.medicamentoLinha}>
                  <View style={styles.iconeFundo}>
                    <Text style={styles.iconeRemedio}>💊</Text>
                  </View>
                  <View style={styles.medicamentoInfo}>
                    <Text
                      style={[
                        styles.medicamentoNome,
                        tomado && styles.nomeTomado,
                      ]}
                      numberOfLines={2}
                    >
                      {medicamento.nome}
                    </Text>
                    <Text style={styles.medicamentoDosagem}>
                      {medicamento.dosagem}
                    </Text>
                  </View>
                  <Text style={styles.medicamentoHorario}>
                    {medicamento.horario}
                  </Text>
                </View>
                <View style={styles.separador} />
                <Text style={styles.medicamentoFrequencia}>
                  📅 {medicamento.frequencia || "Diariamente"}
                  {medicamento.frequencia === "Dias específicos" &&
                    `: ${(medicamento.diasSelecionados || []).join(", ")}`}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    tomado
                      ? `Desmarcar ${medicamento.nome} como tomado`
                      : `Marcar ${medicamento.nome} como tomado`
                  }
                  style={[styles.botaoTomar, tomado && styles.botaoTomado]}
                  onPress={() => alternarTomado(medicamento)}
                >
                  <Text
                    style={[
                      styles.botaoTomarTexto,
                      tomado && styles.botaoTomadoTexto,
                    ]}
                  >
                    {tomado ? "✓ Tomado" : "☐ Marcar como tomado"}
                  </Text>
                </Pressable>
              </View>
            );
          })
        )}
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
    paddingHorizontal: 10,
    paddingTop: 35,
  },

  title: {
    fontFamily: "Poppins_700Bold",
    fontSize: 28,
    color: "#1F2937",
    textAlign: "center",
  },

  subtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 15,
    color: "#1F2937",
    textAlign: "center",
    marginTop: 8,
  },

  resumoCard: {
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    padding: 10,
    borderRadius: 16,
    marginTop: 8,
  },

  resumoCabecalho: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  resumoTitulo: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 17,
  },

  progressoNumero: {
    fontFamily: "Poppins_700Bold",
    color: "#7DD3FC",
    fontSize: 17,
  },

  barraFundo: {
    height: 10,
    backgroundColor: "#374151",
    borderRadius: 10,
    marginTop: 8,
    overflow: "hidden",
  },

  barraPreenchida: {
    height: "100%",
    backgroundColor: "#2563EB",
    borderRadius: 10,
  },

  resumoLinha: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },

  resumoBloco: {
    flex: 1,
    alignItems: "center",
    backgroundColor: "rgba(17, 24, 39, 0.55)",
    borderRadius: 12,
    paddingVertical: 4,
  },

  numeroTomado: {
    fontFamily: "Poppins_700Bold",
    color: "#86EFAC",
    fontSize: 25,
  },

  numeroPendente: {
    fontFamily: "Poppins_700Bold",
    color: "#FCD34D",
    fontSize: 25,
  },

  resumoLegenda: {
    fontFamily: "Poppins_400Regular",
    color: "#E2E8F0",
    fontSize: 13,
    marginTop: 2,
  },

  concluido: {
    fontFamily: "Poppins_500Medium",
    color: "#86EFAC",
    textAlign: "center",
    marginTop: 6,
    fontSize: 13,
  },

  cadastrarBotao: {
    borderRadius: 12,
    backgroundColor: "rgba(37, 99, 235, 0.80)",
    paddingVertical: 9,
    alignItems: "center",
    marginTop: 12,
  },

  cadastrarTexto: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 16,
  },

  listaCabecalho: {
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 10,
    marginBottom: 8,
    gap: 8,
  },

  listaTitulo: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 18,
    flexShrink: 1,
  },

  listaContador: {
    fontFamily: "Poppins_400Regular",
    color: "#FFFFFF",
    fontSize: 12,
  },

  lista: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 10,
    marginTop: 12,
  },

  listaConteudo: {
    paddingBottom: 8,
  },

  medicamentoCard: {
    backgroundColor: "rgba(31, 41, 55, 0.70)",
    padding: 10,
    borderRadius: 16,
    marginBottom: 8,
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#BBF7D0",
  },

  medicamentoCardTomado: {
    borderColor: "#22C55E",
  },

  medicamentoLinha: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  iconeFundo: {
    backgroundColor: "rgba(37, 99, 235, 0.85)",
    width: 45,
    height: 45,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },

  iconeRemedio: {
    fontSize: 23,
  },

  medicamentoInfo: {
    flex: 1,
  },

  medicamentoNome: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 17,
  },

  nomeTomado: {
    color: "#86EFAC",
  },

  medicamentoDosagem: {
    fontFamily: "Poppins_400Regular",
    color: "#E2E8F0",
    fontSize: 13,
    marginTop: 3,
  },

  medicamentoHorario: {
    fontFamily: "Poppins_500Medium",
    color: "#FFFFFF",
    fontSize: 16,
  },

  separador: {
    height: 1,
    backgroundColor: "#374151",
    marginTop: 5,
    marginBottom: 5,
  },

  medicamentoFrequencia: {
    fontFamily: "Poppins_400Regular",
    color: "#E2E8F0",
    fontSize: 13,
    marginBottom: 5,
  },

  botaoTomar: {
    backgroundColor: "rgba(37, 99, 235, 0.80)",
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: "center",
  },

  botaoTomado: {
    backgroundColor: "rgba(20, 83, 45, 0.65)",
  },

  botaoTomarTexto: {
    fontFamily: "Poppins_600SemiBold",
    color: "#FFFFFF",
    fontSize: 15,
  },

  botaoTomadoTexto: {
    color: "#BBF7D0",
  },

  vazioCard: {
    backgroundColor: "rgba(31, 41, 55, 0.60)",
    borderRadius: 14,
    padding: 20,
  },

  vazioTexto: {
    fontFamily: "Poppins_400Regular",
    color: "#E2E8F0",
    fontSize: 15,
    textAlign: "center",
  },
});
