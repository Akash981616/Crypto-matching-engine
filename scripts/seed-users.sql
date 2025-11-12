-- Seed script for test users
-- Run this after the application has created the tables

INSERT INTO users (id, email, "passwordHash", "usdtBalance", "btcBalance", "createdAt")
VALUES 
  ('550e8400-e29b-41d4-a716-446655440001', 'alice@example.com', 'hashed_password_1', 100000.00000000, 5.00000000, NOW()),
  ('550e8400-e29b-41d4-a716-446655440002', 'bob@example.com', 'hashed_password_2', 50000.00000000, 2.50000000, NOW()),
  ('550e8400-e29b-41d4-a716-446655440003', 'charlie@example.com', 'hashed_password_3', 200000.00000000, 10.00000000, NOW())
ON CONFLICT (email) DO NOTHING;
