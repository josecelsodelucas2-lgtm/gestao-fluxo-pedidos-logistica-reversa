let dadosPedidos = [];
let dadosReversa = [];
let charts = {};

function parseCSV(texto) {
  const linhas = texto.trim().split(/\r?\n/);
  const cabecalhos = linhas[0].split(",");
  return linhas.slice(1).map((linha) => {
    const valores = linha.split(",");
    const obj = {};
    cabecalhos.forEach((h, idx) => {
      obj[h.trim()] = (valores[idx] || "").trim();
    });
    return obj;
  });
}

function gerarFallbackEmbutido() {
  const transportadoras = ["LogExpress Brasil", "CargoMaster", "TransRápido Sul", "Frota Própria"];
  const clientes = ["Supermercados Vale Verde", "Atacadão Central", "Rede FarmaVida", "Distribuidora Horizonte", "Empório Paulista"];
  const dias = ["Seg", "Ter", "Qua", "Qui", "Sex"];
  const motivos = ["Avaria no Transporte", "Atraso Crítico na Entrega", "Pedido Faturado Incorretamente", "Desistência do Cliente"];

  const pedidos = [];
  const reversa = [];
  let revSeq = 1;

  for (let i = 1; i <= 180; i++) {
    const id = `PED-2026${String(i).padStart(4, "0")}`;
    const transp = transportadoras[i % transportadoras.length];
    const dia = dias[i % dias.length];
    const cliente = clientes[i % clientes.length];
    const valor = (450 + (i * 37) % 2400).toFixed(2);

    const atrasado = (dia === "Sex" && i % 3 === 0) || (i % 13 === 0);
    const devolvido = (transp === "TransRápido Sul" && i % 5 === 0) || (atrasado && i % 4 === 0);
    const cancelado = i % 23 === 0;

    let status = "Entregue";
    let sla = atrasado ? "Atrasado" : "No Prazo";
    let leadTime = atrasado ? (58 + (i % 18)).toFixed(1) : (26 + (i % 16)).toFixed(1);

    if (cancelado) {
      status = "Cancelado";
      sla = "Não Aplicável";
      leadTime = "";
      reversa.push({
        reversa_id: `REV-${String(revSeq++).padStart(4, "0")}`,
        pedido_id: id,
        cliente,
        transportadora: transp,
        tipo_ocorrencia: "Cancelamento",
        motivo: "Desistência do Cliente",
        destino_mercadoria: "Cancelado antes da expedição",
        custo_operacional_reversa: (valor * 0.04).toFixed(2),
        status_reversa: "Concluído"
      });
    } else if (devolvido) {
      status = "Devolvido";
      const motivo = transp === "TransRápido Sul" ? "Avaria no Transporte" : motivos[i % motivos.length];
      reversa.push({
        reversa_id: `REV-${String(revSeq++).padStart(4, "0")}`,
        pedido_id: id,
        cliente,
        transportadora: transp,
        tipo_ocorrencia: "Devolução Total",
        motivo,
        destino_mercadoria: motivo === "Avaria no Transporte" ? "Descarte / Perda Total" : "Reintegração ao Estoque",
        custo_operacional_reversa: (valor * 0.12 + 35).toFixed(2),
        status_reversa: i % 2 === 0 ? "Concluído" : "Em Triagem"
      });
    }

    pedidos.push({
      pedido_id: id,
      cliente,
      valor_total: valor,
      transportadora: transp,
      data_agendamento: `2026-11-${String((i % 28) + 1).padStart(2, "0")} 09:30`,
      dia_semana_agendamento: dia,
      prazo_sla: `2026-11-${String((i % 28) + 1).padStart(2, "0")} 18:00`,
      lead_time_horas: leadTime,
      status_pedido: status,
      sla_status: sla
    });
  }
  return { pedidos, reversa };
}

async function inicializarDados() {
  try {
    const [resPed, resRev] = await Promise.all([
      fetch("../data/pedidos_operacionais.csv"),
      fetch("../data/logistica_reversa.csv")
    ]);

    if (!resPed.ok || !resRev.ok) throw new Error("CSV externo indisponível");

    dadosPedidos = parseCSV(await resPed.text());
    dadosReversa = parseCSV(await resRev.text());
  } catch (e) {
    const fallback = gerarFallbackEmbutido();
    dadosPedidos = fallback.pedidos;
    dadosReversa = fallback.reversa;
  }

  popularSelectTransportadoras();
  atualizarPainel();
}

function popularSelectTransportadoras() {
  const select = document.getElementById("filtroTransportadora");
  const unicas = [...new Set(dadosPedidos.map((p) => p.transportadora))];
  select.innerHTML = `<option value="TODAS">Todas as Transportadoras</option>`;
  unicas.forEach((t) => {
    select.innerHTML += `<option value="${t}">${t}</option>`;
  });
}

