/** Informações do site exibidas no rodapé e nas políticas. */
export const SITE = {
  name: "Prospéra System",
  developer: "João Artur Melo",
  /** E-mail de contato exibido nas políticas (a variável CONTACT_EMAIL, se definida, tem prioridade). */
  contactEmail: process.env.CONTACT_EMAIL?.trim() || "joaoarturmelo9@gmail.com",
  policiesUpdatedAt: "9 de dezembro de 2026",
};
