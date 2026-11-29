const { withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

module.exports = function withMedHoraNotifications(config) {
  return withDangerousMod(config, [
    "android",
    async (config) => {
      const arquivo = path.join(
        config.modRequest.projectRoot,
        "node_modules",
        "expo-notifications",
        "android",
        "src",
        "main",
        "java",
        "expo",
        "modules",
        "notifications",
        "service",
        "delegates",
        "ExpoSchedulingDelegate.kt",
      );

      if (!fs.existsSync(arquivo)) {
        throw new Error(
          "MedHora: arquivo ExpoSchedulingDelegate.kt não encontrado.",
        );
      }

      let codigo = fs.readFileSync(arquivo, "utf8");

      const marcador = "// MEDHORA_NOTIFICATIONS_PATCH_V2";

      if (codigo.includes("// MEDHORA_NOTIFICATIONS_PATCH_V3")) {
        return config;
      }

      if (codigo.includes(marcador)) {
        fs.writeFileSync(arquivo, aplicarReforcoV3(codigo), "utf8");

        return config;
      }

      // Remove a versão anterior do plugin, caso esteja aplicada.
      if (codigo.includes("// MEDHORA_NOTIFICATIONS_PATCH")) {
        codigo = codigo.replace(
          /      \/\/ MEDHORA_NOTIFICATIONS_PATCH\r?\n      if \(!medHoraMedicamentoTomado\(identifier\)\) \{\r?\n        NotificationsService\.receive\(context, Notification\(notificationRequest\)\)\r?\n      \}/,
          "      NotificationsService.receive(context, Notification(notificationRequest))",
        );

        codigo = codigo.replace(
          /  private fun medHoraMedicamentoTomado\(identifier: String\): Boolean \{[\s\S]*?(?=  private fun setupAlarm\()/,
          "",
        );
      }

      const original = `      NotificationsService.receive(context, Notification(notificationRequest))
      NotificationsService.schedule(context, notificationRequest)`;

      const substituicao = `      // MEDHORA_NOTIFICATIONS_PATCH_V2
      Log.i("MedHora", "Disparo recebido pelo plugin V2")

      if (!medHoraMedicamentoTomado(identifier)) {
        Log.i("MedHora", "Notificacao liberada")
        NotificationsService.receive(context, Notification(notificationRequest))
      } else {
        Log.i("MedHora", "Notificacao bloqueada: medicamento tomado")
      }

      NotificationsService.schedule(context, notificationRequest)
      Log.i("MedHora", "Solicitado reagendamento da notificacao")`;

      if (!codigo.includes(original)) {
        throw new Error(
          "MedHora: trecho de disparo das notificações não encontrado.",
        );
      }

      codigo = codigo.replace(original, substituicao);

      const funcao = `
  private fun medHoraMedicamentoTomado(identifier: String): Boolean {

    Log.i("MedHora", "Iniciando verificacao do medicamento")

    if (!identifier.startsWith("medhora:")) {
      Log.w("MedHora", "Identificador sem prefixo medhora")
      return false
    }

    return try {
      val partes = identifier.split(":", limit = 3)

      if (partes.size != 3) {
        Log.w("MedHora", "Formato do identificador invalido")
        return false
      }

      val medicamentoId = android.net.Uri.decode(partes[1])

      val formato = java.text.SimpleDateFormat(
        "yyyy-MM-dd",
        java.util.Locale.US
      )

      val dataHoje = formato.format(java.util.Date())
      val chave = "@medhora_tomados_" + dataHoje

      Log.i("MedHora", "Chave consultada: " + chave)

      val arquivoBanco = context.getDatabasePath("RKStorage")

      Log.i("MedHora", "Banco esperado: RKStorage")

      if (!arquivoBanco.exists()) {
        Log.w("MedHora", "Banco RKStorage nao encontrado")
        Log.i(
          "MedHora",
          "Bancos disponiveis: " +
          context.databaseList().joinToString(", ")
        )
        return false
      }

      Log.i("MedHora", "Banco RKStorage encontrado")

      android.database.sqlite.SQLiteDatabase.openDatabase(
        arquivoBanco.absolutePath,
        null,
        android.database.sqlite.SQLiteDatabase.OPEN_READONLY
      ).use { banco ->

        Log.i("MedHora", "Banco aberto com sucesso")

        banco.rawQuery(
          "SELECT value FROM catalystLocalStorage WHERE key = ?",
          arrayOf(chave)
        ).use { cursor ->

          if (!cursor.moveToFirst()) {
            Log.w("MedHora", "Chave da data nao encontrada")
            return false
          }

          Log.i("MedHora", "Chave da data encontrada")

          val tomados = org.json.JSONArray(cursor.getString(0))

          Log.i(
            "MedHora",
            "Quantidade de registros tomados: " + tomados.length()
          )

          for (i in 0 until tomados.length()) {
            if (tomados.optString(i) == medicamentoId) {
              Log.i("MedHora", "Medicamento encontrado na lista")
              return true
            }
          }
        }
      }

      Log.w("MedHora", "Medicamento nao encontrado na lista")

      false

    } catch (e: Exception) {
      Log.e(
        "MedHora",
        "Erro ao verificar medicamento tomado",
        e
      )

      false
    }
  }

`;

      const pontoInsercao = "  private fun setupAlarm(";

      if (!codigo.includes(pontoInsercao)) {
        throw new Error("MedHora: ponto de inserção não encontrado.");
      }

      codigo = codigo.replace(pontoInsercao, funcao + pontoInsercao);

      fs.writeFileSync(arquivo, aplicarReforcoV3(codigo), "utf8");

      console.log("MedHora: plugin de diagnostico V2 aplicado.");

      return config;
    },
  ]);
};
function aplicarReforcoV3(codigo) {
  const marcadorV3 = "// MEDHORA_NOTIFICATIONS_PATCH_V3";

  if (codigo.includes(marcadorV3)) {
    return codigo;
  }

  const original =
    '  override fun triggerNotification(identifier: String) {';

  const substituicao = `  override fun triggerNotification(identifier: String) {
    // MEDHORA_NOTIFICATIONS_PATCH_V3

    if (identifier.startsWith("medhora-reforco:")) {
      medHoraDispararReforco(identifier)
      return
    }
`;

  if (!codigo.includes(original)) {
    throw new Error(
      "MedHora V3: disparo nativo nao encontrado."
    );
  }

  codigo = codigo.replace(original, substituicao);

  const recebimento =
    '        NotificationsService.receive(context, Notification(notificationRequest))';

  if (!codigo.includes(recebimento)) {
    throw new Error(
      "MedHora V3: recebimento nao encontrado."
    );
  }

  codigo = codigo.replace(
    recebimento,
    recebimento + `
        medHoraProgramarReforco(identifier)`
  );

  const funcoes = `
  private fun medHoraLerConfiguracao(chave: String): String? {
    return try {
      val arquivoBanco = context.getDatabasePath("RKStorage")

      if (!arquivoBanco.exists()) return null

      android.database.sqlite.SQLiteDatabase.openDatabase(
        arquivoBanco.absolutePath,
        null,
        android.database.sqlite.SQLiteDatabase.OPEN_READONLY
      ).use { banco ->
        banco.rawQuery(
          "SELECT value FROM catalystLocalStorage WHERE key = ?",
          arrayOf(chave)
        ).use { cursor ->
          if (cursor.moveToFirst()) cursor.getString(0)
          else null
        }
      }
    } catch (e: Exception) {
      Log.e("MedHora", "Erro ao ler configuracao", e)
      null
    }
  }

  private fun medHoraData(timestamp: Long): String {
    return java.text.SimpleDateFormat(
      "yyyy-MM-dd",
      java.util.Locale.US
    ).format(java.util.Date(timestamp))
  }

  private fun medHoraReforcoPermitido(): Boolean {
    val principal = medHoraLerConfiguracao(
      "@medhora_notificacoes_ativas"
    )

    val reforco = medHoraLerConfiguracao(
      "@medhora_reforco_ativo"
    )

    return principal != "false" && reforco == "true"
  }

  private fun medHoraProgramarReforco(identifier: String) {
    try {
      if (!identifier.startsWith("medhora:")) return

      if (!medHoraReforcoPermitido()) return

      if (medHoraMedicamentoTomado(identifier)) return

      val valor = medHoraLerConfiguracao(
        "@medhora_reforco_intervalo"
      )?.toIntOrNull()

      val intervalo = when (valor) {
        10, 20, 30 -> valor
        else -> 10
      }

      val agora = System.currentTimeMillis()
      val proximo = agora + intervalo * 60000L

      val dataHoje = medHoraData(agora)

      if (medHoraData(proximo) != dataHoje) return

      val idReforco =
        "medhora-reforco:" + dataHoje + ":" + identifier

      setupAlarm(
        proximo,
        NotificationsService.createNotificationTrigger(
          context,
          idReforco
        ),
        false
      )

      Log.i(
        "MedHora",
        "Reforco programado para " + intervalo + " minutos"
      )

    } catch (e: Exception) {
      Log.e("MedHora", "Erro ao programar reforco", e)
    }
  }

  private fun medHoraDispararReforco(identifier: String) {
    try {
      val partes = identifier.split(":", limit = 3)

      if (partes.size != 3) return

      val data = partes[1]
      val idOriginal = partes[2]

      if (data != medHoraData(System.currentTimeMillis())) {
        Log.i("MedHora", "Reforco encerrado: data anterior")
        return
      }

      if (!medHoraReforcoPermitido()) {
        Log.i("MedHora", "Reforco desativado")
        return
      }

      val pedido = getScheduledNotification(idOriginal)
        ?: return

      if (medHoraMedicamentoTomado(idOriginal)) {
        Log.i("MedHora", "Reforco encerrado: medicamento tomado")
        return
      }

      NotificationsService.receive(
        context,
        Notification(pedido)
      )

      Log.i("MedHora", "Notificacao de reforco disparada")

      medHoraProgramarReforco(idOriginal)

    } catch (e: Exception) {
      Log.e("MedHora", "Erro ao disparar reforco", e)
    }
  }

`;

  const pontoInsercao = "  private fun setupAlarm(";

  if (!codigo.includes(pontoInsercao)) {
    throw new Error(
      "MedHora V3: ponto de insercao nao encontrado."
    );
  }

  codigo = codigo.replace(
    pontoInsercao,
    funcoes + pontoInsercao
  );

  console.log(
    "MedHora: plugin V3 de reforco aplicado."
  );

  return codigo;
}
