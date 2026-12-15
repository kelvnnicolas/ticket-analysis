ACCENT <- "#2f5d8a"
NEUTRAL <- "#8a8177"
INK <- "#3d3933"
GRID <- "#e9e4dc"

base_layout <- function(p, ...) {
  p <- plotly::layout(p,
    font = list(family = "-apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif", color = INK, size = 12),
    paper_bgcolor = "rgba(0,0,0,0)", plot_bgcolor = "rgba(0,0,0,0)",
    margin = list(l = 8, r = 8, t = 8, b = 8),
    hoverlabel = list(bgcolor = "#24211d", font = list(color = "#ffffff")), ...)
  plotly::config(p, displayModeBar = FALSE, responsive = TRUE)
}

# Uma série por gráfico usa sempre a cor de destaque; o valor vai rotulado na barra.
bar_chart <- function(labels, values, text = num(values), hover = "%{y}: %{text}<extra></extra>", ...) {
  p <- plotly::plot_ly(
    x = values, y = factor(labels, levels = rev(labels)), type = "bar", orientation = "h",
    marker = list(color = ACCENT), text = text, textposition = "outside", cliponaxis = FALSE,
    hovertemplate = hover)
  base_layout(p, bargap = 0.35, ...,
    xaxis = list(title = "", showgrid = FALSE, showticklabels = FALSE, zeroline = FALSE,
                 fixedrange = TRUE, range = c(0, max(values, 1, na.rm = TRUE) * 1.18)),
    yaxis = list(title = "", ticks = "", automargin = TRUE, fixedrange = TRUE))
}

trend_chart <- function(weeks) {
  p <- plotly::plot_ly(weeks, x = ~week)
  p <- plotly::add_trace(p, y = ~opened, type = "scatter", mode = "lines", name = "Abertos",
    line = list(color = ACCENT, width = 2))
  p <- plotly::add_trace(p, y = ~resolved, type = "scatter", mode = "lines", name = "Resolvidos",
    line = list(color = NEUTRAL, width = 2, dash = "dot"))
  base_layout(p, hovermode = "x unified",
    legend = list(orientation = "h", x = 0, y = 1.15),
    xaxis = list(title = "", showgrid = FALSE, tickformat = "%d/%m", hoverformat = "Semana de %d/%m", fixedrange = TRUE),
    yaxis = list(title = "", gridcolor = GRID, zeroline = FALSE, rangemode = "tozero", fixedrange = TRUE))
}
