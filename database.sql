-- MatadaLog database.sql: tables + sample data (no CREATE DATABASE / USE: the server picks the database)
-- Developer: Mico Daroy (BSIT-3A)
-- Demo logins: inspector@matadalog.test / inspector@123 (Meat inspector)
--              cashier@matadalog.test   / cashier@123   (Cashier)
-- SAMPLE DATA FOR TESTING THE RULES (see the bottom of this file):
--   PASS cases: records that already have a fee, and a closed day that is correctly locked
--   FAIL cases: records with NO fee (flagged, and they block closing the day)
-- The reports (daily head count, fees per animal type, flagged records without a fee)
-- and the closed-day lock are enforced in the PHP API (api/reports.php, api/fees.php, api/close_day.php).

SET time_zone = '+08:00';

DROP TABLE IF EXISTS fees;
DROP TABLE IF EXISTS slaughter_records;
DROP TABLE IF EXISTS owners;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  email         VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('Meat inspector','Cashier') NOT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
);

CREATE TABLE owners (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name      VARCHAR(150) NOT NULL,
  contact_number VARCHAR(20)  NULL,
  address        VARCHAR(255) NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_owners_full_name (full_name)
);

CREATE TABLE slaughter_records (
  id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id          INT UNSIGNED NOT NULL,
  animal_type       ENUM('Hog','Cattle','Carabao','Goat','Sheep') NOT NULL,
  weight            DECIMAL(8,2) NOT NULL,
  inspection_result ENUM('Passed','Condemned') NOT NULL,
  recorded_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_closed         TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_sr_owner (owner_id),
  KEY idx_sr_recorded_at (recorded_at),
  KEY idx_sr_animal_type (animal_type),
  CONSTRAINT fk_sr_owner FOREIGN KEY (owner_id)
    REFERENCES owners (id) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE fees (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slaughter_record_id INT UNSIGNED NOT NULL,
  amount_paid         DECIMAL(10,2) NOT NULL,
  receipt_number      VARCHAR(50)   NOT NULL,
  paid_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_fees_record  (slaughter_record_id),
  UNIQUE KEY uq_fees_receipt (receipt_number),
  KEY idx_fees_paid_at (paid_at),
  CONSTRAINT fk_fees_record FOREIGN KEY (slaughter_record_id)
    REFERENCES slaughter_records (id) ON UPDATE CASCADE ON DELETE RESTRICT
);

INSERT INTO users (email, password_hash, role) VALUES
('inspector@matadalog.test', '$2y$10$I2E7/gkD2SlOpbj8u5.f6ueo/Covs/4vN1uNNOabr11tMUDIZYE2W', 'Meat inspector'),
('cashier@matadalog.test',   '$2y$10$K/2rwA1qv5lDnlFYklEeDubKe7EuPuEkIIQqYose1VGDt6ghNFpOO', 'Cashier');

INSERT INTO owners (full_name, contact_number, address) VALUES
('Abigail', '09171234567', 'Purok 2, Claironets'),
('Michael G. Partidas', '09181234567', 'Purok 1, Taboc Opol, Mis. Or.'),
('Mico C. Daroy', '09262630246', 'Purok 6, Beabadoobee');

-- YESTERDAY: already CLOSED (is_closed = 1), both records have a fee.
--   Test: PUT/DELETE on records 1-2 or fees 1-2 must fail with 409 (closed day is locked).
INSERT INTO slaughter_records (id, owner_id, animal_type, weight, inspection_result, recorded_at, is_closed) VALUES
(1, 1, 'Hog',    92.50,  'Passed', DATE_SUB(NOW(), INTERVAL 1 DAY), 1),
(2, 2, 'Cattle', 310.00, 'Passed', DATE_SUB(NOW(), INTERVAL 1 DAY), 1);
INSERT INTO fees (slaughter_record_id, amount_paid, receipt_number, paid_at) VALUES
(1, 150.00, 'DEMO-001', DATE_SUB(NOW(), INTERVAL 1 DAY)),
(2, 400.00, 'DEMO-002', DATE_SUB(NOW(), INTERVAL 1 DAY));

-- TODAY (open):
--   record 3 has a fee            -> PASS (counted as paid; cannot get a second fee: 409)
--   records 4 and 5 have NO fee   -> FAIL (flagged in the cashier's list; closing the day is blocked with 409)
INSERT INTO slaughter_records (id, owner_id, animal_type, weight, inspection_result, recorded_at, is_closed) VALUES
(3, 1, 'Hog',    85.50,  'Passed',    NOW(), 0),
(4, 2, 'Cattle', 320.00, 'Passed',    NOW(), 0),
(5, 3, 'Goat',   25.50,  'Condemned', NOW(), 0);
INSERT INTO fees (slaughter_record_id, amount_paid, receipt_number, paid_at) VALUES
(3, 150.00, 'DEMO-003', NOW());
