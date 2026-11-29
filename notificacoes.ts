import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const CHAVE_ATIVAS = "@medhora_notificacoes_ativas";
const CHAVE_IDS = "@medhora_notificacoes_ids";
const CHAVE_MEDICAMENTOS = "@medhora_medicamentos";

type Medicamento = {
  id?: string;
  nome: string;
  dosagem: string;
  horario: string;
  frequencia?: string;
  diasSelecionados?: string[];
};

const DIAS = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

const identificarMedicamento = (medicamento: Medicamento) =>
  medicamento.id ??
  JSON.stringify([
    medicamento.nome,
    medicamento.dosagem,
    medicamento.horario,
  ]);

export async function notificacoesAtivas(): Promise<boolean> {
  return (await AsyncStorage.getItem(CHAVE_ATIVAS)) !== "false";
}

async function cancelarLembretesMedHora() {
  const dados = await AsyncStorage.getItem(CHAVE_IDS);
  const ids: string[] = dados ? JSON.parse(dados) : [];

  const agendadas =
    await Notifications.getAllScheduledNotificationsAsync();

  const idsMedHora = new Set([
    ...ids,
    ...agendadas
      .filter((item) => item.identifier.startsWith("medhora:"))
      .map((item) => item.identifier),
  ]);

  for (const id of idsMedHora) {
    await Notifications.cancelScheduledNotificationAsync(id);
  }

  await AsyncStorage.setItem(CHAVE_IDS, "[]");
}

export async function sincronizarLembretes(
  medicamentos?: Medicamento[],
): Promise<boolean> {
  if (!(await notificacoesAtivas())) {
    await cancelarLembretesMedHora();
    return true;
  }

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(
      "medhora-lembretes",
      {
        name: "Lembretes de medicamentos",
        importance: Notifications.AndroidImportance.HIGH,
      },
    );
  }

  let permissao = await Notifications.getPermissionsAsync();

  if (!permissao.granted) {
    permissao = await Notifications.requestPermissionsAsync();
  }

  if (!permissao.granted) return false;

  const lista: Medicamento[] =
    medicamentos ??
    JSON.parse(
      (await AsyncStorage.getItem(CHAVE_MEDICAMENTOS)) || "[]",
    );

  await cancelarLembretesMedHora();

  const novosIds: string[] = [];

  try {
    for (const medicamento of lista) {
      const [hora, minuto] = medicamento.horario
        .split(":")
        .map(Number);

      if (
        !Number.isInteger(hora) ||
        !Number.isInteger(minuto) ||
        hora < 0 ||
        hora > 23 ||
        minuto < 0 ||
        minuto > 59
      ) {
        continue;
      }

      const medicamentoId = encodeURIComponent(
        identificarMedicamento(medicamento),
      );

      const conteudo = {
        title: "💊 Hora do medicamento",
        body: `${medicamento.nome} — ${medicamento.dosagem}`,
        sound: "default" as const,
      };

      if (medicamento.frequencia === "Dias específicos") {
        for (const dia of medicamento.diasSelecionados || []) {
          const indice = DIAS.indexOf(dia);

          if (indice < 0) continue;

          const id = await Notifications.scheduleNotificationAsync({
            identifier: `medhora:${medicamentoId}:weekly-${indice}`,
            content: conteudo,
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
              weekday: indice + 1,
              hour: hora,
              minute: minuto,
              ...(Platform.OS === "android"
                ? { channelId: "medhora-lembretes" }
                : {}),
            },
          });

          novosIds.push(id);

          await AsyncStorage.setItem(
            CHAVE_IDS,
            JSON.stringify(novosIds),
          );
        }
      } else {
        const id = await Notifications.scheduleNotificationAsync({
          identifier: `medhora:${medicamentoId}:daily`,
          content: conteudo,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: hora,
            minute: minuto,
            ...(Platform.OS === "android"
              ? { channelId: "medhora-lembretes" }
              : {}),
          },
        });

        novosIds.push(id);

        await AsyncStorage.setItem(
          CHAVE_IDS,
          JSON.stringify(novosIds),
        );
      }
    }

    const agendadas =
      await Notifications.getAllScheduledNotificationsAsync();

    console.log("🔔 Lembretes criados:", novosIds.length);
    console.log("🔔 Notificações agendadas:", agendadas.length);
    console.log("🔔 Detalhes:", JSON.stringify(agendadas, null, 2));

    return true;
  } catch (erro) {
    console.error("Erro ao programar lembretes:", erro);
    throw erro;
  }
}

export async function definirNotificacoesAtivas(
  ativas: boolean,
): Promise<boolean> {
  await AsyncStorage.setItem(CHAVE_ATIVAS, String(ativas));

  return sincronizarLembretes();
}

const CHAVE_REFORCO_ATIVO = "@medhora_reforco_ativo";
const CHAVE_REFORCO_INTERVALO = "@medhora_reforco_intervalo";

export type IntervaloReforco = 10 | 20 | 30;

export async function obterConfiguracaoReforco(): Promise<{
  ativo: boolean;
  intervalo: IntervaloReforco;
}> {
  const ativo = await AsyncStorage.getItem(
    CHAVE_REFORCO_ATIVO
  );

  const valor = Number(
    await AsyncStorage.getItem(CHAVE_REFORCO_INTERVALO)
  );

  const intervalo: IntervaloReforco =
    valor === 10 || valor === 20 || valor === 30
      ? valor
      : 10;

  return {
    ativo: ativo === "true",
    intervalo,
  };
}

export async function definirReforcoAtivo(
  ativo: boolean
): Promise<void> {
  await AsyncStorage.setItem(
    CHAVE_REFORCO_ATIVO,
    String(ativo)
  );
}

export async function definirIntervaloReforco(
  intervalo: IntervaloReforco
): Promise<void> {
  await AsyncStorage.setItem(
    CHAVE_REFORCO_INTERVALO,
    String(intervalo)
  );
}