// Marcador de livro premium com nome e cores personalizadas
nome = "__NOME_MVP__";
fonte_geral = "__FONTE_GERAL__";
cor_primaria = "__COR_PRIMARIA__";
cor_secundaria = "__COR_SECUNDARIA__";
cor_texto = "__COR_TEXTO__";

larg = max(22, len(nome) * 2.3 + 10);
alt = 90;
esp_base = 1.6;
raio = 2.8;
furo_d = 4.2;

module base_marcador() {
  linear_extrude(esp_base)
    offset(raio)
      square([larg - 2 * raio, alt - 2 * raio], center = true);
}

difference() {
  base_marcador();
  translate([0, 0, 0.45])
    linear_extrude(esp_base)
      text(nome, size = min(8.5, (larg - 4) * 1.9 / max(len(nome), 1)), font = fonte_geral, halign = "center", valign = "center");
  translate([0, alt / 2 - 8, -0.1])
    cylinder(d = furo_d, h = esp_base + 0.2, $fn = 48);
}
