import React, { useEffect, useState } from "react";
import { Banner } from "../../src/components/ui/banner";
import { Button } from "../../src/components/ui/button";
import { CabecalhoDePagina } from "../../src/components/ui/cabecalho-de-pagina";
import { CampoTexto } from "../../src/components/ui/campos";
import { Card, CardContent } from "../../src/components/ui/card";
import { api } from "../../src/services/api";

export default function SessaoAdminPage() {
  const [limites, setLimites] = useState({ min: 5, max: 480 });
  const [minutos, setMinutos] = useState("30");
  const [msg, setMsg] = useState(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    api.get("/session/config")
      .then(({ data }) => { setMinutos(String(data.idle_timeout_minutes)); setLimites({ min: data.min, max: data.max }); })
      .catch(() => setMsg({ tom: "perigo", texto: "Não foi possível carregar a configuração." }));
  }, []);

  const valor = Number(minutos);
  const invalido = !Number.isInteger(valor) || valor < limites.min || valor > limites.max;

  const salvar = async (e) => {
    e.preventDefault();
    setMsg(null);
    setSalvando(true);
    try {
      await api.put("/session/config", { idle_timeout_minutes: valor });
      setMsg({ tom: "sucesso", texto: "Tempo de inatividade salvo." });
    } catch (err) {
      setMsg({ tom: "perigo", texto: err?.response?.data?.message || "Não foi possível salvar." });
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <CabecalhoDePagina titulo="Sessão" subtitulo="Defina por quanto tempo sem atividade o usuário é deslogado. Cada usuário só pode estar logado em um dispositivo por vez." />
      {msg && <div className="mb-4"><Banner tom={msg.tom} onDispensar={() => setMsg(null)}>{msg.texto}</Banner></div>}
      <Card>
        <CardContent>
          <form onSubmit={salvar} className="grid gap-4">
            <CampoTexto id="sessao-min" label="Minutos sem atividade até deslogar" type="number" min={limites.min} max={limites.max} value={minutos}
              onChange={(e) => setMinutos(e.target.value)}
              erro={invalido ? `Informe um número inteiro de ${limites.min} a ${limites.max}.` : null}
              dica="Vale para todos os usuários a partir da próxima requisição. O padrão é 30 minutos." />
            <div><Button type="submit" disabled={salvando || invalido}>{salvando ? "Salvando..." : "Salvar"}</Button></div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
