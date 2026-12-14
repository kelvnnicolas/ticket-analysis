"""Um banco novo, criado só com os scripts montados no compose, atende os models."""

import re
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app import models

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = "fresh_init_check"
MOUNT = re.compile(r"-\s+\./(database/\S+\.sql):/docker-entrypoint-initdb\.d/(\S+?)(?::ro)?\s*$", re.M)


def test_compose_init_scripts_satisfy_models(engine):
    # O Postgres executa os scripts em ordem alfabética do nome de destino.
    mounts = sorted(MOUNT.findall((ROOT / "docker-compose.yml").read_text()), key=lambda m: m[1])
    assert mounts, "nenhum script de init montado no docker-compose.yml"

    # Tudo numa transação desfeita no final: o db-test fica como estava.
    with engine.connect() as conn:
        transaction = conn.begin()
        try:
            conn.exec_driver_sql(f"CREATE SCHEMA {SCHEMA}")
            conn.exec_driver_sql(f"SET LOCAL search_path TO {SCHEMA}")
            for source, _ in mounts:
                conn.exec_driver_sql((ROOT / source).read_text().replace("%", "%%"))

            with Session(bind=conn) as session:
                for mapper in models.Base.registry.mappers:
                    session.execute(select(mapper.class_).limit(1)).all()
        finally:
            transaction.rollback()
