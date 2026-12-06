-- Inventory Service schema (member C: Nguyễn Đức Hiệu)
PRAGMA journal_mode = WAL;
PRAGMA busy_timeout = 5000;

-- 1. Items (electronics, home appliances, clothing, stationery, furniture)
CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sku TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    unit TEXT NOT NULL DEFAULT 'box'
);

-- 2. Stock per item (on_hand: physical, incoming: not yet unloaded, allocated: not yet departed, reserved: on hold)
CREATE TABLE IF NOT EXISTS stock (
    item_id INTEGER PRIMARY KEY,
    on_hand INTEGER NOT NULL DEFAULT 0,
    incoming INTEGER NOT NULL DEFAULT 0,
    allocated INTEGER NOT NULL DEFAULT 0,
    reserved INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (item_id) REFERENCES items (id) ON DELETE CASCADE
);

-- 3. All-or-nothing reservations for Shipment assignments
CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    assignment_id TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('ACTIVE', 'COMMITTED', 'RELEASED')),
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 4. Reservation lines
CREATE TABLE IF NOT EXISTS reservation_lines (
    reservation_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    boxes INTEGER NOT NULL CHECK(boxes > 0),
    PRIMARY KEY (reservation_id, item_id),
    FOREIGN KEY (reservation_id) REFERENCES reservations (id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES items (id)
);

-- 5. Stock movements (receipt, departure, damage write-off, adjustment)
CREATE TABLE IF NOT EXISTS stock_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('RECEIPT', 'DEPARTURE', 'DAMAGE_WRITE_OFF', 'ADJUSTMENT')),
    boxes INTEGER NOT NULL,
    ref_type TEXT, -- TRIP, ASSIGNMENT, REQUEST
    ref_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (item_id) REFERENCES items (id)
);

-- 6. Item flags from approved requests (Request Service)
CREATE TABLE IF NOT EXISTS item_flags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    flag TEXT NOT NULL, -- 'SLOW_MOVING', 'NO_OUTBOUND', 'DAMAGED', 'OTHER'
    boxes INTEGER NOT NULL DEFAULT 0, -- flagged boxes, from the request
    request_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (item_id) REFERENCES items (id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_stock_movements_item ON stock_movements(item_id);
CREATE INDEX IF NOT EXISTS idx_item_flags_item ON item_flags(item_id);
