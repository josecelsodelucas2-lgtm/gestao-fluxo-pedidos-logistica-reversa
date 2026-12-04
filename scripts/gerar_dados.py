import csv
import os
import random
from datetime import datetime, timedelta

random.seed(42)
os.makedirs("data", exist_ok=True)

TOTAL_PEDIDOS = 500
DATA_INICIO = datetime(2026, 10, 1, 8, 0)

CLIENTES = [
    "Supermercados Vale Verde", "Atacadão Central", "Rede FarmaVida",
    "Distribuidora Horizonte", "Mercado Bom Preço", "Empório Paulista",
    "Comercial Estrela", "Lojao das Utilidades", "Magazine Regional",
    "Restaurante & Grill Sabor"
]

CANAIS = ["B2B Portal", "EDI Automático", "Televendas", "E-commerce Corporativo"]

TRANSPORTADORAS = [
    "LogExpress Brasil",
    "CargoMaster",
    "TransRápido Sul",
    "Frota Própria"
]

CATEGORIAS_PRODUTO = [
    ("Alimentos Secos", 450.00),
    ("Bebidas", 780.00),
    ("Higiene e Limpeza", 520.00),
    ("Descartáveis", 310.00),
    ("Utilidades Domésticas", 940.00)
]

MOTIVOS_REVERSA = [
    "Avaria no Transporte",
    "Pedido Faturado Incorretamente",
    "Atraso Crítico na Entrega",
    "Desistência do Cliente",
    "Divergência de Quantidade (Falta)"
]

ACOES_REVERSA = {
    "Avaria no Transporte": "Descarte / Perda Total",
    "Pedido Faturado Incorretamente": "Reintegração ao Estoque",
    "Atraso Crítico na Entrega": "Reintegração ao Estoque",
    "Desistência do Cliente": "Reintegração ao Estoque",
    "Divergência de Quantidade (Falta)": "Ajuste de Inventário e Reenvio"
}

