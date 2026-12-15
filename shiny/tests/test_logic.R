# Regras de SLA, métricas e filtros com dados fixos (sem banco).
# Rodar da raiz do repositório: Rscript shiny/tests/test_logic.R
for (f in c("sla.R", "metrics.R", "filters.R", "export.R")) source(file.path("shiny/R", f))

failures <- 0L
check <- function(name, expr) {
  ok <- tryCatch(isTRUE(expr), error = function(e) { message(conditionMessage(e)); FALSE })
  cat(if (ok) "ok   " else "FALHA", name, "\n")
  if (!ok) failures <<- failures + 1L
}

now <- as.POSIXct("2026-03-31 12:00:00", tz = "UTC")
h <- function(x) now - x * 3600
tickets <- data.frame(
  id = 1:7,
  status = c("New", "Assigned", "In Progress", "Resolved", "Closed", "Closed", "New"),
  date_opened = c(h(1), h(19.3), h(25), h(100), h(200), h(24 * 40), h(5)),
  date_resolved = .POSIXct(c(NA, NA, NA, h(76), h(100), h(24 * 40 - 10), NA), tz = "UTC"),
  resolution_time_hours = c(NA, NA, NA, 24, 100, 10, NA),
  sla_limit_hours = c(24, 24, 24, 24, 72, 48, NA),
  priority = c("High", "High", "High", "High", "Low", "Medium", NA),
  category = c("Network", "Access", "Network", "Software", "Hardware", "Network", "Access"),
  agent = c(NA, "Ana", "Ana", "Bia", "Bia", "Ana", NA)
)
t <- evaluate_sla(tickets, now)

check("estados de SLA seguem a API",
  identical(t$sla_state, c("on_track", "at_risk", "breached", "met", "breached", "met", "no_policy")))
check("resolver no instante do prazo conta como cumprido", t$sla_state[4] == "met")
check("restante só existe em chamado aberto", identical(round(t$remaining_hours, 1), c(23, 4.7, -1, NA, NA, NA, NA)))

o <- overview_metrics(t, history = data.frame(
  ticket_id = c(3, 3, 3, 4), status = c("New", "In Progress", "In Progress", "New"),
  changed_at = c(h(25), h(23), h(1), h(100))))
check("volumes", o$total == 7 && o$open == 4 && o$resolved == 3 && o$open_breached == 1)
check("MTTR é a média dos resolvidos", o$mttr == round(mean(c(24, 100, 10)), 2))
check("FRT usa o primeiro New e o primeiro In Progress", o$frt == 2)
check("conformidade = cumpridos / resolvidos com política", o$compliance == round(2 / 3 * 100, 2))
empty <- overview_metrics(t[0, ], data.frame(ticket_id = integer(), status = character(), changed_at = now[0]))
check("sem chamados não há erro nem NaN", empty$total == 0 && is.na(empty$mttr) && is.na(empty$compliance) && is.na(empty$frt))

f <- default_filters()
check("sem filtro mantém tudo", nrow(apply_filters(t, f)) == 7)
check("prioridade", identical(apply_filters(t, modifyList(f, list(priority = "High")))$id, 1:4))
check("fora do SLA", identical(apply_filters(t, modifyList(f, list(breach_only = TRUE)))$id, c(3L, 5L)))
check("período conta a partir do chamado mais recente",
  identical(apply_filters(t, modifyList(f, list(period = "7")))$id, c(1L, 2L, 3L, 4L, 7L)))
check("filtros ativos viram chips", identical(names(active_filters(modifyList(f, list(status = "New", period = "30")))), c("status", "period")))

check("CSV neutraliza fórmula", identical(csv_safe(c("=1+1", "@x", "-2", "ok", NA)), c("'=1+1", "'@x", "'-2", "ok", NA)))

source("shiny/R/labels.R")
file <- tempfile(fileext = ".csv")
sample <- transform(t, issue_type = c("=HYPERLINK(1)", rep("VPN Issue", 6)), description = NA, operating_system = "Linux", customer = "Cliente")
write_report(sample, file)
report <- read.csv2(file, fileEncoding = "UTF-8-BOM")
check("exportação leva todas as linhas e neutraliza fórmula",
  nrow(report) == 7 && report$incidente[1] == "'=HYPERLINK(1)" && report$incidente[2] == "Falha na VPN")

if (failures) stop(failures, " verificação(ões) falharam", call. = FALSE)
cat("Todas as verificações passaram.\n")
