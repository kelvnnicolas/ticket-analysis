app_server <- function(input, output, session) {
  snapshot <- reactiveVal(NULL)
  read_at <- reactiveVal(NULL)

  # Só atualiza o app quando algo muda: dados ou situação de SLA de algum chamado.
  reload <- function() {
    data <- load_data()
    data$tickets <- evaluate_sla(data$tickets, Sys.time())
    key <- function(d) list(d$tickets[, setdiff(names(d$tickets), c("elapsed_hours", "remaining_hours"))], d$history)
    old <- isolate(snapshot())
    if (is.null(old) || !identical(key(old), key(data))) snapshot(data)
    read_at(Sys.time())
    invisible(TRUE)
  }

  observe({
    invalidateLater(60000)
    input$refresh
    isolate(tryCatch(reload(), error = function(e) {
      message("Falha ao ler o banco: ", conditionMessage(e))
    }))
  })

  tickets <- reactive({ req(snapshot()); snapshot()$tickets })
  history <- reactive({ req(snapshot()); snapshot()$history })

  observeEvent(tickets(), {
    agents <- sort(unique(tickets()$agent))
    updateSelectInput(session, "agent", choices = c(stats::setNames("", "Todos"), agents),
      selected = isolate(input$agent))
  })

  filters <- reactive({
    f <- default_filters()
    for (k in c("priority", "category", "status", "agent", "period")) {
      if (!is.null(input[[k]])) f[[k]] <- input[[k]]
    }
    f
  })
  filtered <- reactive(apply_filters(tickets(), filters()))
  overview <- reactive(overview_metrics(filtered(), history()))

  observeEvent(input$nav, {
    req(input$nav %in% names(VIEWS))
    nav_select("views", input$nav)
  })

  output$badge_open <- renderText(sum(filtered()$status %in% OPEN_STATUSES))
  output$badge_breach <- renderText(overview()$open_breached)

  output$data_status <- renderUI({
    req(read_at())
    tagList(
      p(class = "status-line", span(class = "dot"), paste(nrow(tickets()), "tickets")),
      p(class = "status-sub", "Última carga: sem registro"),
      p(class = "status-sub", paste("Banco lido às", local_time(read_at(), "%H:%M")))
    )
  })

  kpi <- function(label, value, help = NULL, alert = FALSE) {
    div(class = paste("kpi", if (alert) "is-alert"),
      p(class = "kpi-label", label, help),
      p(class = "kpi-value", `data-count` = "true", value))
  }

  output$kpis_overview <- renderUI({
    o <- overview()
    div(class = "kpis",
      kpi("Chamados", num(o$total)),
      kpi("Abertos", num(o$open)),
      kpi("SLA vencido", num(o$open_breached), alert = o$open_breached > 0),
      kpi("MTTR", num(o$mttr, " h")),
      kpi("FRT", num(o$frt, " h")),
      kpi("Conformidade SLA", num(o$compliance, "%")))
  })

  output$kpis_sla <- renderUI({
    o <- overview()
    q <- backlog(filtered())
    div(class = "kpis",
      kpi("Vencidos em aberto", num(o$open_breached), alert = o$open_breached > 0),
      kpi("Em risco", num(sum(q$sla_state == "at_risk"))),
      kpi("Resolvidos no prazo", num(o$met)),
      kpi("Resolvidos fora do prazo", num(o$breached), alert = o$breached > 0),
      kpi("Conformidade SLA", num(o$compliance, "%")))
  })

  output$chart_trend <- plotly::renderPlotly(trend_chart(weekly_trend(filtered())))
  output$chart_status <- plotly::renderPlotly({
    n <- vapply(names(STATUS_LABEL), function(s) sum(filtered()$status == s), numeric(1))
    bar_chart(unname(STATUS_LABEL), unname(n))
  })
  output$chart_priority <- plotly::renderPlotly({
    n <- vapply(names(PRIORITY_LABEL), function(s) sum(filtered()$priority %in% s), numeric(1))
    bar_chart(unname(PRIORITY_LABEL), unname(n))
  })
  output$chart_compliance <- plotly::renderPlotly({
    d <- compliance_by_priority(filtered()); req(nrow(d) > 0)
    bar_chart(label_of(d$priority, PRIORITY_LABEL), d$compliance, text = num(d$compliance, "%"),
      hover = "%{y}: %{text} no prazo<extra></extra>")
  })
  output$chart_category <- plotly::renderPlotly({
    d <- volume_by_category(filtered()); req(nrow(d) > 0)
    bar_chart(label_of(d$category, CATEGORY_LABEL), d$tickets)
  })
  output$chart_category_hours <- plotly::renderPlotly({
    d <- volume_by_category(filtered()); d <- d[!is.na(d$avg_hours), ]; req(nrow(d) > 0)
    d <- d[order(-d$avg_hours), ]
    bar_chart(label_of(d$category, CATEGORY_LABEL), d$avg_hours, text = num(d$avg_hours, " h"))
  })
  output$chart_issues <- plotly::renderPlotly({
    d <- head(count_by(filtered(), "issue_type"), 8); req(nrow(d) > 0)
    bar_chart(label_of(d$issue_type, TITLE_LABEL), d$tickets)
  })
  output$chart_agent <- plotly::renderPlotly({
    d <- volume_by_agent(filtered()); req(nrow(d) > 0)
    bar_chart(d$agent, d$tickets)
  })

  output$tbl_tickets <- reactable::renderReactable(tickets_table(filtered()))
  output$tbl_queue <- reactable::renderReactable(queue_table(backlog(filtered())))
  output$tbl_agents <- reactable::renderReactable(agents_table(agent_stats(filtered())))
}
