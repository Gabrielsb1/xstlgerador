// Placa Dia das Mães premium com cores personalizadas
titulo = "Feliz Dia das Mães";
nome = "__NOME_MVP__";
fonte_geral = "__FONTE_GERAL__";
cor_primaria = "__COR_PRIMARIA__";
cor_secundaria = "__COR_SECUNDARIA__";
cor_texto = "__COR_TEXTO__";

esp_base = 1.5;
alt_relevo = 2.0;

function largura_placa() = max(58, len(titulo) * 2.6 + len(nome) * 3.0 + 16);
function altura_placa() = 36;

module contorno_moldura() {
  w = largura_placa();
  h = altura_placa();
  difference() {
    offset(2.2) offset(-2.2) square([w, h], center = true);
    offset(0.9) offset(-0.9) square([w - 7, h - 7], center = true);
  }
}

module base_placa() {
  w = largura_placa();
  h = altura_placa();
  linear_extrude(esp_base)
    square([w, h], center = true);
}

union() {
  base_placa();
  translate([0, 0, esp_base])
    linear_extrude(alt_relevo)
      contorno_moldura();
  translate([0, 7, esp_base])
    linear_extrude(alt_relevo + 0.35)
      text(titulo, size = min(4.8, 42 / len(titulo)), font = fonte_geral, halign = "center", valign = "center");
  translate([0, -9, esp_base])
    linear_extrude(alt_relevo + 0.35)
      text(nome, size = min(7.2, 50 / max(len(nome), 1)), font = fonte_geral, halign = "center", valign = "center");
}
