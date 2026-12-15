# Conteúdo do painel lateral. Tudo vira texto em tags, então o HTML é escapado.
GENERATOR_MARKER <- "Gerado por generate_open_tickets.py"

ticket_detail <- function(t, history) {
  is_open <- t$status %in% OPEN_STATUSES
  text <- function(x) if (is.na(x) || !nzchar(x) || identical(x, GENERATOR_MARKER)) "—" else x
  facts <- list(
    "Status" = label_of(t$status, STATUS_LABEL),
    "Prioridade" = text(label_of(t$priority, PRIORITY_LABEL)),
    "Situação do SLA" = label_of(t$sla_state, SLA_LABEL),
    "Meta de SLA" = num(t$sla_limit_hours, " h"),
    "Prazo" = local_time(t$sla_due_at),
    "Tempo restante" = if (is_open) due_text(t$remaining_hours) else "—",
    "Tempo decorrido" = num(t$elapsed_hours, " h"),
    "Categoria" = text(label_of(t$category, CATEGORY_LABEL)),
    "Analista" = text(t$agent),
    "Solicitante" = text(t$customer),
    "Sistema operacional" = text(t$operating_system),
    "Aberto em" = local_time(t$date_opened),
    "Resolvido em" = local_time(t$date_resolved),
    "Horas até resolver" = num(t$resolution_time_hours, " h"),
    "Descrição" = text(t$description)
  )
  tagList(
    p(class = "detail-id", paste0("Chamado nº ", t$id)),
    tags$h3(class = "detail-title", label_of(t$issue_type, TITLE_LABEL)),
    tags$dl(class = "facts", lapply(names(facts), function(k) div(tags$dt(k), tags$dd(facts[[k]])))),
    tags$h3(class = "detail-section", "Histórico"),
    if (!nrow(history)) p("Sem mudanças de status registradas.") else
      tags$ol(class = "timeline", lapply(seq_len(nrow(history)), function(i) {
        h <- history[i, ]
        tags$li(strong(label_of(h$status, STATUS_LABEL)), span(local_time(h$changed_at)),
          if (!is.na(h$note) && nzchar(h$note)) p(h$note))
      }))
  )
}
