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
          "MedHora: ExpoSchedulingDelegate.kt não encontrado.",
        );
      }

      let codigo = fs.readFileSync(arquivo, "utf8");
      codigo = codigo.replace(/\r\n/g, "\n");

      if (codigo.includes("// MEDHORA_NOTIFICATIONS_PATCH_V5")) {
        console.log("MedHora: plugin V5 já aplicado.");
        return config;
      }

      // Remove as funções das versões anteriores.
      codigo = codigo.replace(
        /  private fun medHoraMedicamentoTomado\([\s\S]*?(?=  private fun setupAlarm\()/,
        "",
      );

      // Remove a interceptação do reforço anterior.
      codigo = codigo.replace(
        /    \/\/ MEDHORA_NOTIFICATIONS_PATCH_V3\s+if \(identifier\.startsWith\("medhora-reforco:"\)\) \{\s+medHoraDispararReforco\(identifier\)\s+return\s+\}\s*/,
        "\n    ",
      );

      // Restaura o disparo original quando existir o V2.
      codigo = codigo.replace(
        /      \/\/ MEDHORA_NOTIFICATIONS_PATCH_V2[\s\S]*?Log\.i\("MedHora", "Solicitado reagendamento da notificacao"\)/,
        `      NotificationsService.receive(context, Notification(notificationRequest))
      NotificationsService.schedule(context, notificationRequest)`,
      );

      // Restaura o disparo original quando existir o V1.
      codigo = codigo.replace(
        /      \/\/ MEDHORA_NOTIFICATIONS_PATCH\n      if \(!medHoraMedicamentoTomado\(identifier\)\) \{\n        NotificationsService\.receive\(context, Notification\(notificationRequest\)\)\n      \}/,
        "      NotificationsService.receive(context, Notification(notificationRequest))",
      );

      const inicio =
        "  override fun triggerNotification(identifier: String) {";

      if (!codigo.includes(inicio)) {
        throw new Error(
          "MedHora V5: método triggerNotification não encontrado.",
        );
      }

      codigo = codigo.replace(
        inicio,
        `${inicio}
    // MEDHORA_NOTIFICATIONS_PATCH_V5

    if (identifier.startsWith("medhora-reforco:")) {
      medHoraDispararReforco(identifier)
      return
    }
`,
      );

      const original = `      NotificationsService.receive(context, Notification(notificationRequest))
      NotificationsService.schedule(context, notificationRequest)`;

      const substituicao = `      if (!identifier.startsWith("medhora:")) {
        NotificationsService.receive(context, Notification(notificationRequest))
      } else if (
        medHoraLerConfiguracao("@medhora_notificacoes_ativas") != "false" &&
        !medHoraMedicamentoTomado(identifier)
      ) {
        Log.i("MedHora", "Notificacao principal liberada")

        NotificationsService.receive(
          context,
          Notification(notificationRequest)
        )

        medHoraProgramarReforco(identifier)
      } else {
        Log.i("MedHora", "Notificacao principal bloqueada")
      }

      NotificationsService.schedule(context, notificationRequest)`;

      if (!codigo.includes(original)) {
        throw new Error(
          "MedHora V5: trecho original de notificações não encontrado.",
        );
      }

      codigo = codigo.replace(original, substituicao);

      const funcoes = `
  private fun medHoraLerConfiguracao(chave: String): String? {
    return try {
      val arquivoBanco = context.getDatabasePath("RKStorage")

      if (!arquivoBanco.exists()) {
        Log.w("MedHora", "Banco RKStorage nao encontrado")
        return null
      }

      android.database.sqlite.SQLiteDatabase.openDatabase(
        arquivoBanco.absolutePath,
        null,
        android.database.sqlite.SQLiteDatabase.OPEN_READONLY
      ).use { banco ->
        banco.rawQuery(
          "SELECT value FROM catalystLocalStorage WHERE key = ?",
          arrayOf(chave)
        ).use { cursor ->
          if (cursor.moveToFirst()) {
            cursor.getString(0)
          } else {
            null
          }
        }
      }

    } catch (e: Exception) {
      Log.e("MedHora", "Erro ao ler configuracao: " + chave, e)
      null
    }
  }

  private fun medHoraData(timestamp: Long): String {
    return java.text.SimpleDateFormat(
      "yyyy-MM-dd",
      java.util.Locale.US
    ).format(java.util.Date(timestamp))
  }

  private fun medHoraMedicamentoTomado(
    identifier: String
  ): Boolean {

    if (!identifier.startsWith("medhora:")) {
      return false
    }

    return try {
      val partes = identifier.split(":", limit = 3)

      if (partes.size != 3) {
        return false
      }

      val medicamentoId = android.net.Uri.decode(partes[1])

      val dataHoje = medHoraData(System.currentTimeMillis())

      val chave = "@medhora_tomados_" + dataHoje

      val dados = medHoraLerConfiguracao(chave)
        ?: return false

      val tomados = org.json.JSONArray(dados)

      for (i in 0 until tomados.length()) {
        if (tomados.optString(i) == medicamentoId) {
          Log.i("MedHora", "Medicamento ja tomado")
          return true
        }
      }

      false

    } catch (e: Exception) {
      Log.e("MedHora", "Erro ao verificar medicamento tomado", e)
      false
    }
  }

  private fun medHoraReforcoPermitido(): Boolean {
    val principal = medHoraLerConfiguracao(
      "@medhora_notificacoes_ativas"
    )

    val reforco = medHoraLerConfiguracao(
      "@medhora_reforco_ativo"
    )

    Log.i(
      "MedHora",
      "Configuracoes: principal=" + principal +
      " reforco=" + reforco
    )

    return principal != "false" && reforco == "true"
  }

  private fun medHoraIntervaloReforco(): Int {
    return 10
  }

  private fun medHoraProgramarReforco(identifier: String) {
    try {
      if (!identifier.startsWith("medhora:")) {
        return
      }

      if (!medHoraReforcoPermitido()) {
        Log.i("MedHora", "Reforco desativado")
        return
      }

      if (medHoraMedicamentoTomado(identifier)) {
        Log.i("MedHora", "Reforco cancelado: medicamento tomado")
        return
      }

      val intervalo = medHoraIntervaloReforco()

      val agora = System.currentTimeMillis()

      val proximo = agora + intervalo * 60000L

      val dataHoje = medHoraData(agora)

      if (medHoraData(proximo) != dataHoje) {
        Log.i("MedHora", "Reforco encerrado: mudanca de data")
        return
      }

      val idReforco =
        "medhora-reforco:" + dataHoje + ":" + identifier

      val operacao =
        NotificationsService.createNotificationTrigger(
          context,
          idReforco
        )

      setupAlarm(
        proximo,
        operacao,
        true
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
      Log.i("MedHora", "Alarme de reforco recebido")

      val partes = identifier.split(":", limit = 3)

      if (partes.size != 3) {
        Log.w("MedHora", "Identificador de reforco invalido")
        return
      }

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

      if (medHoraMedicamentoTomado(idOriginal)) {
        Log.i("MedHora", "Reforco encerrado: medicamento tomado")
        return
      }

      val pedido = getScheduledNotification(idOriginal)

      if (pedido == null) {
        Log.w("MedHora", "Medicamento original nao encontrado")
        return
      }

      val idNotificacao =
        "medhora-aviso:" +
        java.util.UUID.randomUUID().toString()

      val novoPedido =
        expo.modules.notifications.notifications.model.NotificationRequest(
          idNotificacao,
          pedido.content,
          pedido.trigger
        )

      NotificationsService.receive(
        context,
        Notification(novoPedido)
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
          "MedHora V5: ponto de inserção não encontrado.",
        );
      }

      codigo = codigo.replace(
        pontoInsercao,
        funcoes + pontoInsercao,
      );

      fs.writeFileSync(arquivo, codigo, "utf8");

      console.log(
        "MedHora: plugin V5 aplicado com sucesso.",
      );

      return config;
    },
  ]);
};