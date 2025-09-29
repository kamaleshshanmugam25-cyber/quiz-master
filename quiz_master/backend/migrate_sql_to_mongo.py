import sqlite3
from pymongo import MongoClient

# --- 1. Connect to SQLite ---
sqlite_path = r"C:\Users\Admin\Desktop\quiz_back\quiz-master\quiz_master\backend\db.sqlite3"
sqlite_conn = sqlite3.connect(sqlite_path)
sqlite_cursor = sqlite_conn.cursor()

print("Connected to SQLite!")

# --- 2. Connect to MongoDB ---
mongo_client = MongoClient("mongodb://127.0.0.1:27017")
mongo_db = mongo_client["quiz_db"]

print("Connected to MongoDB!")

# --- 3. Get list of tables ---
sqlite_cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables = [t[0] for t in sqlite_cursor.fetchall()]
print("Tables found:", tables)

# --- 4. Migrate each table ---
for table in tables:
    try:
        sqlite_cursor.execute(f"SELECT * FROM {table}")
        rows = sqlite_cursor.fetchall()
        columns = [desc[0] for desc in sqlite_cursor.description]

        mongo_collection = mongo_db[table]
        for row in rows:
            doc = dict(zip(columns, row))
            mongo_collection.insert_one(doc)
        print(f"Migrated table {table} successfully!")
    except Exception as e:
        print(f"Error migrating table {table}: {e}")

# --- 5. Close SQLite connection ---
sqlite_conn.close()
print("SQLite connection closed.")
