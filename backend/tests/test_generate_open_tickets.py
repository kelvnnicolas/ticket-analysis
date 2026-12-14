from collections import Counter

from sqlalchemy import select

from backend.app import models
from backend.app.config import utcnow
from backend.app.services.sla import evaluate_ticket
from database.seeds.generate_open_tickets import generate


def test_generates_open_tickets_in_every_sla_state(db, seed):
    now = utcnow()

    tickets = generate(db, count=15, now=now)

    states = Counter(evaluate_ticket(t, now).sla_state for t in tickets)
    assert states == {"on_track": 5, "at_risk": 5, "breached": 5}
    assert {t.status for t in tickets} == set(models.OPEN_STATUSES)


def test_history_is_ordered_and_matches_status(db, seed):
    now = utcnow()

    for ticket in generate(db, count=9, now=now):
        history = ticket.history
        times = [h.changed_at for h in history]
        assert history[0].status == models.NEW
        assert history[0].changed_at == ticket.date_opened
        assert history[-1].status == ticket.status
        assert times == sorted(times) and times[-1] <= now
        assert (ticket.agent_id is None) == (ticket.status == models.NEW)


def test_replace_removes_only_generated_tickets(db, seed):
    manual = models.Ticket(
        category_id=seed["categories"][0].id,
        issue_type="Registrado à mão",
        date_opened=utcnow(),
    )
    db.add(manual)
    db.commit()
    generate(db, count=6)

    generate(db, count=3, replace=True)

    assert len(db.scalars(select(models.Ticket)).all()) == 4
    assert db.get(models.Ticket, manual.id) is not None
