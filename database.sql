-- =====================================================================
-- MatadaLog: Municipal Slaughterhouse Records
-- Developer: Mico Daroy (BSIT-3A)
-- Database : MySQL / MariaDB
-- =====================================================================

CREATE DATABASE IF NOT EXISTS matadalog
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE matadalog;

DROP VIEW  IF EXISTS v_flagged_records;
DROP VIEW  IF EXISTS v_daily_summary;
DROP TABLE IF EXISTS fees;
DROP TABLE IF EXISTS slaughter_records;
DROP TABLE IF EXISTS owners;
DROP TABLE IF EXISTS users;

-- ---------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email         VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,          -- use password_hash() in PHP
  role          ENUM('Meat inspector','Cashier') NOT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- owners
-- ---------------------------------------------------------------------
CREATE TABLE owners (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name      VARCHAR(150) NOT NULL,
  contact_number VARCHAR(20)  NULL,
  address        VARCHAR(255) NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_owners_full_name (full_name)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- slaughter_records
-- ---------------------------------------------------------------------
CREATE TABLE slaughter_records (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id          INT UNSIGNED NOT NULL,
  animal_type       VARCHAR(50)  NOT NULL,       -- e.g. Hog, Cattle, Carabao, Goat
  weight            DECIMAL(8,2) NOT NULL,       -- kilograms
  inspection_result VARCHAR(50)  NOT NULL,       -- e.g. Passed, Condemned
  recorded_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_closed         TINYINT(1) NOT NULL DEFAULT 0, -- 1 = day closed, record locked
  PRIMARY KEY (id),
  KEY idx_sr_owner (owner_id),
  KEY idx_sr_recorded_at (recorded_at),
  KEY idx_sr_animal_type (animal_type),
  CONSTRAINT fk_sr_owner FOREIGN KEY (owner_id)
    REFERENCES owners (id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_sr_weight CHECK (weight > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- fees  (one payment per slaughter record)
-- ---------------------------------------------------------------------
CREATE TABLE fees (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slaughter_record_id INT UNSIGNED NOT NULL,
  amount_paid         DECIMAL(10,2) NOT NULL,
  receipt_number      VARCHAR(50)   NOT NULL,
  paid_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_fees_record  (slaughter_record_id),   -- no double payment
  UNIQUE KEY uq_fees_receipt (receipt_number),
  KEY idx_fees_paid_at (paid_at),
  CONSTRAINT fk_fees_record FOREIGN KEY (slaughter_record_id)
    REFERENCES slaughter_records (id) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_fees_amount CHECK (amount_paid >= 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Audit-trail locks: nothing in a closed day can be edited or deleted.
-- (Closing a day = UPDATE slaughter_records SET is_closed = 1 ...)
-- ---------------------------------------------------------------------
DELIMITER $$

CREATE TRIGGER trg_sr_before_update
BEFORE UPDATE ON slaughter_records
FOR EACH ROW
BEGIN
  IF OLD.is_closed = 1 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Day is closed: slaughter record cannot be updated.';
  END IF;
END$$

CREATE TRIGGER trg_sr_before_delete
BEFORE DELETE ON slaughter_records
FOR EACH ROW
BEGIN
  IF OLD.is_closed = 1 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Day is closed: slaughter record cannot be deleted.';
  END IF;
END$$

CREATE TRIGGER trg_fees_before_update
BEFORE UPDATE ON fees
FOR EACH ROW
BEGIN
  IF (SELECT is_closed FROM slaughter_records
       WHERE id = OLD.slaughter_record_id) = 1 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Day is closed: fee entry cannot be updated.';
  END IF;
END$$

CREATE TRIGGER trg_fees_before_delete
BEFORE DELETE ON fees
FOR EACH ROW
BEGIN
  IF (SELECT is_closed FROM slaughter_records
       WHERE id = OLD.slaughter_record_id) = 1 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Day is closed: fee entry cannot be deleted.';
  END IF;
END$$

DELIMITER ;

-- ---------------------------------------------------------------------
-- Key feature (server-side, LEFT JOIN + aggregates)
-- ---------------------------------------------------------------------

-- Daily head count and total fees collected per animal type,
-- with how many heads still have NO matching fee payment.
CREATE VIEW v_daily_summary AS
SELECT
  DATE(sr.recorded_at)                         AS record_date,
  sr.animal_type                               AS animal_type,
  COUNT(sr.id)                                 AS head_count,
  COUNT(f.id)                                  AS paid_count,
  COUNT(sr.id) - COUNT(f.id)                   AS unpaid_count,
  COALESCE(SUM(f.amount_paid), 0)              AS total_fees_collected
FROM slaughter_records sr
LEFT JOIN fees f ON f.slaughter_record_id = sr.id
GROUP BY DATE(sr.recorded_at), sr.animal_type;

-- Every slaughter record that lacks a matching fee payment.
CREATE VIEW v_flagged_records AS
SELECT
  sr.id            AS slaughter_record_id,
  sr.recorded_at,
  o.full_name      AS owner_name,
  sr.animal_type,
  sr.weight,
  sr.inspection_result,
  sr.is_closed
FROM slaughter_records sr
JOIN owners o        ON o.id = sr.owner_id
LEFT JOIN fees f     ON f.slaughter_record_id = sr.id
WHERE f.id IS NULL;

-- Example queries for the PHP API (use prepared statements):
--   SELECT * FROM v_daily_summary WHERE record_date = CURDATE();
--   SELECT * FROM v_flagged_records ORDER BY recorded_at;
--   -- close a day:
--   UPDATE slaughter_records SET is_closed = 1 WHERE DATE(recorded_at) = ?;

-- ---------------------------------------------------------------------
-- Demo data (for testing in Postman)
-- Logins:  inspector@matadalog.test / inspector@123  (Meat inspector)
--          cashier@matadalog.test   / cashier@123    (Cashier)
-- ---------------------------------------------------------------------
INSERT INTO users (email, password_hash, role) VALUES
('inspector@matadalog.test', '$2y$10$I2E7/gkD2SlOpbj8u5.f6ueo/Covs/4vN1uNNOabr11tMUDIZYE2W', 'Meat inspector'),
('cashier@matadalog.test',   '$2y$10$K/2rwA1qv5lDnlFYklEeDubKe7EuPuEkIIQqYose1VGDt6ghNFpOO', 'Cashier');

INSERT INTO owners (full_name, contact_number, address) VALUES
('Juan Dela Cruz', '09171234567', 'Purok 1, Sta. Lumina'),
('Maria Santos',   '09181234567', 'Purok 3, Sta. Lumina');
