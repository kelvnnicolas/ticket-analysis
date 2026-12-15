# Mesmas definições de backend/app/routes/analytics.py (ver docs/metrics.md).
# Cada função recebe os tickets já avaliados por evaluate_sla().

mean_or_na <- function(x) {
  x <- x[!is.na(x)]
  if (length(x)) round(mean(x), 2) else NA_real_
}

percentile <- function(x, pct) {
  x <- sort(x[!is.na(x)])
  if (!length(x)) return(NA_real_)
  x[min(round(pct / 100 * (length(x) - 1)), length(x) - 1) + 1]
}

median_or_na <- function(x) {
  x <- x[!is.na(x)]
  if (length(x)) stats::median(x) else NA_real_
}

# Primeira resposta: do primeiro New ao primeiro In Progress, em horas.
first_response_hours <- function(history, ids) {
  first_at <- function(status) {
    rows <- history[history$status == status & history$ticket_id %in% ids, ]
    rows <- rows[order(rows$changed_at), ]
    rows[!duplicated(rows$ticket_id), c("ticket_id", "changed_at")]
  }
  both <- merge(first_at("New"), first_at("In Progress"), by = "ticket_id")
  as.numeric(difftime(both$changed_at.y, both$changed_at.x, units = "hours"))
}

overview_metrics <- function(t, history) {
  open <- t$status %in% OPEN_STATUSES
  resolved <- t$status %in% RESOLVING_STATUSES
  met <- sum(resolved & t$sla_state == "met")
  breached <- sum(resolved & t$sla_state == "breached")
  hours <- t$resolution_time_hours[resolved]
  list(
    total = nrow(t),
    resolved = sum(resolved),
    open = sum(open),
    open_breached = sum(open & t$sla_state == "breached"),
    mttr = mean_or_na(hours),
    median = median_or_na(hours),
    p90 = percentile(hours, 90),
    frt = mean_or_na(first_response_hours(history, t$id)),
    compliance = if (met + breached) round(met / (met + breached) * 100, 2) else NA_real_,
    met = met,
    breached = breached
  )
}

compliance_by_priority <- function(t) {
  r <- t[t$status %in% RESOLVING_STATUSES & !is.na(t$priority), ]
  groups <- split(r, r$priority)
  out <- data.frame(
    priority = names(groups),
    limit = vapply(groups, function(g) g$sla_limit_hours[1], numeric(1)),
    resolved = vapply(groups, nrow, integer(1)),
    breached = vapply(groups, function(g) sum(g$sla_state == "breached"), integer(1)),
    row.names = NULL
  )
  out$compliance <- round((out$resolved - out$breached) / out$resolved * 100, 2)
  out[order(out$limit), ]
}

# Contagem por coluna, ignorando vazios, do maior para o menor.
count_by <- function(t, column) {
  values <- t[[column]][!is.na(t[[column]])]
  counts <- sort(table(values), decreasing = TRUE)
  stats::setNames(data.frame(names(counts), as.integer(counts)), c(column, "tickets"))
}

volume_by_category <- function(t) {
  out <- count_by(t, "category")
  out$avg_hours <- vapply(out$category, function(name)
    mean_or_na(t$resolution_time_hours[which(t$category == name)]), numeric(1))
  out
}

volume_by_agent <- function(t) count_by(t, "agent")

agent_stats <- function(t) {
  name <- ifelse(is.na(t$agent), "Sem analista", t$agent)
  groups <- split(t, name)
  out <- data.frame(
    agent = names(groups),
    tickets = vapply(groups, nrow, integer(1)),
    open = vapply(groups, function(g) sum(g$status %in% OPEN_STATUSES), integer(1)),
    breached = vapply(groups, function(g) sum(g$sla_state == "breached"), integer(1)),
    avg_hours = vapply(groups, function(g) mean_or_na(g$resolution_time_hours), numeric(1)),
    row.names = NULL
  )
  out[order(-out$tickets, out$agent), ]
}

backlog <- function(t) {
  open <- t[t$status %in% OPEN_STATUSES, ]
  due <- as.numeric(open$sla_due_at)
  due[is.na(due)] <- as.numeric(open$date_opened)[is.na(due)]
  open[order(due), ]
}

weekly_trend <- function(t) {
  week_of <- function(x) {
    day <- as.Date(x, tz = "UTC")
    day - (as.integer(format(day, "%u")) - 1L)
  }
  opened <- week_of(t$date_opened)
  resolved <- week_of(t$date_resolved[!is.na(t$date_resolved)])
  if (!length(opened)) return(data.frame(week = as.Date(character()), opened = integer(), resolved = integer()))
  weeks <- seq(min(opened), max(c(opened, resolved)), by = 7)
  count <- function(x) as.integer(table(factor(as.character(x), levels = as.character(weeks))))
  data.frame(week = weeks, opened = count(opened), resolved = count(resolved))
}
