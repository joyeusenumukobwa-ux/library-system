-- Requires MySQL 8.0.16 or newer (CHECK constraints).
-- "npm run db:setup" creates the database and runs this file.

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(100) NOT NULL,
  role ENUM('admin', 'librarian') NOT NULL DEFAULT 'librarian',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email)
);

CREATE TABLE IF NOT EXISTS book_categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  UNIQUE KEY uq_categories_name (name)
);

-- Deleted books keep their row (deleted_at is set) so that borrowing history survives.
-- active_isbn keeps ISBNs unique among books that are not deleted.
CREATE TABLE IF NOT EXISTS books (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(190) NOT NULL,
  isbn VARCHAR(13) NULL,
  category_id INT UNSIGNED NOT NULL,
  publisher VARCHAR(190) NULL,
  publication_year SMALLINT UNSIGNED NULL,
  total_copies INT NOT NULL DEFAULT 0,
  available_copies INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deleted_at DATETIME NULL,
  active_isbn VARCHAR(13) GENERATED ALWAYS AS (IF(deleted_at IS NULL, isbn, NULL)) STORED,
  UNIQUE KEY uq_books_isbn (active_isbn),
  KEY ix_books_title (title),
  KEY ix_books_author (author),
  CONSTRAINT fk_books_category FOREIGN KEY (category_id) REFERENCES book_categories (id),
  CONSTRAINT ck_books_copies CHECK (available_copies >= 0 AND available_copies <= total_copies)
);

CREATE TABLE IF NOT EXISTS members (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  membership_id VARCHAR(40) NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_members_membership (membership_id),
  UNIQUE KEY uq_members_email (email),
  KEY ix_members_name (full_name)
);

CREATE TABLE IF NOT EXISTS borrowings (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  member_id INT UNSIGNED NOT NULL,
  book_id INT UNSIGNED NOT NULL,
  borrowed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  due_date DATE NOT NULL,
  returned_at DATETIME NULL,
  issued_by INT UNSIGNED NOT NULL,
  received_by INT UNSIGNED NULL,
  KEY ix_borrowings_open (returned_at, due_date),
  CONSTRAINT fk_borrowings_member FOREIGN KEY (member_id) REFERENCES members (id),
  CONSTRAINT fk_borrowings_book FOREIGN KEY (book_id) REFERENCES books (id),
  CONSTRAINT fk_borrowings_issued FOREIGN KEY (issued_by) REFERENCES users (id),
  CONSTRAINT fk_borrowings_received FOREIGN KEY (received_by) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS book_acquisitions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  book_id INT UNSIGNED NOT NULL,
  source ENUM('purchased', 'donated') NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  received_date DATE NOT NULL,
  notes VARCHAR(255) NULL,
  recorded_by INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY ix_acquisitions_received (received_date),
  CONSTRAINT fk_acquisitions_book FOREIGN KEY (book_id) REFERENCES books (id),
  CONSTRAINT fk_acquisitions_user FOREIGN KEY (recorded_by) REFERENCES users (id),
  CONSTRAINT ck_acquisitions_quantity CHECK (quantity > 0)
);

INSERT IGNORE INTO book_categories (name) VALUES
  ('Fiction'), ('Science'), ('Technology'), ('History'), ('Biography'),
  ('Children'), ('Education'), ('Religion'), ('Arts'), ('Reference');