function filtrarDados() {
  const transp = document.getElementById("filtroTransportadora").value;
  const status = document.getElementById("filtroStatus").value;
  const dia = document.getElementById("filtroDia").value;
  const busca = document.getElementById("buscaPedido").value.toLowerCase();

  const pedidosFiltrados = dadosPedidos.filter((p) => {
    const matchTransp = transp === "TODAS" || p.transportadora === transp;
    const matchStatus = status === "TODOS" || p.status_pedido === status;
    const matchDia = dia === "TODOS" || p.dia_semana_agendamento === dia;
    const matchBusca =
      !busca ||
      p.pedido_id.toLowerCase().includes(busca) ||
      p.cliente.toLowerCase().includes(busca);
    return matchTransp && matchStatus && matchDia && matchBusca;
  });

  const idsFiltrados = new Set(pedidosFiltrados.map((p) => p.pedido_id));
  const reversaFiltrada = dadosReversa.filter((r) => idsFiltrados.has(r.pedido_id));

  return { pedidosFiltrados, reversaFiltrada };
}

function atualizarPainel() {
  const { pedidosFiltrados, reversaFiltrada } = filtrarDados();

  const totalPedidos = pedidosFiltrados.length;
  const valorTotal = pedidosFiltrados.reduce((acc, p) => acc + parseFloat(p.valor_total || 0), 0);

  const avaliaveis = pedidosFiltrados.filter((p) => p.sla_status === "No Prazo" || p.sla_status === "Atrasado");
  const noPrazo = avaliaveis.filter((p) => p.sla_status === "No Prazo").length;
  const otif = avaliaveis.length ? (noPrazo / avaliaveis.length) * 100 : 0;

  const comLeadTime = pedidosFiltrados.filter((p) => p.lead_time_horas !== "");
  const leadTimeMedio = comLeadTime.length
    ? comLeadTime.reduce((acc, p) => acc + parseFloat(p.lead_time_horas), 0) / comLeadTime.length
    : 0;

  const taxaReversa = totalPedidos ? (reversaFiltrada.length / totalPedidos) * 100 : 0;
  const custoReversa = reversaFiltrada.reduce((acc, r) => acc + parseFloat(r.custo_operacional_reversa || 0), 0);

  document.getElementById("kpiTotalPedidos").textContent = totalPedidos;
  document.getElementById("kpiValorTotal").textContent = valorTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) + " movimentados";
  document.getElementById("kpiOtif").textContent = `${otif.toFixed(1)}%`;
  document.getElementById("kpiOtifDetalhe").textContent = `${noPrazo} de ${avaliaveis.length} pedidos no prazo (Meta: 95%)`;
  document.getElementById("kpiLeadTime").textContent = `${leadTimeMedio.toFixed(1)}h`;
  document.getElementById("kpiTaxaReversa").textContent = `${taxaReversa.toFixed(1)}%`;
  document.getElementById("kpiCustoReversa").textContent = `Custo: ${custoReversa.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`;

  gerarDiagnosticoAutomatico(pedidosFiltrados, reversaFiltrada);
  renderizarTabelas(pedidosFiltrados, reversaFiltrada);
  renderizarGraficos(pedidosFiltrados, reversaFiltrada);
}

function gerarDiagnosticoAutomatico(pedidos, reversas) {
  const sextaAtrasos = pedidos.filter((p) => p.dia_semana_agendamento === "Sex" && p.sla_status === "Atrasado").length;
  const avarias = reversas.filter((r) => r.motivo === "Avaria no Transporte").length;

  let mensagem = `Operação monitorada com ${pedidos.length} pedidos. `;
  if (sextaAtrasos > 0) {
    mensagem += `Alerta de gargalo: detectados ${sextaAtrasos} atrasos em agendamentos de Sexta-feira (recomendação: antecipar janela de corte para 13h30). `;
  }
  if (avarias > 0) {
    mensagem += `Atenção na reversa: ${avarias} devoluções por avaria no transporte identificadas.`;
  }
  document.getElementById("insightTexto").textContent = mensagem;
}

