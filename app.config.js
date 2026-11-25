module.exports = ({ config }) => {
  const teste = process.env.MEDHORA_TESTE === "1";

  return {
    ...config,
    name: teste ? "MedHora Teste" : config.name,
    scheme: teste ? "medhora-teste" : config.scheme,
    android: {
      ...config.android,
      package: teste
        ? "com.jcorreiacarvalho.medhora.teste"
        : config.android.package,
    },
  };
};
