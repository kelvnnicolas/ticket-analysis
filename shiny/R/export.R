# Planilhas executam células que começam com =, +, - ou @. Títulos são digitados
# por usuários, então ganham um apóstrofo na frente.
csv_safe <- function(x) {
  risky <- !is.na(x) & grepl("^[=+@\t\r-]", x)
  x[risky] <- paste0("'", x[risky])
  x
}

report_frame <- function(t) {
  data.frame(
    numero = t$id, incidente = csv_safe(label_of(t$issue_type, TITLE_LABEL)),
    descricao = csv_safe(t$description), sistema = csv_safe(t$operating_system),
    categoria = csv_safe(label_of(t$category, CATEGORY_LABEL)),
    prioridade = label_of(t$priority, PRIORITY_LABEL), status = label_of(t$status, STATUS_LABEL),
    sla = label_of(t$sla_state, SLA_LABEL), prazo = local_time(t$sla_due_at),
    analista = csv_safe(t$agent), solicitante = csv_safe(t$customer),
    aberto_em = local_time(t$date_opened), resolvido_em = local_time(t$date_resolved),
    horas_resolucao = t$resolution_time_hours
  )
}

# Ponto e vírgula, vírgula decimal e BOM: abre direto no Excel em português.
write_report <- function(t, file) {
  con <- file(file, open = "w", encoding = "UTF-8")
  on.exit(close(con))
  cat("\ufeff", file = con)
  utils::write.csv2(report_frame(t), con, row.names = FALSE, na = "")
}
