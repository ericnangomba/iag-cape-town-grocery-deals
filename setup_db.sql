-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create budgets table
CREATE TABLE IF NOT EXISTS budgets (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  monthly_limit NUMERIC(10,2) NOT NULL,
  month VARCHAR(7) NOT NULL, -- '2026-12'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (user_id, month)
);

-- Create expenses table
CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  budget_id INTEGER REFERENCES budgets(id) ON DELETE CASCADE,
  deal_id VARCHAR(100),
  amount NUMERIC(10,2) NOT NULL,
  category VARCHAR(100),
  expense_date DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create deals table (for future live data)
CREATE TABLE IF NOT EXISTS deals (
  id SERIAL PRIMARY KEY,
  retailer VARCHAR(100) NOT NULL,
  product TEXT NOT NULL,
  original_price NUMERIC(10,2) NOT NULL,
  sale_price NUMERIC(10,2) NOT NULL,
  save_amount NUMERIC(10,2) NOT NULL,
  save_percent NUMERIC(5,2) NOT NULL,
  needs_rewards BOOLEAN,
  promo_code VARCHAR(50),
  source VARCHAR(200),
  last_checked TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
