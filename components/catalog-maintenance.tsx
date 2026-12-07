"use client";
import { useEffect } from "react";
import { ArrowUpRight, Sparkles } from "lucide-react";
import Link from "next/link";

export type MaintenanceView = { maintenance: boolean; title: string; message: string; buttonText: string; showWhatsApp: boolean; whatsapp: string; whatsappMessage: string };

export function CatalogMaintenance({ settings }: { settings: MaintenanceView }) {
  useEffect(() => {
    let busy = false;
    const check = async () => {
      if (busy || !navigator.onLine) return;
      busy = true;
      try {
        const response = await fetch("https://rznnojrtgolekdkcvxnv.supabase.co/functions/v1/catalog?view=maintenance", { cache: "no-store" });
        if (response.ok && !(await response.json()).maintenance) window.location.replace("/");
      } catch { /* Keep the maintenance message visible until the service can be reached. */ }
      finally { busy = false; }
    };
    const timer = window.setInterval(() => void check(), 15000);
    document.addEventListener("visibilitychange", check);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, []);
  const contact = settings.showWhatsApp && settings.whatsapp
    ? `https://wa.me/${settings.whatsapp}?text=${encodeURIComponent(settings.whatsappMessage)}` : "";
  return <main className="catalog-maintenance-page">
    <Link className="catalog-maintenance-brand" href="/" aria-label="EXCLUSIV Streetwear"><b aria-hidden="true"><svg viewBox="0 0 100 100"><path d="M28 25h46v12H42v8h26v11H42v8h32v12H28z" /></svg></b><strong>EXCLUSIV<small>STREETWEAR</small></strong></Link>
    <section className="catalog-maintenance-card">
      <span className="catalog-maintenance-icon" aria-hidden="true"><Sparkles size={30} /></span>
      <p className="catalog-maintenance-kicker">EM BREVE, UMA NOVA COLEÇÃO</p>
      <h1>{settings.title}</h1>
      <p className="catalog-maintenance-copy">{settings.message}</p>
      {contact && <a className="catalog-maintenance-cta" href={contact} target="_blank" rel="noopener noreferrer">{settings.buttonText}<ArrowUpRight size={18} /></a>}
    </section>
    <footer>EXCLUSIV <span>·</span> SEU ESTILO, SUA RUA.</footer>
  </main>;
}
