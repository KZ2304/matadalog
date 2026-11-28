-- MatadaLog database.sql: tables + sample data (no CREATE DATABASE / USE: the server picks the database)
-- Developer: Mico Daroy (BSIT-3A)
-- Demo logins: inspector@matadalog.test / inspector@123 (Meat inspector)
--              cashier@matadalog.test   / cashier@123   (Cashier)
-- The reports (daily head count, fees per animal type, flagged records without a fee)
-- and the closed-day lock are enforced in the PHP API (api/reports.php, api/fees.php, api/close_day.php).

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
  animal_type       VARCHAR(50)  NOT NULL,
  weight            DECIMAL(8,2) NOT NULL,
  inspection_result VARCHAR(50)  NOT NULL,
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
('Michael G. Partidas', '09352301614', 'Zone 1, Taboc Opol'),
('Mico C. Daroy',   '09262630246', 'Purok 3, Poblacion Opol');