function renderizarTabelas(pedidos, reversas) {
  const tbodyPed = document.getElementById("tbodyPedidos");
  tbodyPed.innerHTML = pedidos
    .slice(0, 80)
    .map((p) => {
      const badgeSla =
        p.sla_status === "No Prazo"
          ? "badge-ok"
          : p.sla_status === "Atrasado"
          ? "badge-err"
          : "badge-warn";
      return `
        <tr>
          <td><strong>${p.pedido_id}</strong></td>
          <td>${p.cliente}</td>
          <td>${p.transportadora}</td>
          <td>${p.data_agendamento} (${p.dia_semana_agendamento})</td>
          <td>${p.prazo_sla}</td>
          <td>${p.lead_time_horas ? p.lead_time_horas + "h" : "-"}</td>
          <td>${p.status_pedido}</td>
          <td><span class="badge ${badgeSla}">${p.sla_status}</span></td>
        </tr>`;
    })
    .join("");

  const tbodyRev = document.getElementById("tbodyReversa");
  tbodyRev.innerHTML = reversas
    .map((r) => {
      const badgeStatus = r.status_reversa === "Concluído" ? "badge-ok" : "badge-warn";
      return `
        <tr>
          <td><strong>${r.reversa_id}</strong></td>
          <td>${r.pedido_id}</td>
          <td>${r.cliente}</td>
          <td>${r.transportadora}</td>
          <td>${r.tipo_ocorrencia}</td>
          <td>${r.motivo}</td>
          <td>${r.destino_mercadoria}</td>
          <td>R$ ${parseFloat(r.custo_operacional_reversa).toFixed(2)}</td>
          <td><span class="badge ${badgeStatus}">${r.status_reversa}</span></td>
        </tr>`;
    })
    .join("");
}

function renderizarGraficos(pedidos, reversas) {
  Object.values(charts).forEach((c) => c.destroy());

  const diasOrdem = ["Seg", "Ter", "Qua", "Qui", "Sex"];
  const noPrazoDia = diasOrdem.map((d) => pedidos.filter((p) => p.dia_semana_agendamento === d && p.sla_status === "No Prazo").length);
  const atrasadoDia = diasOrdem.map((d) => pedidos.filter((p) => p.dia_semana_agendamento === d && p.sla_status === "Atrasado").length);

  charts.slaDia = new Chart(document.getElementById("chartSlaDia"), {
    type: "bar",
    data: {
      labels: diasOrdem,
      datasets: [
        { label: "No Prazo", data: noPrazoDia, backgroundColor: "#22c55e" },
        { label: "Atrasado", data: atrasadoDia, backgroundColor: "#ef4444" }
      ]
    },
    options: { responsive: true, scales: { x: { stacked: true }, y: { stacked: true } } }
  });

  const transps = [...new Set(pedidos.map((p) => p.transportadora))];
  const entreguesTransp = transps.map((t) => pedidos.filter((p) => p.transportadora === t && p.status_pedido === "Entregue").length);
  const devolvidosTransp = transps.map((t) => pedidos.filter((p) => p.transportadora === t && p.status_pedido === "Devolvido").length);

  charts.transp = new Chart(document.getElementById("chartTransportadora"), {
    type: "bar",
    data: {
      labels: transps,
      datasets: [
        { label: "Entregues", data: entreguesTransp, backgroundColor: "#38bdf8" },
        { label: "Devolvidos", data: devolvidosTransp, backgroundColor: "#ef4444" }
      ]
    },
    options: { responsive: true }
  });

  const contagemMotivos = {};
  reversas.forEach((r) => {
    contagemMotivos[r.motivo] = (contagemMotivos[r.motivo] || 0) + 1;
  });

  charts.reversa = new Chart(document.getElementById("chartReversa"), {
    type: "doughnut",
    data: {
      labels: Object.keys(contagemMotivos),
      datasets: [{
        data: Object.values(contagemMotivos),
        backgroundColor: ["#ef4444", "#eab308", "#38bdf8", "#a855f7", "#22c55e"]
      }]
    },
    options: { responsive: true }
  });
}

["filtroTransportadora", "filtroStatus", "filtroDia"].forEach((id) => {
  document.getElementById(id).addEventListener("change", atualizarPainel);
});
document.getElementById("buscaPedido").addEventListener("input", atualizarPainel);

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

document.getElementById("csvUpload").addEventListener("change", async (e) => {
  for (const file of e.target.files) {
    const texto = await file.text();
    if (file.name.includes("pedidos")) dadosPedidos = parseCSV(texto);
    if (file.name.includes("reversa")) dadosReversa = parseCSV(texto);
  }
  popularSelectTransportadoras();
  atualizarPainel();
});

document.getElementById("btnExportar").addEventListener("click", () => {
  const { pedidosFiltrados } = filtrarDados();
  if (!pedidosFiltrados.length) return;
  const cabecalho = Object.keys(pedidosFiltrados[0]).join(",");
  const linhas = pedidosFiltrados.map((p) => Object.values(p).join(","));
  const blob = new Blob([[cabecalho, ...linhas].join("\n")], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "relatorio_gerencial_operacional.csv";
  link.click();
});

inicializarDados();
