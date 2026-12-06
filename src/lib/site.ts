/** Informações do site exibidas no rodapé e nas políticas. */
export const SITE = {
  name: "Family Money",
  developer: "João Artur Melo",
  /**
   * E-mail de contato exibido nas políticas. Configure a variável CONTACT_EMAIL
   * na Vercel (e publique de novo) para mostrá-lo.
   */
  contactEmail: process.env.CONTACT_EMAIL?.trim() || null,
  policiesUpdatedAt: "6 de dezembro de 2026",
};
