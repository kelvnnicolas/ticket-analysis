default_filters <- function() {
  list(priority = "", category = "", status = "", agent = "", period = "all", breach_only = FALSE)
}

# O período conta a partir do chamado mais recente da base, não do relógio:
# assim a janela continua útil numa base de demonstração parada há dias.
apply_filters <- function(t, f) {
  keep <- rep(TRUE, nrow(t))
  for (column in c("priority", "category", "status", "agent")) {
    if (nzchar(f[[column]])) keep <- keep & !is.na(t[[column]]) & t[[column]] == f[[column]]
  }
  if (f$period != "all" && nrow(t)) {
    keep <- keep & t$date_opened >= max(t$date_opened) - as.numeric(f$period) * 86400
  }
  if (isTRUE(f$breach_only)) keep <- keep & t$sla_state == "breached"
  t[keep, , drop = FALSE]
}

# Somente os filtros diferentes do padrão, na ordem em que aparecem como chips.
active_filters <- function(f) {
  defaults <- default_filters()
  f[vapply(names(defaults), function(k) !identical(f[[k]], defaults[[k]]), logical(1))] |>
    (\(x) x[intersect(names(defaults), names(x))])()
}
