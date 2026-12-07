"use client";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "./provider";
import { Card } from "./ui";

type Publication = { active: boolean; title: string; message: string; buttonText: string; showWhatsApp: boolean };
const defaults: Publication = {
  active: true,
  title: "🔧 ESTAMOS PREPARANDO NOVIDADES!",
  message: "Nosso catálogo está temporariamente em manutenção.\n\nEstamos atualizando nossos produtos, organizando o estoque e preparando novas peças para vocês! 🔥\n\nEm breve estaremos de volta com muitas novidades!\n\nEnquanto isso, você pode falar diretamente com a nossa equipe pelo WhatsApp.",
  buttonText: "FALAR NO WHATSAPP",
  showWhatsApp: true,
};
function parse(value: string): Publication {
  try {
    const item = JSON.parse(value) as Partial<Publication>;
    return { ...defaults, ...item, active: typeof item.active === "boolean" ? item.active : true };
  } catch { return defaults; }
}
function normalizeWhatsApp(value: string) {
  const digits = value.replace(/[^0-9]/g, "");
  const international = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return international.length >= 12 && international.length <= 15 ? international : "";
}

export function CatalogStatusSettings() {
  const { data, run, busy } = useStore();
  const stored = data.app_settings.find((item) => item.key === "catalog_publication")?.value ?? "";
  const [config, setConfig] = useState(() => parse(stored));
  const [message, setMessage] = useState("");
  const phone = normalizeWhatsApp(data.app_settings.find((item) => item.key === "whatsapp")?.value ?? "");
  useEffect(() => { setConfig(parse(stored)); }, [stored]);
  const previewUrl = useMemo(() => phone ? `https://wa.me/${phone}?text=${encodeURIComponent("Olá! Vi que o catálogo da Exclusiv está em manutenção e gostaria de saber mais sobre os produtos disponíveis.")}` : "", [phone]);
  async function save(next = config) {
    const result = await run("setting", { key: "catalog_publication", value: JSON.stringify(next) });
    if (result) setMessage("Status do catálogo atualizado.");
    else setMessage("Não foi possível salvar. Verifique sua conexão e tente novamente.");
  }
  function update<K extends keyof Publication>(key: K, value: Publication[K]) {
    setConfig((current) => ({ ...current, [key]: value }));
    setMessage("");
  }
  return <div className="catalog-status-layout">
    <Card>
      <h2>Status do Catálogo</h2>
      <p className="fine">Pause a vitrine pública sem interromper o ERP. Os pedidos já registrados continuam preservados.</p>
      <label className="catalog-status-switch">
        <span><strong>{config.active ? "Catálogo ativo" : "Catálogo em manutenção"}</strong><small>{config.active ? "Clientes podem navegar e fazer pedidos." : "A vitrine pública está temporariamente fechada."}</small></span>
        <input aria-label="Ativar ou desativar catálogo público" type="checkbox" checked={config.active} disabled={busy} onChange={(event) => {
          const next = { ...config, active: event.target.checked };
          setConfig(next); setMessage(""); void save(next);
        }} />
      </label>
      <div className="catalog-status-fields">
        <label className="field"><span>Título da página</span><input maxLength={120} value={config.title} onChange={(event) => update("title", event.target.value)} /></label>
        <label className="field"><span>Mensagem principal</span><textarea maxLength={1200} rows={6} value={config.message} onChange={(event) => update("message", event.target.value)} /></label>
        <label className="field"><span>Texto do botão</span><input maxLength={50} value={config.buttonText} onChange={(event) => update("buttonText", event.target.value)} /></label>
        <label className="catalog-status-check"><input type="checkbox" checked={config.showWhatsApp} onChange={(event) => update("showWhatsApp", event.target.checked)} /><span>Mostrar botão do WhatsApp</span></label>
      </div>
      {config.showWhatsApp && !previewUrl && <p className="fine" role="status">Configure o número oficial em Configurações &gt; Loja para exibir o botão de contato.</p>}
      <button type="button" className="primary" disabled={busy} onClick={() => void save()}>{busy ? "Salvando…" : "Salvar personalização"}</button>
      {message && <p className="fine" role="status">{message}</p>}
    </Card>
    <Card className="catalog-status-preview-wrap">
      <h2>Prévia da manutenção</h2>
      <p className="fine">Prévia das alterações atuais; salve para publicar as mudanças.</p>
      <section className="catalog-maintenance-preview" aria-label="Prévia da página de manutenção">
        <span className="catalog-maintenance-brand"><b aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M28 25h46v12H42v8h26v11H42v8h32v12H28z" /></svg></b><strong>EXCLUSIV<small>STREETWEAR</small></strong></span>
        <span className="catalog-maintenance-icon" aria-hidden="true">✦</span>
        <h3>{config.title || defaults.title}</h3>
        <p>{config.message || defaults.message}</p>
        {config.showWhatsApp && previewUrl && <a className="primary" href={previewUrl} target="_blank" rel="noreferrer">{config.buttonText || defaults.buttonText}</a>}
        <small>SEU ESTILO, SUA RUA.</small>
      </section>
    </Card>
  </div>;
}
