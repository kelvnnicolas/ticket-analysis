# Compara os números do app com os da API, lendo o mesmo banco.
# Precisa da API no ar e das variáveis de conexão (ver shiny/R/db.R).
# Rodar da raiz: Rscript shiny/tests/test_parity.R [url_da_api]
for (f in c("sla.R", "metrics.R", "db.R")) source(file.path("shiny/R", f))
api <- c(commandArgs(TRUE), "http://127.0.0.1:8010")[1]
get <- function(path) jsonlite::fromJSON(paste0(api, path))

failures <- 0L
check <- function(name, expr) {
  ok <- tryCatch(isTRUE(expr), error = function(e) { message(conditionMessage(e)); FALSE })
  cat(if (ok) "ok   " else "FALHA", name, "\n")
  if (!ok) failures <<- failures + 1L
}
same <- function(a, b) isTRUE(all.equal(as.numeric(a), as.numeric(b), tolerance = 1e-6))

data <- load_data(".env")
t <- evaluate_sla(data$tickets, Sys.time())
o <- overview_metrics(t, data$history)
a <- get("/analytics/overview")
pairs <- c(total = "total_volume", resolved = "resolved_volume", open = "open_volume",
  open_breached = "open_breached", mttr = "avg_resolution_time_hrs",
  median = "median_resolution_time_hrs", p90 = "p90_resolution_time_hrs",
  frt = "avg_first_response_time_hrs", compliance = "compliance_rate_percent",
  breached = "breached_tickets", met = "met_sla_tickets")
for (k in names(pairs)) check(paste("overview:", pairs[[k]], "=", a[[pairs[[k]]]]), same(o[[k]], a[[pairs[[k]]]]))

c_app <- compliance_by_priority(t); c_api <- get("/analytics/sla-compliance")
check("conformidade por prioridade", identical(c_app$priority, c_api$priority) &&
  same(c_app$compliance, c_api$compliance_rate_percent) && same(c_app$breached, c_api$breached))

sorted <- function(x, key) x[order(x[[key]]), ]
cat_app <- sorted(volume_by_category(t), "category"); cat_api <- sorted(get("/analytics/by-category"), "category")
check("volume e tempo por categoria", same(cat_app$tickets, cat_api$tickets) &&
  same(cat_app$avg_hours, cat_api$avg_resolution_time_hours))
ag_app <- sorted(volume_by_agent(t), "agent"); ag_api <- sorted(get("/analytics/by-agent"), "agent")
check("volume por analista", identical(ag_app$agent, ag_api$agent) && same(ag_app$tickets, ag_api$tickets_handled))

q_app <- backlog(t); q_api <- get("/analytics/backlog")$tickets
check("fila: mesma ordem", identical(as.integer(q_app$id), as.integer(q_api$id)))
check("fila: mesmos estados de SLA", identical(q_app$sla_state, q_api$sla_state))
check("fila: tempo restante", max(abs(q_app$remaining_hours - q_api$remaining_hours)) < 0.05)

if (failures) stop(failures, " verificação(ões) falharam", call. = FALSE)
cat("App e API concordam.\n")
