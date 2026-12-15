# Nomes dos dados de exemplo traduzidos só na tela, como no painel web.
STATUS_LABEL <- c(New = "Novo", Assigned = "Atribuído", "In Progress" = "Em andamento",
                  Resolved = "Resolvido", Closed = "Fechado")
PRIORITY_LABEL <- c(High = "Alta", Medium = "Média", Low = "Baixa")
SLA_LABEL <- c(breached = "Vencido", at_risk = "Em risco", on_track = "Em dia",
               met = "Cumprido", no_policy = "Sem política")
CATEGORY_LABEL <- c(Access = "Acesso", Hardware = "Hardware", Network = "Rede", Software = "Software")
TITLE_LABEL <- c("Email not working" = "E-mail não funciona", "Password Reset" = "Redefinição de senha",
                 "Printer Error" = "Erro na impressora", "Slow Performance" = "Lentidão",
                 "VPN Issue" = "Falha na VPN")

# Valor sem tradução (digitado pelo usuário) aparece como está.
label_of <- function(values, map) {
  out <- unname(map[values])
  out[is.na(out)] <- values[is.na(out)]
  out
}

num <- function(x, suffix = "") {
  ifelse(is.na(x), "—", paste0(format(round(x, 2), big.mark = ".", decimal.mark = ",", trim = TRUE,
                                      drop0trailing = TRUE, scientific = FALSE), suffix))
}

local_time <- function(x, fmt = "%d/%m/%y %H:%M") {
  ifelse(is.na(x), "—", format(x, fmt, tz = Sys.timezone()))
}

due_text <- function(remaining) {
  span <- function(h) {
    if (h < 1) paste(max(1, round(h * 60)), "min") else if (h < 48) paste(round(h), "h") else paste(round(h / 24), "dias")
  }
  vapply(remaining, function(r) {
    if (is.na(r)) "—" else if (r < 0) paste(span(-r), "de atraso") else paste("restam", span(r))
  }, character(1))
}
