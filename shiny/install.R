# Instala o que falta para rodar o app: Rscript shiny/install.R
pkgs <- c("shiny", "bslib", "bsicons", "shinyWidgets", "htmltools",
          "plotly", "reactable", "DBI", "RPostgres", "jsonlite")
missing <- setdiff(pkgs, rownames(installed.packages()))
if (length(missing)) install.packages(missing, repos = "https://cloud.r-project.org")
