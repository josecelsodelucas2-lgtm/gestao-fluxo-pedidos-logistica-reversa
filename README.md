# Logistics Control Tower — Fluxo de Pedidos & Logística Reversa

Sistema integrado de controle operacional ponta a ponta (do agendamento à entrega final), monitoramento de SLA/OTIF, gestão de logística reversa e diagnóstico de melhoria contínua.

🔗 **Acesse o Dashboard Interativo:** [Abrir Painel Online](https://josecelsodelucas2-lgtm.github.io/gestao-fluxo-pedidos-logistica-reversa/dashboard/)

## Escopo Operacional Atendido
- **Controle do Fluxo de Pedidos:** Acompanhamento desde o agendamento, separação e expedição até a entrega final, garantindo visibilidade de prazos e cumprimento de SLA.
- **Relatórios Gerenciais & Dashboards:** Painel executivo com cálculo automático de OTIF (On-Time In-Full), Lead Time médio, filtros dinâmicos e exportação de relatórios em CSV.
- **Logística Reversa, Devoluções e Cancelamentos:** Rastreamento de ocorrências por motivo, custo operacional da reversa e destinação de estoque.
- **Melhoria Contínua:** Identificação automatizada de gargalos operacionais acompanhada de plano de ação estruturado.

## Estrutura do Projeto
- `data/`: Bases operacionais em CSV (`pedidos_operacionais.csv` e `logistica_reversa.csv`)
- `scripts/`: Simulador de operação e gargalos em Python (`gerar_dados.py`)
- `dashboard/`: Interface web responsiva (`index.html`, `style.css`, `app.js` + Chart.js)
- `docs/`: Plano de ação e análise de melhoria contínua (`plano_melhoria_continua.md`)

## Como Executar Localmente
1. Execute `python scripts/gerar_dados.py` para gerar os arquivos CSV na pasta `data/`.
2. Abra `dashboard/index.html` no navegador ou acesse via GitHub Pages.
