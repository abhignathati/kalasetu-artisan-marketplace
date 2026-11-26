"""
Safe, Non-Destructive PostgreSQL Migration Runner & Schema Verifier.

Usage:
  python database/apply_migrations.py --verify
  python database/apply_migrations.py --apply

Reads DATABASE_URL from environment (or backend/.env if present), or via --database-url.
Never drops tables, never resets data, and never inserts fake production users or orders.
"""
import argparse
import os
import sys
from pathlib import Path
import psycopg
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent
DATABASE_DIR = Path(__file__).resolve().parent
MIGRATIONS_DIR = DATABASE_DIR / 'migrations'

EXPECTED_TABLES = [
    'admin_audit_logs',
    'artisan_profiles',
    'buyer_enquiries',
    'buyer_preferences',
    'cart_items',
    'categories',
    'enquiry_messages',
    'enquiry_status_history',
    'jwt_blocklist',
    'market_opportunities',
    'market_price_benchmarks',
    'notifications',
    'order_items',
    'order_status_history',
    'orders',
    'product_catalogs',
    'product_image_enhancements',
    'product_interactions',
    'product_market_analyses',
    'product_pricing_analyses',
    'products',
    'recommendation_feedback',
    'saved_artisan_opportunities',
    'system_checks',
    'users',
]


def load_db_url(cli_url: str | None) -> str:
    if cli_url:
        raw = cli_url.strip()
    else:
        backend_env = ROOT_DIR / 'backend' / '.env'
        if backend_env.exists():
            load_dotenv(dotenv_path=backend_env)
        raw = (os.getenv('DATABASE_URL') or '').strip()

    if not raw:
        raise RuntimeError('DATABASE_URL is not set. Pass --database-url or set DATABASE_URL in environment.')

    if raw.startswith('postgresql+psycopg://'):
        return 'postgresql://' + raw[len('postgresql+psycopg://'):]
    if raw.startswith('postgres://'):
        return 'postgresql://' + raw[len('postgres://'):]
    return raw


def ensure_tracking_table(conn: psycopg.Connection) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            CREATE TABLE IF NOT EXISTS schema_migrations (
                filename VARCHAR(255) PRIMARY KEY,
                applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
    conn.commit()


def apply_migrations(conn: psycopg.Connection) -> None:
    ensure_tracking_table(conn)

    sql_files: list[tuple[str, Path]] = [('000_schema.sql', DATABASE_DIR / 'schema.sql')]
    for path in sorted(MIGRATIONS_DIR.glob('*.sql')):
        sql_files.append((path.name, path))

    with conn.cursor() as cur:
        cur.execute('SELECT filename FROM schema_migrations;')
        already_applied = {row[0] for row in cur.fetchall()}

    for label, sql_path in sql_files:
        if label in already_applied:
            print(f"[SKIP] {label} already recorded in schema_migrations")
            continue

        sql_content = sql_path.read_text(encoding='utf-8')
        print(f"[APPLY] Executing {label} ...")
        with conn.cursor() as cur:
            cur.execute(sql_content)
            cur.execute(
                'INSERT INTO schema_migrations (filename) VALUES (%s) ON CONFLICT (filename) DO NOTHING;',
                (label,)
            )
        conn.commit()
        print(f"[OK] {label} applied.")


def verify_schema(conn: psycopg.Connection) -> bool:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT tablename
            FROM pg_tables
            WHERE schemaname = 'public'
            ORDER BY tablename;
            """
        )
        existing_tables = {row[0] for row in cur.fetchall()}

        cur.execute(
            """
            SELECT COUNT(*)
            FROM pg_indexes
            WHERE schemaname = 'public';
            """
        )
        index_count = cur.fetchone()[0]

        cur.execute(
            """
            SELECT COUNT(*)
            FROM information_schema.table_constraints
            WHERE constraint_schema = 'public' AND constraint_type = 'FOREIGN KEY';
            """
        )
        fk_count = cur.fetchone()[0]

    missing = [t for t in EXPECTED_TABLES if t not in existing_tables]
    print(f"Found {len(existing_tables)} public tables, {index_count} indexes, {fk_count} foreign keys.")
    if missing:
        print(f"[FAIL] Missing required tables: {', '.join(missing)}")
        return False
    print("[OK] All 25 required tables verified.")
    return True


def main() -> int:
    parser = argparse.ArgumentParser(description='Safe PostgreSQL migration runner and schema verifier.')
    parser.add_argument('--database-url', help='PostgreSQL connection URL (defaults to DATABASE_URL env var).')
    parser.add_argument('--apply', action='store_true', help='Apply schema.sql and pending migrations in order.')
    parser.add_argument('--verify', action='store_true', help='Verify required tables, indexes, and foreign keys.')
    args = parser.parse_args()

    if not args.apply and not args.verify:
        parser.print_help()
        return 1

    try:
        db_url = load_db_url(args.database_url)
        with psycopg.connect(db_url) as conn:
            if args.apply:
                apply_migrations(conn)
            if args.verify:
                ok = verify_schema(conn)
                if not ok:
                    return 2
        return 0
    except Exception as exc:
        print(f"[ERROR] Migration/verification failed: {exc}", file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
