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
        "ExpoSchedulingDelegate.kt"
      );

      if (!fs.existsSync(arquivo)) {
        throw new Error(
          "MedHora: arquivo ExpoSchedulingDelegate.kt não encontrado."
        );
      }

      let codigo = fs.readFileSync(arquivo, "utf8");

      const marcador = "// MEDHORA_NOTIFICATIONS_PATCH";

      if (codigo.includes(marcador)) {
        return config;
      }

      const original = `      NotificationsService.receive(context, Notification(notificationRequest))
      NotificationsService.schedule(context, notificationRequest)`;

      const substituicao = `      // MEDHORA_NOTIFICATIONS_PATCH
      if (!medHoraMedicamentoTomado(identifier)) {
        NotificationsService.receive(context, Notification(notificationRequest))
      }
      NotificationsService.schedule(context, notificationRequest)`;

      if (!codigo.includes(original)) {
        throw new Error(
          "MedHora: trecho de disparo das notificações não encontrado."
        );
      }

      codigo = codigo.replace(original, substituicao);

      const funcao = `
  private fun medHoraMedicamentoTomado(identifier: String): Boolean {
    if (!identifier.startsWith("medhora:")) {
      return false
    }

    return try {
      val partes = identifier.split(":", limit = 3)

      if (partes.size != 3) {
        return false
      }

      val medicamentoId = android.net.Uri.decode(partes[1])

      val formato = java.text.SimpleDateFormat(
        "yyyy-MM-dd",
        java.util.Locale.US
      )

      val dataHoje = formato.format(java.util.Date())
      val chave = "@medhora_tomados_" + dataHoje

      val arquivoBanco = context.getDatabasePath("RKStorage")

      if (!arquivoBanco.exists()) {
        return false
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

          if (!cursor.moveToFirst()) {
            return false
          }

          val tomados = org.json.JSONArray(cursor.getString(0))

          for (i in 0 until tomados.length()) {
            if (tomados.optString(i) == medicamentoId) {
              return true
            }
          }
        }
      }

      false

    } catch (e: Exception) {
      Log.w(
        "MedHora",
        "Não foi possível verificar o medicamento tomado.",
        e
      )

      false
    }
  }

`;

      const pontoInsercao = "  private fun setupAlarm(";

      if (!codigo.includes(pontoInsercao)) {
        throw new Error(
          "MedHora: ponto de inserção não encontrado."
        );
      }

      codigo = codigo.replace(
        pontoInsercao,
        funcao + pontoInsercao
      );

      fs.writeFileSync(arquivo, codigo, "utf8");

      console.log(
        "MedHora: plugin de controle de notificações aplicado."
      );

      return config;
    },
  ]);
};