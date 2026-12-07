"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Plus,
  ArrowUpRight,
  Lightbulb,
  Package,
  PackagePlus,
  UserPlus,
  Wallet,
  ShoppingBag,
  Eye,
  EyeOff,
} from "lucide-react";
import { useStore } from "./provider";
import { Card, Stat, Empty } from "./ui";
import { money, day, dateTime } from "@/lib/format";
import { cashBalance } from "@/lib/domain";
import { useMetrics } from "@/lib/metrics";
import { listRemotePendingOrders, type PendingOrder } from "@/lib/pending-orders";
import { stockSummary } from "@/lib/dashboard-summary";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
export function Dashboard() {
  const { data } = useStore();
  const today = day();
  const yesterdayDate = new Date(`${today}T12:00:00-03:00`);
  const yesterday = day(new Date(yesterdayDate.getTime() - 86_400_000));
  const [showSalesValues, setShowSalesValues] = useState(true);
  const [pendingOrders, setPendingOrders] = useState<PendingOrder[] | null>(null);
  const [pendingOrdersError, setPendingOrdersError] = useState(false);
  const { metrics: m, error } = useMetrics(today, today);
  const { metrics: yesterdayMetrics } = useMetrics(yesterday, yesterday);
  const { metrics: month } = useMetrics(today.slice(0, 8) + "01", today);
  const cash = data.cash_sessions.find((s) => s.status === "open");
  const stock = stockSummary(data.products, data.product_variants);
  const stockSegments = [
    { label: "Disponíveis", count: stock.available, color: "#ff8b4a" },
    { label: "Acabando", count: stock.low, color: "#ffd166" },
    { label: "Esgotadas", count: stock.empty, color: "#ff747b" },
    { label: "Sem variação", count: stock.unconfigured, color: "#56c6e8" },
  ];
  const stockTotal = stockSegments.reduce((sum, segment) => sum + segment.count, 0);
  let stockStop = 0;
  const stockGradient = stockTotal
    ? `conic-gradient(${stockSegments.map((segment) => {
      const start = stockStop;
      stockStop += segment.count / stockTotal * 100;
      return `${segment.color} ${start}% ${stockStop}%`;
    }).join(", ")})`
    : "#27313f";
  const pendingTotal = pendingOrders?.reduce((sum, order) => sum + (order.total ?? order.items.reduce((itemSum, item) => itemSum + item.quantity * item.unitPrice, 0)), 0) ?? 0;
  useEffect(() => {
    let active = true;
    const load = () => void listRemotePendingOrders().then((orders) => {
      if (active) { setPendingOrders(orders); setPendingOrdersError(false); }
    }).catch(() => {
      if (active) { setPendingOrders(null); setPendingOrdersError(true); }
    });
    load();
    window.addEventListener("focus", load);
    return () => { active = false; window.removeEventListener("focus", load); };
  }, []);
  const dateLabel = new Intl.DateTimeFormat("pt-BR", { dateStyle: "full", timeZone: "America/Fortaleza" }).format(new Date(`${today}T12:00:00-03:00`));
  const low = data.product_variants
    .filter((v) => v.stock <= v.minimum)
    .sort((a, b) => a.stock - b.stock);
  return (
    <div className="dashboard-page">
      <div className="page-heading dashboard-home-heading"><div><div className="eyebrow">PAINEL DA LOJA</div><h1>Início</h1><p>Resumo da sua loja</p></div></div>
      <section className="dashboard-sales-hero" aria-label="Vendas">
        <div className="dashboard-sales-hero-head"><div><span>HOJE</span><small>{dateLabel}</small></div><button className="icon-button" type="button" aria-label={showSalesValues ? "Ocultar valores das vendas" : "Mostrar valores das vendas"} onClick={() => setShowSalesValues((visible) => !visible)}>{showSalesValues ? <Eye size={20} /> : <EyeOff size={20} />}</button></div>
        <strong className="dashboard-sales-total">{m ? showSalesValues ? money(m.revenue - m.refunds) : "••••••" : "…"}</strong>
        <p>{m ? `em ${m.count} venda${m.count === 1 ? " concluída" : "s concluídas"}` : "Carregando as vendas de hoje"}</p>
        <div className="dashboard-sales-comparison"><span>Ontem <strong>{yesterdayMetrics ? showSalesValues ? money(yesterdayMetrics.revenue - yesterdayMetrics.refunds) : "••••" : "…"}</strong></span><span>Este mês <strong>{month ? showSalesValues ? money(month.revenue - month.refunds) : "••••" : "…"}</strong></span></div>
        <Link className="dashboard-register-sale" href="/app/vender"><Plus size={21} /> Registrar venda</Link>
      </section>
      {error && (
        <div className="banner">
          Não foi possível calcular os indicadores: {error}
        </div>
      )}
      <div className="dashboard-home-overview">
        <Card className="dashboard-panel dashboard-stock-overview">
          <div className="card-head"><div><h2>Estoque</h2><small>{stock.products} produtos ativos</small></div><span className="badge gray">{m?.units ?? "…"} unidades</span></div>
          <div className="dashboard-stock-summary"><div><small>Valor em estoque · custo</small><strong>{m ? money(m.stock_cost) : "…"}</strong></div><Link className="button primary" href="/app/produtos?novo=1"><PackagePlus size={17} /> Produto</Link></div>
          <div className="dashboard-stock-breakdown"><h3>Variações por status</h3><div className="dashboard-stock-chart"><div className="dashboard-stock-donut" role="img" aria-label={stockSegments.map((segment) => `${segment.label}: ${segment.count}`).join(", ")} style={{ background: stockGradient }} /><div className="dashboard-stock-legend">{stockSegments.map((segment) => <div key={segment.label}><i style={{ background: segment.color }} /><span>{segment.label}</span><strong>{segment.count}</strong></div>)}</div></div></div>
          <Link className="button dashboard-stock-link" href="/app/estoque"><Package size={17} /> Visualizar estoque <ArrowUpRight size={17} /></Link>
        </Card>
        <Card className="dashboard-panel dashboard-open-orders">
          <div className="card-head"><h2>Pedidos em aberto</h2>{pendingOrders && <span className="badge gray">{pendingOrders.length}</span>}</div>
          {pendingOrders === null ? <Empty title={pendingOrdersError ? "Pedidos indisponíveis" : "Carregando pedidos"} text={pendingOrdersError ? "Abra a aba Pedidos para tentar novamente." : "Buscando pedidos recentes."} /> : pendingOrders.length ? <>
            <div className="dashboard-open-order-total"><small>Valor em pedidos</small><strong>{money(pendingTotal)}</strong></div>
            {pendingOrders.slice(0, 3).map((order) => <Link className="row" href="/app/pedidos" key={order.id}><div><strong>{order.customerName}</strong><small>{order.items.length} {order.items.length === 1 ? "item" : "itens"} · {order.payment}</small></div><span className="amount">{money(order.total ?? order.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0))}</span></Link>)}
          </> : <Empty title="Nenhum pedido em aberto" text="Novos pedidos do catálogo aparecem aqui." />}
          <Link className="button dashboard-stock-link" href="/app/pedidos"><ShoppingBag size={17} /> Ver pedidos <ArrowUpRight size={17} /></Link>
        </Card>
      </div>
      <div className="stats dashboard-stats dashboard-operational-stats">
        <Stat accent label="Lucro bruto real hoje" value={m ? money(m.revenue - m.cost - m.refunds) : "…"} detail={m ? `Salário estimado: ${money(m.salary ?? 0)}` : "Antes das despesas operacionais"} />
        <Stat label="Caixa em dinheiro" value={cash ? money(cashBalance(data, cash.id)) : "Fechado"} detail={cash ? "Aberto · saldo esperado" : "Abra para começar a vender"} />
      </div>
      <div className="quick-actions">
        <Link href="/app/produtos?novo=1">
          <Package size={18} />
          Novo produto
        </Link>
        <Link href="/app/clientes?novo=1">
          <UserPlus size={18} />
          Novo cliente
        </Link>
        <Link href="/app/financeiro">
          <Wallet size={18} />
          Financeiro
        </Link>
        <Link href="/app/pedidos">
          <ShoppingBag size={18} />
          Pedidos
        </Link>
      </div>
      <div className="dashboard-grid">
        <Card className="dashboard-panel dashboard-revenue-panel">
          <div className="card-head">
            <div>
              <div className="eyebrow">ESTE MÊS</div>
              <h2>O movimento da EXCLUSIV</h2>
            </div>
            <Link href="/app/relatorios">
              Relatórios <ArrowUpRight size={17} />
            </Link>
          </div>
          <strong style={{ font: "600 30px monospace" }}>
            {month ? money(month.revenue - month.refunds) : "…"}
          </strong>
          <div className="chart">
            {month?.daily.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={month.daily}>
                  <defs>
                    <linearGradient id="revenue" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="#ff6b35"
                        stopOpacity={0.25}
                      />
                      <stop offset="100%" stopColor="#ff6b35" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#27313f" />
                  <XAxis
                    dataKey="day"
                    tickFormatter={(v) => String(v).slice(8)}
                    axisLine={false}
                    tickLine={false}
                    stroke="#a0abba"
                  />
                  <Tooltip
                    formatter={(v) => money(Number(v))}
                    contentStyle={{
                      background: "#19212c",
                      border: "1px solid #384354",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Vendas"
                    stroke="#ff6b35"
                    fill="url(#revenue)"
                    strokeWidth={3}
                    dot={{ fill: "#ff6b35", r: 4 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <Empty
                title="Seu mês começa aqui"
                text="As vendas registradas aparecem neste gráfico."
              />
            )}
          </div>
        </Card>
        <Card className="dashboard-panel dashboard-attention-panel">
          <div className="card-head">
            <h2>Precisa de atenção</h2>
            <Link href="/app/alertas">Ver tudo <ArrowUpRight size={16} /></Link>
          </div>
          <Link href="/app/estoque" className="row">
            <div>
              <strong>Estoque para repor</strong>
              <small>SKUs no mínimo ou abaixo</small>
            </div>
            <span className="badge warning">{m?.low_stock ?? "…"} SKUs</span>
          </Link>
          <Link href="/app/financeiro/receber" className="row">
            <div>
              <strong>Contas a receber</strong>
              <small>Saldo em conta dos clientes</small>
            </div>
            <span className="amount">{m ? money(m.receivable) : "…"}</span>
          </Link>
          <Link href="/app/crm" className="row">
            <div>
              <strong>Retomar conversas</strong>
              <small>Lembretes até hoje</small>
            </div>
            <span className="badge gray">
              {
                data.crm_tasks.filter(
                  (t) => t.status === "pending" && t.due_date <= today,
                ).length
              }
            </span>
          </Link>
          <Link href="/app/financeiro/caixa" className="row">
            <div>
              <strong>{cash ? "Conferir o caixa" : "Abrir caixa"}</strong>
              <small>
                {cash
                  ? "Entradas, saídas e fechamento"
                  : "Comece a operação do dia"}
              </small>
            </div>
            <ArrowUpRight size={20} />
          </Link>
        </Card>
      </div>
      {low.length > 0 && (
        <div className="insight">
          <Lightbulb size={23} />
          <div>
            <strong>Uma reposição pode fazer a próxima venda.</strong>
            <p>
              {low.length} SKU{low.length > 1 ? "s estão" : " está"} no estoque
              mínimo entre os registros carregados. Confira tamanhos e cores
              antes do próximo pedido.
            </p>
          </div>
        </div>
      )}
      <div className="dashboard-grid">
        <Card className="dashboard-panel dashboard-sales-panel">
          <div className="card-head">
            <h2>Últimas vendas</h2>
            <Link href="/app/vendas">Histórico <ArrowUpRight size={16} /></Link>
          </div>
          {data.sales.length ? (
            data.sales.slice(0, 5).map((s) => (
              <Link href={"/app/vendas/" + s.id} className="row" key={s.id}>
                <div>
                  <strong>
                    #{s.number} ·{" "}
                    {data.customers.find((c) => c.id === s.customer_id)?.name ??
                      "Consumidor final"}
                  </strong>
                  <small>{dateTime(s.created_at)}</small>
                </div>
                <span className="amount">{money(s.total)}</span>
              </Link>
            ))
          ) : (
            <Empty
              title="Nenhuma venda ainda"
              text="Registre a primeira venda para começar."
            />
          )}
        </Card>
        <Card className="dashboard-panel dashboard-stock-panel">
          <div className="card-head">
            <h2>De olho no estoque</h2>
            <Link href="/app/estoque">Ver estoque <ArrowUpRight size={16} /></Link>
          </div>
          {low.length ? (
            low.slice(0, 4).map((v) => (
              <Link
                href={"/app/produtos/" + v.product_id}
                className="row"
                key={v.id}
              >
                <div>
                  <strong>
                    {data.products.find((p) => p.id === v.product_id)?.name}
                  </strong>
                  <small>
                    {v.color} / {v.size}
                  </small>
                </div>
                <span className="badge warning">{v.stock} un.</span>
              </Link>
            ))
          ) : (
            <Empty
              title="Estoque sem alertas"
              text="Os SKUs carregados estão acima do mínimo."
            />
          )}
        </Card>
      </div>
    </div>
  );
}
