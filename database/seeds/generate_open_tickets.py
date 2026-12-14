"""Cria tickets abertos (simulados) com datas relativas a agora.

O dataset original é todo fechado; sem isso o painel não mostra SLA em risco.

    backend/venv/bin/python database/seeds/generate_open_tickets.py --replace
    docker compose exec -T api python - --replace < database/seeds/generate_open_tickets.py
"""

import argparse
import random
import sys
from datetime import datetime, timedelta
from pathlib import Path

# Pela entrada padrão não há arquivo; no container o PYTHONPATH já resolve o pacote.
_SCRIPT = Path(globals().get("__file__", ""))
if _SCRIPT.is_file():
    sys.path.insert(0, str(_SCRIPT.resolve().parents[2]))

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app import models
from backend.app.config import utcnow

MARKER = "Gerado por generate_open_tickets.py"

# Fração do prazo de SLA já consumida: on_track, at_risk e breached.
ELAPSED_RATIOS = ((0.1, 0.6), (0.83, 0.95), (1.1, 2.5))
ISSUES = (
    ("Printer Error", "Hardware"),
    ("Slow Performance", "Software"),
    ("Password Reset", "Access"),
    ("VPN Issue", "Network"),
)


def generate(
    db: Session,
    count: int = 15,
    now: datetime | None = None,
    replace: bool = False,
    rng: random.Random | None = None,
) -> list[models.Ticket]:
    now = now or utcnow()
    rng = rng or random.Random(42)

    policies = db.scalars(select(models.SLAPolicy).order_by(models.SLAPolicy.id)).all()
    categories = db.scalars(select(models.Category).order_by(models.Category.id)).all()
    agents = db.scalars(select(models.Agent).where(models.Agent.active == 1)).all()
    customers = db.scalars(select(models.Customer)).all()
    if not (policies and categories and agents and customers):
        raise RuntimeError("Banco sem dados de base: aplique database/init antes.")

    if replace:
        old = select(models.Ticket).where(models.Ticket.description == MARKER)
        for ticket in db.scalars(old).all():
            db.delete(ticket)

    by_name = {c.name: c for c in categories}
    tickets = []
    for i in range(count):
        policy = policies[(i // 3) % len(policies)]
        ratio = rng.uniform(*ELAPSED_RATIOS[i % 3])
        elapsed = timedelta(hours=float(policy.max_resolution_time_hours) * ratio)
        opened = now - elapsed

        status = models.OPEN_STATUSES[(i + i // 3) % 3]  # New, Assigned, In Progress
        agent = None if status == models.NEW else rng.choice(agents)
        issue, category_name = rng.choice(ISSUES)

        ticket = models.Ticket(
            customer_id=rng.choice(customers).id,
            agent_id=agent.id if agent else None,
            category_id=by_name.get(category_name, categories[0]).id,
            sla_policy_id=policy.id,
            issue_type=issue,
            description=MARKER,
            operating_system=rng.choice(("Windows", "macOS", "Linux")),
            status=status,
            date_opened=opened,
        )
        # Primeiras movimentações logo após a abertura, sempre antes de "agora".
        step = min(timedelta(minutes=rng.randint(15, 90)), elapsed / 4)
        changed_at = opened
        for reached in models.OPEN_STATUSES[: models.OPEN_STATUSES.index(status) + 1]:
            ticket.history.append(
                models.TicketStatusHistory(
                    status=reached,
                    changed_at=changed_at,
                    changed_by_agent_id=ticket.agent_id,
                )
            )
            changed_at += step
        db.add(ticket)
        tickets.append(ticket)

    db.commit()
    return tickets


def main() -> None:
    from backend.app.database import SessionLocal

    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--count", type=int, default=15, help="quantos tickets criar")
    parser.add_argument(
        "--replace", action="store_true", help="apaga antes os tickets já gerados"
    )
    args = parser.parse_args()

    with SessionLocal() as db:
        created = generate(db, count=args.count, replace=args.replace)
        print(f"{len(created)} tickets abertos criados.")


if __name__ == "__main__":
    main()
