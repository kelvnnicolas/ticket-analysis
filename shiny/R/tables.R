tickets_frame <- function(t) {
  data.frame(
    id = t$id, title = label_of(t$issue_type, TITLE_LABEL), category = label_of(t$category, CATEGORY_LABEL),
    priority = label_of(t$priority, PRIORITY_LABEL), status = label_of(t$status, STATUS_LABEL),
    sla = label_of(t$sla_state, SLA_LABEL), agent = ifelse(is.na(t$agent), "—", t$agent),
    opened = local_time(t$date_opened)
  )
}

TABLE_TEXT <- reactable::reactableLang(
  searchPlaceholder = "Buscar na tabela", noData = "Nenhum ticket encontrado",
  pageInfo = "{rowStart} a {rowEnd} de {rows}", pagePrevious = "Anterior", pageNext = "Próxima",
  pageNumberLabel = "Página {page}", pagePreviousLabel = "Página anterior", pageNextLabel = "Próxima página")

# Pílula com texto sempre visível: a cor nunca é o único sinal. A classe vem de um
# código fixo do banco (status, prioridade, SLA), nunca de texto digitado.
pill_column <- function(name, codes, prefix, ...) {
  reactable::colDef(name, html = TRUE, ..., cell = function(value, index) {
    sprintf('<span class="pill %s-%s">%s</span>', prefix,
            gsub("[^a-z_]", "", tolower(codes[index])), htmltools::htmlEscape(value))
  })
}

base_table <- function(data, columns, codes = NULL, ...) {
  reactable::reactable(data, columns = columns, language = TABLE_TEXT, highlight = TRUE,
    rowClass = if (!is.null(codes)) function(index) if (codes[index] %in% "breached") "is-breached", ...)
}

# O botão no título abre o detalhe pelo teclado; o clique na linha também abre.
title_column <- function(ids) {
  reactable::colDef("Incidente", minWidth = 190, html = TRUE, cell = function(value, index) {
    sprintf('<button type="button" class="row-link" data-ticket="%d">%s</button>',
            as.integer(ids[index]), htmltools::htmlEscape(value))
  })
}

tickets_table <- function(t) {
  base_table(tickets_frame(t), codes = t$sla_state, defaultPageSize = 10, searchable = TRUE, columns = list(
    id = reactable::colDef("Nº", width = 70), title = title_column(t$id),
    category = reactable::colDef("Categoria"),
    priority = pill_column("Prioridade", t$priority, "prio"),
    status = pill_column("Status", t$status, "status", minWidth = 130),
    sla = pill_column("SLA", t$sla_state, "sla"),
    agent = reactable::colDef("Analista", minWidth = 130), opened = reactable::colDef("Aberto em", minWidth = 130)))
}

queue_table <- function(q) {
  d <- tickets_frame(q)[, c("id", "title", "priority", "sla", "agent")]
  d$due <- due_text(q$remaining_hours)
  base_table(d, codes = q$sla_state, defaultPageSize = 8, columns = list(
    id = reactable::colDef("Nº", width = 70), title = title_column(q$id),
    priority = pill_column("Prioridade", q$priority, "prio"), sla = pill_column("SLA", q$sla_state, "sla"),
    agent = reactable::colDef("Analista"), due = reactable::colDef("Prazo", minWidth = 130)))
}

agents_table <- function(a) {
  a$avg_hours <- num(a$avg_hours, " h")
  base_table(a, columns = list(
    agent = reactable::colDef("Analista", minWidth = 140), tickets = reactable::colDef("Chamados"),
    open = reactable::colDef("Abertos"), breached = reactable::colDef("Fora do SLA"),
    avg_hours = reactable::colDef("Resolução média")))
}
