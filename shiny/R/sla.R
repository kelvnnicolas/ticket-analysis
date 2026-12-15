# Mesmas regras de backend/app/services/sla.py. tests/test_parity.R compara os dois.

OPEN_STATUSES <- c("New", "Assigned", "In Progress")
RESOLVING_STATUSES <- c("Resolved", "Closed")
AT_RISK_RATIO <- 0.8

evaluate_sla <- function(tickets, now = Sys.time()) {
  is_open <- tickets$status %in% OPEN_STATUSES
  end <- tickets$date_resolved
  end[is.na(end)] <- now
  elapsed <- pmax(as.numeric(difftime(end, tickets$date_opened, units = "hours")), 0)
  limit <- tickets$sla_limit_hours
  remaining <- ifelse(is_open, limit - elapsed, NA_real_)

  state <- ifelse(
    is.na(limit), "no_policy",
    ifelse(
      elapsed > limit, "breached",
      ifelse(!is_open, "met", ifelse(elapsed >= limit * AT_RISK_RATIO, "at_risk", "on_track"))
    )
  )

  tickets$elapsed_hours <- round(elapsed, 2)
  tickets$remaining_hours <- round(remaining, 2)
  tickets$sla_due_at <- tickets$date_opened + limit * 3600
  tickets$sla_state <- as.character(state)
  tickets
}
