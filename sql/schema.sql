SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS churn_records;
DROP TABLE IF EXISTS state_snapshots;
DROP TABLE IF EXISTS player_events;
DROP TABLE IF EXISTS event_types;
DROP TABLE IF EXISTS game_systems;
DROP TABLE IF EXISTS levels;
DROP TABLE IF EXISTS players;
DROP TABLE IF EXISTS sample_cohorts;
DROP TABLE IF EXISTS game_versions;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE game_versions (
  version_id INT PRIMARY KEY,
  version_name VARCHAR(32) NOT NULL UNIQUE,
  release_time DATETIME NOT NULL,
  description VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE sample_cohorts (
  cohort_id INT PRIMARY KEY,
  cohort_name VARCHAR(80) NOT NULL,
  version_id INT NOT NULL,
  start_time DATETIME NOT NULL,
  end_time DATETIME NOT NULL,
  sample_rule VARCHAR(255) NOT NULL,
  observation_note VARCHAR(255) NOT NULL,
  FOREIGN KEY (version_id) REFERENCES game_versions(version_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE players (
  player_id INT PRIMARY KEY,
  nickname VARCHAR(64) NOT NULL,
  register_time DATETIME NOT NULL,
  channel VARCHAR(40) NOT NULL,
  device_tier ENUM('low','mid','high') NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT FALSE,
  is_valid_sample BOOLEAN NOT NULL DEFAULT TRUE,
  cohort_id INT NOT NULL,
  status ENUM('active','churned','excluded') NOT NULL DEFAULT 'active',
  FOREIGN KEY (cohort_id) REFERENCES sample_cohorts(cohort_id),
  INDEX idx_players_cohort (cohort_id),
  INDEX idx_players_channel (channel)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE levels (
  level_id INT PRIMARY KEY,
  level_name VARCHAR(80) NOT NULL,
  chapter_no INT NOT NULL,
  difficulty ENUM('easy','normal','hard') NOT NULL,
  expected_duration_minutes INT NOT NULL,
  CHECK (chapter_no >= 1),
  CHECK (expected_duration_minutes > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE game_systems (
  system_id INT PRIMARY KEY,
  system_name VARCHAR(80) NOT NULL UNIQUE,
  unlock_level INT NOT NULL,
  core_action_event VARCHAR(64) NOT NULL,
  CHECK (unlock_level >= 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE event_types (
  event_type_id INT PRIMARY KEY,
  event_code VARCHAR(64) NOT NULL UNIQUE,
  event_name VARCHAR(80) NOT NULL,
  event_category VARCHAR(40) NOT NULL,
  is_key_event BOOLEAN NOT NULL DEFAULT FALSE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE player_events (
  event_id BIGINT PRIMARY KEY,
  player_id INT NOT NULL,
  version_id INT NOT NULL,
  level_id INT NULL,
  system_id INT NULL,
  event_type_id INT NOT NULL,
  event_time DATETIME NOT NULL,
  event_detail VARCHAR(255) NULL,
  FOREIGN KEY (player_id) REFERENCES players(player_id),
  FOREIGN KEY (version_id) REFERENCES game_versions(version_id),
  FOREIGN KEY (level_id) REFERENCES levels(level_id),
  FOREIGN KEY (system_id) REFERENCES game_systems(system_id),
  FOREIGN KEY (event_type_id) REFERENCES event_types(event_type_id),
  INDEX idx_events_player_time (player_id, event_time),
  INDEX idx_events_version_time (version_id, event_time),
  INDEX idx_events_level (level_id),
  INDEX idx_events_system (system_id),
  CHECK (level_id IS NOT NULL OR system_id IS NOT NULL OR event_detail IS NOT NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE state_snapshots (
  snapshot_id BIGINT PRIMARY KEY,
  event_id BIGINT NOT NULL UNIQUE,
  player_level INT NOT NULL,
  play_duration_minutes INT NOT NULL,
  coin_count INT NOT NULL,
  stamina_count INT NOT NULL,
  fail_count INT NOT NULL,
  combat_power INT NOT NULL,
  device_fps INT NOT NULL,
  network_ms INT NOT NULL,
  FOREIGN KEY (event_id) REFERENCES player_events(event_id) ON DELETE CASCADE,
  CHECK (player_level >= 1),
  CHECK (play_duration_minutes >= 0),
  CHECK (coin_count >= 0),
  CHECK (stamina_count >= 0),
  CHECK (fail_count >= 0),
  CHECK (combat_power >= 0),
  CHECK (device_fps > 0),
  CHECK (network_ms >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE churn_records (
  churn_id BIGINT PRIMARY KEY,
  player_id INT NOT NULL,
  event_id BIGINT NOT NULL,
  version_id INT NOT NULL,
  level_id INT NULL,
  system_id INT NULL,
  churn_type ENUM('level_churn','system_churn','tutorial_churn','login_churn') NOT NULL,
  churn_time DATETIME NOT NULL,
  churn_reason VARCHAR(255) NOT NULL,
  rule_window_minutes INT NOT NULL,
  confidence ENUM('rule_based') NOT NULL DEFAULT 'rule_based',
  FOREIGN KEY (player_id) REFERENCES players(player_id),
  FOREIGN KEY (event_id) REFERENCES player_events(event_id),
  FOREIGN KEY (version_id) REFERENCES game_versions(version_id),
  FOREIGN KEY (level_id) REFERENCES levels(level_id),
  FOREIGN KEY (system_id) REFERENCES game_systems(system_id),
  UNIQUE KEY uk_churn_event_type (event_id, churn_type),
  INDEX idx_churn_version (version_id),
  INDEX idx_churn_level (level_id),
  INDEX idx_churn_system (system_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE OR REPLACE VIEW v_valid_players AS
SELECT p.*, c.cohort_name, c.version_id
FROM players p
JOIN sample_cohorts c ON c.cohort_id = p.cohort_id
WHERE p.is_valid_sample = TRUE AND p.is_internal = FALSE;

CREATE OR REPLACE VIEW v_event_detail AS
SELECT
  e.event_id,
  e.player_id,
  p.nickname,
  gv.version_name,
  l.level_name,
  gs.system_name,
  et.event_code,
  et.event_name,
  et.event_category,
  e.event_time,
  e.event_detail
FROM player_events e
JOIN players p ON p.player_id = e.player_id
JOIN game_versions gv ON gv.version_id = e.version_id
JOIN event_types et ON et.event_type_id = e.event_type_id
LEFT JOIN levels l ON l.level_id = e.level_id
LEFT JOIN game_systems gs ON gs.system_id = e.system_id;

CREATE OR REPLACE VIEW v_churn_detail AS
SELECT
  cr.churn_id,
  cr.player_id,
  p.nickname,
  gv.version_name,
  l.level_name,
  gs.system_name,
  cr.churn_type,
  cr.churn_time,
  cr.churn_reason,
  cr.rule_window_minutes,
  cr.event_id
FROM churn_records cr
JOIN players p ON p.player_id = cr.player_id
JOIN game_versions gv ON gv.version_id = cr.version_id
LEFT JOIN levels l ON l.level_id = cr.level_id
LEFT JOIN game_systems gs ON gs.system_id = cr.system_id;
