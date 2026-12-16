-- Labelled fixture: five users who have been through checkout, so each already
-- has a Stripe customer id (paymentProcessorUserId), the state open-saas reaches
-- when checkout creates the customer. Credits start at the schema default, 3.
INSERT INTO "User" (id, email, "paymentProcessorUserId") VALUES
  ('user_team1', 'team1@example.test', 'cus_team1'),
  ('user_team2', 'team2@example.test', 'cus_team2'),
  ('user_team3', 'team3@example.test', 'cus_team3'),
  ('user_team4', 'team4@example.test', 'cus_team4'),
  ('user_team5', 'team5@example.test', 'cus_team5');
