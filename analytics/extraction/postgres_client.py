import os
from pathlib import Path

import pandas as pd
from sqlalchemy import create_engine

ENV_FILE = Path(__file__).resolve().parents[2] / ".env"


def database_url():
    """DATABASE_URL do ambiente ou, na falta dela, do .env na raiz do repo."""
    if os.environ.get("DATABASE_URL"):
        return os.environ["DATABASE_URL"]
    if ENV_FILE.exists():
        for line in ENV_FILE.read_text().splitlines():
            key, _, value = line.partition("=")
            if key.strip() == "DATABASE_URL":
                return value.strip()
    raise RuntimeError("DATABASE_URL não definida: copie .env.example para .env")


class PostgresExtractor:
    def __init__(self, db_url=None):
        self.engine = create_engine(db_url or database_url())
        
    def extract_tickets_with_context(self):
        query = """
            SELECT 
                t.id as ticket_id,
                t.issue_type,
                t.operating_system,
                t.status,
                t.date_opened,
                t.date_resolved,
                t.resolution_time_hours,
                c.name as category_name,
                a.name as agent_name,
                s.priority,
                s.max_resolution_time_hours as sla_limit
            FROM tickets t
            JOIN categories c ON t.category_id = c.id
            JOIN agents a ON t.agent_id = a.id
            JOIN sla_policies s ON t.sla_policy_id = s.id
        """
        return pd.read_sql(query, self.engine)

    def extract_ticket_history(self):
        query = """
            SELECT 
                ticket_id,
                status,
                changed_at,
                changed_by_agent_id
            FROM ticket_status_history
            ORDER BY ticket_id, changed_at ASC
        """
        return pd.read_sql(query, self.engine)
