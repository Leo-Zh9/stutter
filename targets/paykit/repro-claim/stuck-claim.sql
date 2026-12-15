-- The row beginWebhookEvent commits before the work transaction starts.
-- A process that dies between the two commits leaves exactly this row behind.
INSERT INTO paykit_webhook_event (id, stripe_event_id, type, payload, status, trace_id, received_at)
VALUES ('evt_row_stuck', 'evt_0001', 'subscription.updated', '{}'::jsonb, 'processing', 'claim_from_dead_process', now());
