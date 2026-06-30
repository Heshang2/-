-- Run this file as MySQL root or another user with CREATE USER privileges.
CREATE DATABASE IF NOT EXISTS game_churn_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

CREATE USER IF NOT EXISTS 'game_churn'@'localhost'
  IDENTIFIED BY 'GameChurn@2026';

GRANT ALL PRIVILEGES ON game_churn_db.* TO 'game_churn'@'localhost';
FLUSH PRIVILEGES;
