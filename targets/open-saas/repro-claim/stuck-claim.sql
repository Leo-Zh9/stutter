-- The row processWebhookEventOnce commits before it grants the credits.
-- A process that dies between the two commits leaves exactly this row behind.
INSERT INTO "ProcessedWebhookEvent" (id, "paymentProcessorEventId", "eventType")
VALUES ('row_from_dead_process', 'evt_inv_1', 'invoice.paid');
