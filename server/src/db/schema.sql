-- ShopSphere schema (MySQL 8).
--
-- Executed statement-by-statement by db/migrate.ts. Every statement is idempotent
-- (CREATE TABLE IF NOT EXISTS), so re-running a migration is safe.
--
-- Engine/charset notes:
--   InnoDB          — the only engine here with transactions, row locks and FKs. Checkout
--                     depends on all three (see orders.service.ts).
--   utf8mb4         — real 4-byte UTF-8. MySQL's legacy "utf8" is 3-byte and silently
--                     mangles emoji, which absolutely will appear in product reviews.

CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  name          VARCHAR(120)    NOT NULL,
  email         VARCHAR(255)    NOT NULL,
  -- A bcrypt hash is always 60 chars; the column is the hash, never the password.
  password_hash CHAR(60)        NOT NULL,
  role          ENUM('customer','admin') NOT NULL DEFAULT 'customer',
  avatar_url    VARCHAR(500)    NULL,
  created_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  -- Serves the login lookup (WHERE email = ?) *and* enforces one account per address.
  -- Enforcing uniqueness in the app instead ("SELECT then INSERT") is a race: two
  -- concurrent registrations both see "free" and both insert. Only the DB can win here.
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS categories (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name       VARCHAR(120) NOT NULL,
  slug       VARCHAR(140) NOT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  -- Slugs are the public identifier in URLs (?category=audio) — they must be unique,
  -- and this index serves the slug -> id resolution the product filter does on every list.
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS products (
  id               INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  sku              VARCHAR(40)    NOT NULL,
  title            VARCHAR(200)   NOT NULL,
  slug             VARCHAR(220)   NOT NULL,
  description      TEXT           NOT NULL,
  -- WHY DECIMAL(10,2) AND NEVER FLOAT/DOUBLE:
  -- Floats are binary; 0.1 and 0.01 have no exact binary representation. 19.99 stored as
  -- a DOUBLE is really 19.989999999999998. Sum a thousand order lines and the total is
  -- off by a cent; SUM(price) in two different orders gives two different answers; and
  -- `WHERE price = 19.99` can match nothing at all. DECIMAL is a fixed-point, base-10
  -- type: 19.99 is stored as the integer 1999 with a known scale, so arithmetic and
  -- equality are exact. Money is a counted quantity of cents, not a measurement.
  price            DECIMAL(10,2)  NOT NULL,
  -- The "was" price. NULL means "not on sale" — a sentinel like 0 would be a lie the UI
  -- would have to special-case forever.
  compare_at_price DECIMAL(10,2)  NULL,
  stock            INT UNSIGNED   NOT NULL DEFAULT 0,
  image_url        VARCHAR(500)   NOT NULL,
  category_id      INT UNSIGNED   NOT NULL,
  -- Denormalised aggregates. Recomputing AVG(rating) over the reviews table on every
  -- catalogue row would turn a 24-row page into 24 aggregate scans; worse, you cannot
  -- index the result, so `sort=rating_desc` would filesort the entire catalogue. These
  -- two columns are maintained transactionally by the review service, which is the price
  -- you pay for making the read path cheap. Classic normalise-vs-denormalise trade-off.
  rating_avg       DECIMAL(3,2)   NOT NULL DEFAULT 0.00,
  rating_count     INT UNSIGNED   NOT NULL DEFAULT 0,
  -- Soft delete. See product.service.ts: order history references products forever.
  is_active        BOOLEAN        NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_sku  (sku),
  UNIQUE KEY uq_products_slug (slug),

  -- Deleting a category that still has products is a mistake, not an intention: RESTRICT
  -- makes the database refuse instead of orphaning (SET NULL) or silently nuking the
  -- catalogue (CASCADE). The admin must re-home the products first.
  CONSTRAINT fk_products_category FOREIGN KEY (category_id)
    REFERENCES categories (id) ON DELETE RESTRICT ON UPDATE CASCADE,

  -- INDEX -> QUERY MAP (each of these exists because a query in product.service.ts needs it)
  --
  -- 1) The default catalogue view and the category tab:
  --      WHERE is_active = 1 [AND category_id = ?] ORDER BY created_at DESC
  --    Leading columns are the equality predicates, the sort column comes last so MySQL
  --    can walk the index in order and skip the filesort entirely.
  KEY idx_products_active_cat_created (is_active, category_id, created_at),
  -- 2) `sort=price_asc|price_desc`, and the minPrice/maxPrice range filter:
  --      WHERE is_active = 1 AND category_id = ? AND price BETWEEN ? AND ? ORDER BY price
  --    A range on the *last* column still uses the index; a range in the middle would
  --    stop the columns after it from being usable, which is why price sits at the end.
  KEY idx_products_active_cat_price (is_active, category_id, price),
  -- 3) `sort=rating_desc` and the minRating filter:
  --      WHERE is_active = 1 AND rating_avg >= ? ORDER BY rating_avg DESC
  KEY idx_products_active_rating (is_active, rating_avg),
  -- 4) `inStock=true`:  WHERE is_active = 1 AND stock > 0
  KEY idx_products_active_stock (is_active, stock),
  -- 5) Free-text search. FULLTEXT is a proper inverted index: it tokenises the text once
  --    and looks up words. `LIKE '%wireless%'` cannot use a B-tree at all (a leading
  --    wildcard has nothing to seek to) and degrades to a full table scan on every
  --    keystroke of a type-ahead. Note InnoDB ignores tokens shorter than
  --    innodb_ft_min_token_size (3 by default) — hence the LIKE fallback for short terms.
  FULLTEXT KEY ft_products_search (title, description)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS product_images (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id  INT UNSIGNED NOT NULL,
  url         VARCHAR(500) NOT NULL,
  position    TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  -- The gallery belongs to the product and has no meaning without it: CASCADE is right.
  CONSTRAINT fk_product_images_product FOREIGN KEY (product_id)
    REFERENCES products (id) ON DELETE CASCADE ON UPDATE CASCADE,
  -- Serves the batched gallery fetch: WHERE product_id IN (...) ORDER BY position
  -- (the one query that keeps the product list from becoming N+1).
  KEY idx_product_images_product_pos (product_id, position)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS reviews (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id INT UNSIGNED NOT NULL,
  user_id    INT UNSIGNED NOT NULL,
  rating     TINYINT UNSIGNED NOT NULL,
  comment    TEXT         NOT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  -- "One review per user per product" is a *business invariant*, so it lives in the
  -- database. The service also checks it (to return a friendly 409), but two simultaneous
  -- submissions would both pass that check — the unique key is what actually holds the
  -- line, and ER_DUP_ENTRY is mapped to the same 409 in the error handler.
  UNIQUE KEY uq_reviews_user_product (user_id, product_id),
  CONSTRAINT fk_reviews_product FOREIGN KEY (product_id)
    REFERENCES products (id) ON DELETE CASCADE ON UPDATE CASCADE,
  -- A deleted account should not leave its reviews behind attributing opinions to a
  -- ghost; and unlike an order, a review has no accounting value.
  CONSTRAINT fk_reviews_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  -- Serves the review list: WHERE product_id = ? ORDER BY created_at DESC LIMIT ?,?
  KEY idx_reviews_product_created (product_id, created_at),
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS orders (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  -- The human-facing identifier ("SS-20260713-4F2A9C"). Surfacing the auto-increment id
  -- would leak business volume: /orders/1042 tells a competitor exactly how many orders
  -- you have taken. It is also an enumeration aid for the IDOR attack we defend against
  -- in the order service.
  order_number     VARCHAR(32)  NOT NULL,
  user_id          INT UNSIGNED NOT NULL,
  status           ENUM('pending','paid','shipped','delivered','cancelled') NOT NULL DEFAULT 'pending',
  subtotal         DECIMAL(10,2) NOT NULL,
  shipping         DECIMAL(10,2) NOT NULL,
  tax              DECIMAL(10,2) NOT NULL,
  total            DECIMAL(10,2) NOT NULL,
  -- The address is a *snapshot*, stored as JSON rather than FK'd to an addresses table:
  -- if the customer later edits their address book, a shipped order must still show where
  -- the parcel actually went. Same reasoning as the price snapshot in order_items.
  shipping_address JSON         NOT NULL,
  -- IDEMPOTENCY KEY. The client generates one UUID per checkout ATTEMPT and resends the
  -- same value on every retry of that attempt.
  --
  -- The failure it prevents is not exotic, it is the single most common way real shops
  -- double-charge people: the order commits, and the 201 response is lost on the way back
  -- (the train goes into a tunnel, the phone switches from wifi to 4G, the user gets
  -- impatient and taps "Place order" again). The client has no way to distinguish "the
  -- request never arrived" from "the response never came back" — so a naive retry places a
  -- second, identical order and charges the card twice.
  --
  -- A UNIQUE constraint is what makes the fix airtight. Checking "does an order with this
  -- key exist?" and then inserting is a TOCTOU race: two concurrent retries both check,
  -- both see nothing, and both insert. Letting the database reject the second INSERT is
  -- atomic by construction — the service catches ER_DUP_ENTRY and returns the ORIGINAL
  -- order, so a retry is indistinguishable from a success. That is what "idempotent"
  -- actually means: doing it twice has the same effect as doing it once.
  --
  -- NULLable because MySQL's UNIQUE permits multiple NULLs, which lets orders created by
  -- other means (an admin, a seed, an import) coexist without one.
  idempotency_key  CHAR(36)     NULL,
  created_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_number (order_number),
  -- Scoped to the user, not global: two customers can never collide, and a leaked key from
  -- one account cannot be used to probe another's orders.
  UNIQUE KEY uq_orders_idempotency (user_id, idempotency_key),
  -- Orders are financial records. RESTRICT means "you cannot delete a user who has
  -- orders" — deleting them would destroy the books. A real GDPR erasure anonymises the
  -- user row; it does not cascade away the accounting history.
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  -- Serves "my orders": WHERE user_id = ? ORDER BY created_at DESC LIMIT ?,?
  KEY idx_orders_user_created (user_id, created_at),
  -- Serves the admin dashboard: WHERE status = ? ORDER BY created_at DESC
  KEY idx_orders_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS order_items (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id   INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  -- SNAPSHOT COLUMNS. Not a join to products, on purpose.
  -- An order is an immutable record of an agreement. If we rendered the receipt by
  -- joining products, then renaming a product or running a sale would silently rewrite
  -- every past invoice — the customer's confirmation email and their order page would
  -- disagree, and your revenue reports would change retroactively. Duplication here is
  -- not denormalisation-for-speed; it is correctness.
  title      VARCHAR(200) NOT NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  image_url  VARCHAR(500) NOT NULL,
  quantity   INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  -- Deleting an order deletes its lines: the line has no independent existence.
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id)
    REFERENCES orders (id) ON DELETE CASCADE ON UPDATE CASCADE,
  -- RESTRICT is the belt to the soft-delete braces: even if someone tries a hard DELETE
  -- on a product, the database refuses while any order still references it.
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id)
    REFERENCES products (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  -- Serves the order hydration: WHERE order_id IN (...) — again, one query, not N.
  KEY idx_order_items_order (order_id),
  CONSTRAINT chk_order_items_qty CHECK (quantity > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  -- The token itself is NEVER stored. This is an HMAC-SHA256 of it (hex, 64 chars).
  -- A refresh token is a credential: an attacker with a dump of this table must not be
  -- able to log in as anybody. Same reasoning as password_hash — see auth.tokens.ts.
  token_hash CHAR(64)     NOT NULL,
  -- All the tokens descended from one login share a family id. Rotation replaces a token
  -- within its family; detecting reuse of an already-rotated token revokes the whole
  -- family, because the only way that happens is theft. See auth.service.ts.
  family_id  CHAR(36)     NOT NULL,
  expires_at TIMESTAMP    NOT NULL,
  revoked_at TIMESTAMP    NULL DEFAULT NULL,
  created_at TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  -- The /refresh lookup is by hash, and a hash collision would be a security hole.
  UNIQUE KEY uq_refresh_tokens_hash (token_hash),
  -- A user's tokens die with the user — nothing to keep.
  CONSTRAINT fk_refresh_tokens_user FOREIGN KEY (user_id)
    REFERENCES users (id) ON DELETE CASCADE ON UPDATE CASCADE,
  -- Serves the reuse-detection blast radius: UPDATE ... WHERE family_id = ?
  KEY idx_refresh_tokens_family (family_id),
  -- Serves logout-everywhere and the expired-token sweep.
  KEY idx_refresh_tokens_user (user_id, expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
