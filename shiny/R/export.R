# Planilhas executam células que começam com =, +, - ou @. Títulos são digitados
# por usuários, então ganham um apóstrofo na frente.
csv_safe <- function(x) {
  risky <- !is.na(x) & grepl("^[=+@\t\r-]", x)
  x[risky] <- paste0("'", x[risky])
  x
}
