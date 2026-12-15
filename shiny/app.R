# SupportOps em Shiny. Rodar da raiz do repositório: shiny::runApp("shiny")
# Os arquivos de R/ são carregados pelo próprio Shiny antes deste.
library(shiny)
library(bslib)

shinyApp(app_ui(), app_server)
