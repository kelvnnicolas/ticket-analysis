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

  db_down <- reactiveVal(FALSE)

  observe({
    invalidateLater(60000)
    input$refresh
    input$retry
    isolate(tryCatch({
      reload()
      db_down(FALSE)
      removeNotification("db_error")
    }, error = function(e) {
      message("Falha ao ler o banco: ", conditionMessage(e))
      db_down(TRUE)
      showNotification("Erro de conexão com o banco de dados. Verifique se o PostgreSQL está no ar.",
        id = "db_error", type = "error", duration = NULL)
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
    f$breach_only <- isTRUE(input$breach_only)
    f
  })
  filtered <- reactive(apply_filters(tickets(), filters()))

  clear_filter <- function(key) {
    if (key == "period") {
      shinyWidgets::updateRadioGroupButtons(session, "period", selected = "all")
    } else if (key == "breach_only") {
      update_switch("breach_only", value = FALSE)
    } else {
      updateSelectInput(session, key, selected = "")
    }
  }
  clear_all <- function() for (key in names(default_filters())) clear_filter(key)

  observeEvent(input$remove_filter, {
    if (input$remove_filter %in% names(default_filters())) clear_filter(input$remove_filter)
  })
  observeEvent(input$clear_all, clear_all())
  observeEvent(input$clear_empty, clear_all())

  chip_text <- function(key, value) {
    switch(key,
      priority = paste("Prioridade:", label_of(value, PRIORITY_LABEL)),
      category = paste("Categoria:", label_of(value, CATEGORY_LABEL)),
      status = paste("Status:", label_of(value, STATUS_LABEL)),
      agent = paste("Analista:", value),
      period = paste("Período:", value, "dias"),
      breach_only = "Só fora do SLA")
  }

  output$chips <- renderUI({
    active <- active_filters(filters())
    if (!length(active)) return(NULL)
    div(class = "chips", role = "group", `aria-label` = "Filtros ativos",
      lapply(names(active), function(key) {
        text <- chip_text(key, active[[key]])
        tags$span(class = "chip", text,
          tags$button(type = "button", `data-remove` = key, `aria-label` = paste("Remover filtro", text), "×"))
      }),
      actionLink("clear_all", "Limpar tudo"))
  })

  # Avisa só quando o usuário muda um filtro, não no carregamento
  last_filters <- reactiveVal(NULL)
  observe({
    now <- filters()
    before <- isolate(last_filters())
    if (!is.null(before) && !identical(before, now)) {
      showNotification("Filtros aplicados", id = "filters_toast", duration = 2.5)
    }
    last_filters(now)
  })

  observe({
    state <- if (db_down() && is.null(snapshot())) "error"
      else if (!is.null(snapshot()) && !nrow(filtered())) "empty" else "ok"
    session$sendCustomMessage("state", state)
  })
  overview <- reactive(overview_metrics(filtered(), history()))

  observeEvent(input$nav, {
    req(input$nav %in% names(VIEWS))
    nav_select("views", input$nav)
  })

  output$badge_open <- renderText(sum(filtered()$status %in% OPEN_STATUSES))
  output$badge_breach <- renderText(overview()$open_breached)
  # o CSS esconde o badge vazio; sem isto o Shiny nunca chegaria a preenchê-lo
  outputOptions(output, "badge_open", suspendWhenHidden = FALSE)
  outputOptions(output, "badge_breach", suspendWhenHidden = FALSE)

  output$data_status <- renderUI({
    if (db_down()) {
      return(tagList(
        p(class = "status-line", span(class = "dot is-down"), "Sem conexão"),
        p(class = "status-sub", "Última carga: sem registro")))
    }
    req(read_at())
    tagList(
      p(class = "status-line", span(class = "dot"), paste(nrow(tickets()), "tickets")),
      p(class = "status-sub", "Última carga: sem registro"),
      p(class = "status-sub", paste("Banco lido às", local_time(read_at(), "%H:%M")))
    )
  })

  help_tip <- function(text) {
    tooltip(tags$button(type = "button", class = "help", `aria-label` = "Como é calculado", "?"), text, options = list(animation = FALSE))
  }

  how_compliance <- function(o) {
    popover(
      tags$button(type = "button", class = "help", `aria-label` = "Como calculamos a conformidade", icon("info-lg")),
      p(paste(num(o$met), "resolvidos no prazo de", num(o$met + o$breached), "resolvidos com política de SLA.")),
      p("Chamados abertos não entram na conta. Resolver no instante exato do prazo conta como cumprido."),
      title = "Como calculamos", options = list(animation = FALSE))
  }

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
      kpi("MTTR", num(o$mttr, " h"), help_tip("Média de horas entre a abertura e a resolução dos chamados resolvidos ou fechados.")),
      kpi("FRT", num(o$frt, " h"), help_tip("Média de horas do primeiro Novo ao primeiro Em andamento, usando o histórico.")),
      kpi("Conformidade SLA", num(o$compliance, "%"), help_tip("Chamados resolvidos ou fechados dentro do prazo sobre todos os resolvidos com política de SLA.")))
  })

  output$kpis_sla <- renderUI({
    o <- overview()
    q <- backlog(filtered())
    div(class = "kpis",
      kpi("Vencidos em aberto", num(o$open_breached), alert = o$open_breached > 0),
      kpi("Em risco", num(sum(q$sla_state == "at_risk"))),
      kpi("Resolvidos no prazo", num(o$met)),
      kpi("Resolvidos fora do prazo", num(o$breached), alert = o$breached > 0),
      kpi("Conformidade SLA", num(o$compliance, "%"), how_compliance(o)))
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

  # ---- detalhe do chamado: busca na base toda, independe dos filtros ----
  opened_ticket <- reactiveVal(NULL)
  open_ticket <- function(id) {
    opened_ticket(id)
    session$sendCustomMessage("drawer", TRUE)
  }
  observeEvent(input$ticket_open, {
    if (input$ticket_open %in% tickets()$id) open_ticket(input$ticket_open)
  })
  observeEvent(input$search_ticket, {
    if (input$search_ticket %in% tickets()$id) open_ticket(input$search_ticket)
    else session$sendCustomMessage("notfound", paste("Chamado", input$search_ticket, "não encontrado."))
  })
  output$ticket_detail <- renderUI({
    req(opened_ticket())
    ticket <- tickets()[tickets()$id == opened_ticket(), ]
    req(nrow(ticket) == 1)
    ticket_detail(ticket, history()[history()$ticket_id == ticket$id, ])
  })
  outputOptions(output, "ticket_detail", suspendWhenHidden = FALSE)

  # ---- exportação ----
  observeEvent(input$export_open, {
    showModal(modalDialog(
      title = "Exportar relatório",
      p(paste("O CSV terá", nrow(filtered()), "chamados, respeitando os filtros aplicados.")),
      footer = tagList(modalButton("Cancelar"), downloadButton("export_csv", "Baixar CSV", class = "btn-primary")),
      easyClose = TRUE))
  })
  output$export_csv <- downloadHandler(
    filename = function() format(Sys.Date(), "supportops-%Y-%m-%d.csv"),
    content = function(file) {
      write_report(filtered(), file)
      removeModal()
      showNotification("Exportação concluída", duration = 3)
    },
    contentType = "text/csv; charset=utf-8"
  )
}