def gerar_operacao(base_dir="."):
    pedidos = []
    reversa = []
    id_reversa_seq = 1

    for i in range(1, TOTAL_PEDIDOS + 1):
        pedido_id = f"PED-{2026}{i:04d}"
        cliente = random.choice(CLIENTES)
        canal = random.choice(CANAIS)
        transportadora = random.choice(TRANSPORTADORAS)
        categoria, valor_base = random.choice(CATEGORIAS_PRODUTO)

        qtd_itens = random.randint(5, 80)
        valor_total = round(valor_base * (qtd_itens / 10) * random.uniform(0.9, 1.15), 2)

        dias_offset = random.randint(0, 60)
        hora_offset = random.randint(0, 9)
        dt_agendamento = DATA_INICIO + timedelta(days=dias_offset, hours=hora_offset, minutes=random.randint(0, 59))
        dia_semana = dt_agendamento.weekday()

        horas_sla = 48 if dia_semana < 3 else 72
        dt_prazo_sla = dt_agendamento + timedelta(hours=horas_sla)

        tempo_separacao_h = random.uniform(2.0, 10.0)
        dt_separacao = dt_agendamento + timedelta(hours=tempo_separacao_h)

        # Gargalo 1: Retenção na doca às sextas-feiras
        if dia_semana == 4 and random.random() < 0.35:
            tempo_expedicao_h = random.uniform(28.0, 48.0)
        else:
            tempo_expedicao_h = random.uniform(4.0, 18.0)

        dt_expedicao = dt_separacao + timedelta(hours=tempo_expedicao_h)
        rand_status = random.random()

        if dias_offset >= 59:
            status_pedido = random.choice(["Agendado", "Em Separação", "Expedido"])
            dt_entrega_real = ""
            sla_cumprido = "Em Andamento"
            lead_time_horas = ""
        elif rand_status < 0.05:
            status_pedido = "Cancelado"
            dt_entrega_real = ""
            sla_cumprido = "Não Aplicável"
            lead_time_horas = ""

            reversa.append({
                "reversa_id": f"REV-{id_reversa_seq:04d}",
                "pedido_id": pedido_id,
                "cliente": cliente,
                "transportadora": transportadora,
                "tipo_ocorrencia": "Cancelamento",
                "motivo": random.choice(["Desistência do Cliente", "Pedido Faturado Incorretamente"]),
                "data_solicitacao": (dt_separacao + timedelta(hours=2)).strftime("%Y-%m-%d %H:%M"),
                "custo_operacional_reversa": round(valor_total * 0.04, 2),
                "destino_mercadoria": "Cancelado antes da expedição",
                "status_reversa": "Concluído"
            })
            id_reversa_seq += 1
        else:
            tempo_transito_h = random.uniform(8.0, 36.0)
            dt_entrega = dt_expedicao + timedelta(hours=tempo_transito_h)
            dt_entrega_real = dt_entrega.strftime("%Y-%m-%d %H:%M")

            lead_time = round((dt_entrega - dt_agendamento).total_seconds() / 3600, 1)
            lead_time_horas = lead_time
            no_prazo = dt_entrega <= dt_prazo_sla
            sla_cumprido = "No Prazo" if no_prazo else "Atrasado"

            # Gargalo 2: Avarias na transportadora TransRápido Sul
            chance_devolucao = 0.04
            if transportadora == "TransRápido Sul":
                chance_devolucao = 0.18
            elif not no_prazo:
                chance_devolucao = 0.14

            if random.random() < chance_devolucao:
                status_pedido = "Devolvido"
                if transportadora == "TransRápido Sul":
                    motivo = "Avaria no Transporte"
                elif not no_prazo:
                    motivo = "Atraso Crítico na Entrega"
                else:
                    motivo = random.choice(MOTIVOS_REVERSA)

                reversa.append({
                    "reversa_id": f"REV-{id_reversa_seq:04d}",
                    "pedido_id": pedido_id,
                    "cliente": cliente,
                    "transportadora": transportadora,
                    "tipo_ocorrencia": "Devolução Total",
                    "motivo": motivo,
                    "data_solicitacao": (dt_entrega + timedelta(hours=random.randint(1, 24))).strftime("%Y-%m-%d %H:%M"),
                    "custo_operacional_reversa": round(valor_total * 0.12 + 35.0, 2),
                    "destino_mercadoria": ACOES_REVERSA[motivo],
                    "status_reversa": random.choice(["Concluído", "Concluído", "Em Triagem"])
                })
                id_reversa_seq += 1
            else:
                status_pedido = "Entregue"

        pedidos.append({
            "pedido_id": pedido_id,
            "cliente": cliente,
            "canal_venda": canal,
            "categoria": categoria,
            "qtd_itens": qtd_itens,
            "valor_total": valor_total,
            "transportadora": transportadora,
            "data_agendamento": dt_agendamento.strftime("%Y-%m-%d %H:%M"),
            "dia_semana_agendamento": ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"][dia_semana],
            "data_separacao": dt_separacao.strftime("%Y-%m-%d %H:%M"),
            "data_expedicao": dt_expedicao.strftime("%Y-%m-%d %H:%M"),
            "prazo_sla": dt_prazo_sla.strftime("%Y-%m-%d %H:%M"),
            "data_entrega_real": dt_entrega_real,
            "lead_time_horas": lead_time_horas,
            "status_pedido": status_pedido,
            "sla_status": sla_cumprido
        })

    pasta_data = os.path.join(base_dir, "data")
    os.makedirs(pasta_data, exist_ok=True)

    with open(os.path.join(pasta_data, "pedidos_operacionais.csv"), mode="w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=pedidos[0].keys())
        writer.writeheader()
        writer.writerows(pedidos)

    with open(os.path.join(pasta_data, "logistica_reversa.csv"), mode="w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=reversa[0].keys())
        writer.writeheader()
        writer.writerows(reversa)

if __name__ == "__main__":
    gerar_operacao()
