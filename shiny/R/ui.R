VIEWS <- list(
  overview    = list(title = "Visão geral", icon = "grid-1x2", group = "Análise"),
  sla         = list(title = "SLA",         icon = "stopwatch", group = "Análise"),
  categories  = list(title = "Categorias",  icon = "tags", group = "Análise"),
  tickets     = list(title = "Tickets",     icon = "ticket-perforated", group = "Operação"),
  agents      = list(title = "Analistas",   icon = "people", group = "Operação"),
  methodology = list(title = "Metodologia", icon = "journal-text", group = "Operação")
)

icon <- function(name) bsicons::bs_icon(name, a11y = "deco", class = "nav-icon")

nav_item <- function(id) {
  view <- VIEWS[[id]]
  badge <- switch(id,
    tickets = tags$span(class = "badge-count", title = "Chamados abertos", textOutput("badge_open", inline = TRUE)),
    sla = tags$span(class = "badge-count is-alert", title = "Abertos com SLA vencido", textOutput("badge_breach", inline = TRUE))
  )
  tags$button(
    type = "button", class = "nav-item", `data-view` = id, `data-label` = view$title,
    `aria-current` = if (id == "overview") "page",
    icon(view$icon), tags$span(class = "nav-label", view$title), badge
  )
}

sidebar <- function() {
  groups <- unique(vapply(VIEWS, `[[`, "", "group"))
  tags$nav(
    class = "sidebar", id = "sidebar", `aria-label` = "Principal",
    div(class = "brand",
      span(class = "brand-mark", icon("headset")),
      div(class = "brand-text", span(class = "brand-name", "SupportOps"), span(class = "brand-sub", "IT Ticket Analytics"))
    ),
    tags$button(type = "button", id = "collapse", class = "collapse-btn",
      `aria-label` = "Recolher menu", `aria-expanded` = "true", icon("chevron-left")),
    div(class = "search",
      icon("search"),
      tags$input(type = "search", id = "nav-search", placeholder = "Nº do chamado ou tela",
        `aria-label` = "Buscar chamado pelo número ou abrir uma tela", autocomplete = "off"),
      tags$kbd(id = "search-kbd", "Ctrl K"),
      tags$span(id = "search-status", class = "sr-only", role = "status")
    ),
    div(class = "nav-list", id = "nav-list",
      span(class = "indicator", `aria-hidden` = "true"),
      lapply(groups, function(g) {
        tagList(
          p(class = "nav-group", g),
          lapply(names(Filter(function(v) v$group == g, VIEWS)), nav_item)
        )
      })
    ),
    div(class = "status-card", uiOutput("data_status"),
      actionButton("refresh", NULL, icon = icon("arrow-clockwise"), class = "icon-btn", `aria-label` = "Atualizar dados"))
  )
}

filter_select <- function(id, label, choices) {
  selectInput(id, label, choices = c(stats::setNames("", "Todos"), choices), selectize = FALSE)
}

choices_of <- function(map) stats::setNames(names(map), unname(map))

filter_bar <- function() {
  div(class = "filters", id = "filters",
    filter_select("priority", "Prioridade", choices_of(PRIORITY_LABEL)),
    filter_select("category", "Categoria", choices_of(CATEGORY_LABEL)),
    filter_select("status", "Status", choices_of(STATUS_LABEL)),
    filter_select("agent", "Analista", NULL),
    shinyWidgets::radioGroupButtons("period", "Período",
      choices = c("7d" = "7", "30d" = "30", "90d" = "90", "Tudo" = "all"), selected = "all")
  )
}

panel_card <- function(title, ..., wide = FALSE) {
  tags$section(class = paste("panel", if (wide) "wide"), tags$h2(title), ...)
}

plot_box <- function(id, height = "280px") plotly::plotlyOutput(id, height = height)

view_panels <- function() {
  navset_hidden(
    id = "views",
    nav_panel_hidden("overview",
      uiOutput("kpis_overview"),
      div(class = "grid",
        panel_card("Abertura e resolução por semana", plot_box("chart_trend"), wide = TRUE),
        panel_card("Chamados por status", plot_box("chart_status")),
        panel_card("Chamados por prioridade", plot_box("chart_priority")))),
    nav_panel_hidden("sla",
      uiOutput("kpis_sla"),
      div(class = "grid",
        panel_card("Conformidade por prioridade", plot_box("chart_compliance"), wide = TRUE),
        panel_card("Fila por prazo", reactable::reactableOutput("tbl_queue"), wide = TRUE))),
    nav_panel_hidden("categories",
      div(class = "grid",
        panel_card("Volume por categoria", plot_box("chart_category")),
        panel_card("Tempo médio de resolução (h)", plot_box("chart_category_hours")),
        panel_card("Problemas mais frequentes", plot_box("chart_issues"), wide = TRUE))),
    nav_panel_hidden("tickets",
      div(class = "grid",
        panel_card("Chamados", reactable::reactableOutput("tbl_tickets"), wide = TRUE))),
    nav_panel_hidden("agents",
      div(class = "grid",
        panel_card("Volume por analista", plot_box("chart_agent"), wide = TRUE),
        panel_card("Desempenho por analista", reactable::reactableOutput("tbl_agents"), wide = TRUE))),
    nav_panel_hidden("methodology", methodology())
  )
}

methodology <- function() {
  tags$section(class = "panel prose",
    tags$h2("Como os números são calculados"),
    tags$ul(
      tags$li("SLA em horas corridas: Alta 24 h, Média 48 h, Baixa 72 h, contadas da abertura."),
      tags$li("Em risco: chamado aberto com 80% ou mais do prazo consumido."),
      tags$li("MTTR: média de horas entre abertura e resolução dos chamados resolvidos ou fechados."),
      tags$li("FRT: média de horas do primeiro Novo ao primeiro Em andamento."),
      tags$li("Conformidade: resolvidos dentro do prazo sobre todos os resolvidos com política.")
    ),
    tags$p("Os dados são sintéticos e vêm do PostgreSQL do SupportOps.")
  )
}

app_theme <- function() {
  bs_theme(
    version = 5, primary = "#2f5d8a", bg = "#ffffff", fg = "#24211d",
    base_font = font_collection("-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"),
    heading_font = font_collection("-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif")
  )
}

app_ui <- function() {
  page_fillable(
    theme = app_theme(), title = "SupportOps — IT Ticket Analytics", lang = "pt-BR",
    padding = 0, gap = 0, fillable_mobile = TRUE,
    tags$head(
      tags$meta(name = "viewport", content = "width=device-width, initial-scale=1"),
      tags$link(rel = "stylesheet", href = "css/supportops.css")
    ),
    div(class = "shell", id = "shell",
      sidebar(),
      div(class = "overlay", id = "overlay"),
      tags$main(class = "content", id = "content",
        tags$header(class = "topbar",
          tags$button(type = "button", id = "menu", class = "icon-btn menu-btn", `aria-label` = "Abrir menu",
            `aria-expanded` = "false", `aria-controls` = "sidebar", icon("list")),
          tags$h1(id = "view-title", VIEWS$overview$title)
        ),
        filter_bar(),
        view_panels()
      )
    ),
    tags$script(src = "js/supportops.js")
  )
}
