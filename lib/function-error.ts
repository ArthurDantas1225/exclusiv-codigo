export async function functionErrorMessage(error: unknown): Promise<string> {
  const details =
    error && typeof error === "object"
      ? (error as { message?: unknown; context?: unknown })
      : {};
  if (details.context instanceof Response) {
    const body: unknown = await details.context
      .clone()
      .json()
      .catch(() => null);
    if (body && typeof body === "object") {
      const response = body as { error?: unknown; message?: unknown };
      const message = [response.error, response.message].find(
        (value): value is string => typeof value === "string" && !!value.trim(),
      );
      if (message) return message;
    }
  }
  if (
    typeof details.message === "string" &&
    details.message !== "Edge Function returned a non-2xx status code"
  ) {
    return details.message;
  }
  return "Não foi possível concluir a venda. Confira os dados e tente novamente.";
}
