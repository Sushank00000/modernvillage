-- GramSeva MySQL schema (MySQL 8.0+ or MariaDB 10.5+).
-- The app creates these tables automatically on first start, so running this file
-- is optional. Use it to review the structure or to create the database by hand.
--
--   mysql -u root -p < server/schema.sql

CREATE DATABASE IF NOT EXISTS gramseva CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gramseva;

-- Each collection stores its fields in the JSON column `doc`, with indexed dates.
CREATE TABLE IF NOT EXISTS reports (
  id CHAR(36) NOT NULL PRIMARY KEY,
  created_date DATETIME(3) NOT NULL,
  updated_date DATETIME(3) NOT NULL,
  doc JSON NOT NULL,
  INDEX idx_reports_created (created_date),
  INDEX idx_reports_updated (updated_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS comments (
  id CHAR(36) NOT NULL PRIMARY KEY,
  created_date DATETIME(3) NOT NULL,
  updated_date DATETIME(3) NOT NULL,
  doc JSON NOT NULL,
  INDEX idx_comments_created (created_date),
  INDEX idx_comments_updated (updated_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS panchayats (
  id CHAR(36) NOT NULL PRIMARY KEY,
  created_date DATETIME(3) NOT NULL,
  updated_date DATETIME(3) NOT NULL,
  doc JSON NOT NULL,
  INDEX idx_panchayats_created (created_date),
  INDEX idx_panchayats_updated (updated_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS schemes (
  id CHAR(36) NOT NULL PRIMARY KEY,
  created_date DATETIME(3) NOT NULL,
  updated_date DATETIME(3) NOT NULL,
  doc JSON NOT NULL,
  INDEX idx_schemes_created (created_date),
  INDEX idx_schemes_updated (updated_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Useful queries:
--   SELECT id, JSON_UNQUOTE(JSON_EXTRACT(doc, '$.title')) AS title, JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status')) AS status
--   FROM reports ORDER BY created_date DESC;
--   SELECT COUNT(*) FROM reports WHERE JSON_UNQUOTE(JSON_EXTRACT(doc, '$.status')) = 'resolved';
