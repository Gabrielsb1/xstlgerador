// Coração premium com nome e cores personalizadas
nome = "__NOME_MVP__";
fonte_geral = "__FONTE_GERAL__";
cor_primaria = "__COR_PRIMARIA__";
cor_secundaria = "__COR_SECUNDARIA__";
cor_texto = "__COR_TEXTO__";

s = 14;
esp = 1.55;
alt_nome = 2.1;

module forma_coracao() {
  union() {
    translate([-s * 0.52, s * 0.12, 0])
      circle(s * 0.52, $fn = 48);
    translate([s * 0.52, s * 0.12, 0])
      circle(s * 0.52, $fn = 48);
    rotate(45)
      square(s * 0.76, center = true);
  }
}

union() {
  linear_extrude(esp)
    forma_coracao();
  translate([0, -s * 0.06, esp])
    linear_extrude(alt_nome)
      text(nome, size = min(6.2, 26 / max(len(nome), 1)), font = fonte_geral, halign = "center", valign = "center");
}
