-- O site passou a usar outra conta da Stripe. Os clientes, assinaturas e
-- pagamentos guardados eram da conta anterior (só testes) e não existem na
-- nova: todo mundo começa do zero na conta nova, na primeira compra.
DELETE FROM "PlanPayment";

UPDATE "FamilyPlan"
SET "stripeCustomerId" = NULL,
    "stripeSubscriptionId" = NULL,
    "status" = NULL,
    "interval" = NULL,
    "currentPeriodEnd" = NULL,
    "cancelAtPeriodEnd" = false,
    "prepaidUntil" = NULL,
    "mode" = NULL;
