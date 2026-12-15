# Leitura do PostgreSQL do SupportOps. Só SELECT: a sessão é aberta como somente leitura.

# Variáveis SUPPORTOPS_DB_* têm prioridade; sem elas, valem as do .env do repositório.
db_settings <- function(env_file = file.path("..", ".env")) {
  if (!nzchar(Sys.getenv("POSTGRES_USER")) && !nzchar(Sys.getenv("SUPPORTOPS_DB_USER")) &&
      file.exists(env_file)) {
    readRenviron(env_file)
  }
  pick <- function(name, fallback, default = "") {
    value <- Sys.getenv(name)
    if (nzchar(value)) value else Sys.getenv(fallback, default)
  }
  list(
    host = Sys.getenv("SUPPORTOPS_DB_HOST", "127.0.0.1"),
    port = as.integer(Sys.getenv("SUPPORTOPS_DB_PORT", "5435")),
    dbname = pick("SUPPORTOPS_DB_NAME", "POSTGRES_DB", "supportops"),
    user = pick("SUPPORTOPS_DB_USER", "POSTGRES_USER", "supportops"),
    password = pick("SUPPORTOPS_DB_PASSWORD", "POSTGRES_PASSWORD")
  )
}

db_connect <- function(env_file = file.path("..", ".env")) {
  do.call(DBI::dbConnect, c(
    list(RPostgres::Postgres()), db_settings(env_file),
    list(connect_timeout = 5, options = "-c default_transaction_read_only=on")
  ))
}

TICKETS_SQL <- "
  SELECT t.id, t.issue_type, t.description, t.operating_system, t.status,
         t.date_opened, t.date_resolved,
         t.resolution_time_hours::float8 AS resolution_time_hours,
         p.priority, p.max_resolution_time_hours::float8 AS sla_limit_hours,
         c.name AS category, a.name AS agent, u.name AS customer
  FROM tickets t
  LEFT JOIN sla_policies p ON p.id = t.sla_policy_id
  LEFT JOIN categories   c ON c.id = t.category_id
  LEFT JOIN agents       a ON a.id = t.agent_id
  LEFT JOIN customers    u ON u.id = t.customer_id
  ORDER BY t.date_opened DESC, t.id DESC"

HISTORY_SQL <- "
  SELECT h.ticket_id, h.status, h.changed_at, h.note, a.name AS agent
  FROM ticket_status_history h
  LEFT JOIN agents a ON a.id = h.changed_by_agent_id
  ORDER BY h.changed_at, h.id"

load_data <- function(env_file = file.path("..", ".env")) {
  con <- db_connect(env_file)
  on.exit(DBI::dbDisconnect(con), add = TRUE)
  list(
    tickets = DBI::dbGetQuery(con, TICKETS_SQL),
    history = DBI::dbGetQuery(con, HISTORY_SQL)
  )
}
