CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE state (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
CREATE TABLE attempts (id TEXT PRIMARY KEY, ordinal INTEGER UNIQUE NOT NULL, data TEXT NOT NULL);
INSERT INTO metadata(key,value) VALUES ('revision','0');
PRAGMA user_version=1;
