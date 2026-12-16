from collections import Counter
from datetime import datetime, timedelta

from sqlalchemy import select

from backend.app import models
from backend.app.config import utcnow
from backend.app.services.sla import evaluate_ticket
from database.seeds.generate_open_tickets import generate, rebase_history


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


def _historical_ticket(db, seed, opened, hours):
    ticket = models.Ticket(
        category_id=seed["categories"][0].id,
        sla_policy_id=seed["policies"]["High"].id,
        issue_type="Histórico",
        status=models.CLOSED,
        date_opened=opened,
        date_resolved=opened + timedelta(hours=hours),
        resolution_time_hours=hours,
    )
    ticket.history.append(models.TicketStatusHistory(status=models.NEW, changed_at=opened))
    ticket.history.append(
        models.TicketStatusHistory(status=models.CLOSED, changed_at=ticket.date_resolved)
    )
    db.add(ticket)
    db.commit()
    return ticket


def test_rebase_moves_history_to_the_last_days_and_keeps_durations(db, seed):
    now = utcnow()
    old = _historical_ticket(db, seed, datetime(2026, 1, 5, 9), 30)
    newest = _historical_ticket(db, seed, datetime(2026, 3, 31, 9), 10)
    last_id = newest.id
    outside = _historical_ticket(db, seed, datetime(2026, 2, 1, 9), 5)
    outside_opened = outside.date_opened

    days = rebase_history(db, now=now, last_id=last_id)

    db.expire_all()
    latest = db.get(models.Ticket, newest.id).date_resolved
    assert timedelta(days=1) <= now - latest < timedelta(days=2)
    assert days > 0
    moved = db.get(models.Ticket, old.id)
    assert moved.date_resolved - moved.date_opened == timedelta(hours=30)
    assert [h.changed_at for h in moved.history] == [moved.date_opened, moved.date_resolved]
    assert db.get(models.Ticket, outside.id).date_opened == outside_opened


def test_rebase_is_idempotent_on_the_same_day(db, seed):
    now = utcnow()
    ticket = _historical_ticket(db, seed, datetime(2026, 1, 5, 9), 30)

    first = rebase_history(db, now=now, last_id=ticket.id)
    opened = db.get(models.Ticket, ticket.id).date_opened

    assert first > 0
    assert rebase_history(db, now=now, last_id=ticket.id) == 0
    assert db.get(models.Ticket, ticket.id).date_opened == opened
