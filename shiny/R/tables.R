tickets_frame <- function(t) {
  data.frame(
    id = t$id, title = label_of(t$issue_type, TITLE_LABEL), category = label_of(t$category, CATEGORY_LABEL),
    priority = label_of(t$priority, PRIORITY_LABEL), status = label_of(t$status, STATUS_LABEL),
    sla = label_of(t$sla_state, SLA_LABEL), agent = ifelse(is.na(t$agent), "—", t$agent),
    opened = local_time(t$date_opened)
  )
}

tickets_table <- function(t) {
  reactable::reactable(tickets_frame(t), defaultPageSize = 10, columns = list(
    id = reactable::colDef("Nº", width = 70), title = reactable::colDef("Incidente", minWidth = 180),
    category = reactable::colDef("Categoria"), priority = reactable::colDef("Prioridade"),
    status = reactable::colDef("Status", minWidth = 120), sla = reactable::colDef("SLA"),
    agent = reactable::colDef("Analista", minWidth = 130), opened = reactable::colDef("Aberto em", minWidth = 130)))
}

queue_table <- function(q) {
  d <- tickets_frame(q)[, c("id", "title", "priority", "sla", "agent")]
  d$due <- due_text(q$remaining_hours)
  reactable::reactable(d, defaultPageSize = 8, columns = list(
    id = reactable::colDef("Nº", width = 70), title = reactable::colDef("Incidente", minWidth = 180),
    priority = reactable::colDef("Prioridade"), sla = reactable::colDef("SLA"),
    agent = reactable::colDef("Analista"), due = reactable::colDef("Prazo", minWidth = 130)))
}

agents_table <- function(a) {
  a$avg_hours <- num(a$avg_hours, " h")
  reactable::reactable(a, columns = list(
    agent = reactable::colDef("Analista", minWidth = 140), tickets = reactable::colDef("Chamados"),
    open = reactable::colDef("Abertos"), breached = reactable::colDef("Fora do SLA"),
    avg_hours = reactable::colDef("Resolução média")))
}
