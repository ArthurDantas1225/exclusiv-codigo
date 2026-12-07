export type CatalogPublication = {
  active: boolean;
  title: string;
  message: string;
  buttonText: string;
  showWhatsApp: boolean;
};

export const defaultCatalogPublication: CatalogPublication = {
  active: true,
  title: "🔧 ESTAMOS PREPARANDO NOVIDADES!",
  message: "Nosso catálogo está temporariamente em manutenção.\n\nEstamos atualizando nossos produtos, organizando o estoque e preparando novas peças para vocês! 🔥\n\nEm breve estaremos de volta com muitas novidades!\n\nEnquanto isso, você pode falar diretamente com a nossa equipe pelo WhatsApp.",
  buttonText: "FALAR NO WHATSAPP",
  showWhatsApp: true,
};

export function normalizeCatalogWhatsApp(value: unknown): string {
  if (typeof value !== "string") return "";
  const digits = value.replace(/[^0-9]/g, "");
  const international = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return international.length >= 12 && international.length <= 15 ? international : "";
}

export function parseCatalogPublication(value: unknown): CatalogPublication {
  if (typeof value !== "string") return defaultCatalogPublication;
  try {
    const input = JSON.parse(value) as Partial<CatalogPublication>;
    return {
      active: typeof input.active === "boolean" ? input.active : true,
      title: typeof input.title === "string" && input.title.trim() ? input.title.trim().slice(0, 120) : defaultCatalogPublication.title,
      message: typeof input.message === "string" && input.message.trim() ? input.message.trim().slice(0, 1200) : defaultCatalogPublication.message,
      buttonText: typeof input.buttonText === "string" && input.buttonText.trim() ? input.buttonText.trim().slice(0, 50) : defaultCatalogPublication.buttonText,
      showWhatsApp: input.showWhatsApp !== false,
    };
  } catch {
    return defaultCatalogPublication;
  }
}
