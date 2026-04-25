// Dog tag premium com nome em relevo e cores personalizadas
nome = "__NOME_MVP__";
fonte_geral = "__FONTE_GERAL__";
cor_primaria = "__COR_PRIMARIA__";
cor_secundaria = "__COR_SECUNDARIA__";
cor_texto = "__COR_TEXTO__";

// Estilo/moldura (novo)
moldura_tipo = "__MOLDURA_TIPO__"; // nenhuma | simples | dupla | ornamentada
moldura_ativa = __MOLDURA_ATIVA__;
moldura_largura = __MOLDURA_LARGURA__;
canto_raio = __CANTO_RAIO__;
bisel = __BISEL__;

esp_base = 1.8;
alt_texto = 1.8;
larg = max(42, len(nome) * 5.4 + 18);
alt = 24;
raio = max(2.0, canto_raio);
furo_d = 3.8;

module corpo_tag() {
  base2d = offset(raio)
    square([larg - 2 * raio, alt - 2 * raio], center = true);

  linear_extrude(height = max(0.1, esp_base - bisel))
    base2d;
  if (bisel > 0) {
    translate([0, 0, esp_base - bisel])
      linear_extrude(height = bisel)
        offset(delta = -bisel) base2d;
  }
}

module texto_nome() {
  translate([0, 0, esp_base])
    linear_extrude(alt_texto)
      text(nome, size = min(7.2, 44 / max(len(nome), 1)), font = fonte_geral, halign = "center", valign = "center");
}

module moldura_2d() {
  w = larg;
  h = alt;
  r = min(raio, min(w, h) / 2 - 0.2);
  if (!moldura_ativa || moldura_tipo == "nenhuma") {
    // sem moldura
  } else if (moldura_tipo == "simples") {
    difference() {
      offset(r) square([w - 2 * r, h - 2 * r], center = true);
      offset(delta = -moldura_largura) offset(r) square([w - 2 * r, h - 2 * r], center = true);
    }
  } else if (moldura_tipo == "dupla") {
    difference() {
      offset(r) square([w - 2 * r, h - 2 * r], center = true);
      offset(delta = -moldura_largura) offset(r) square([w - 2 * r, h - 2 * r], center = true);
    }
    difference() {
      offset(delta = -(moldura_largura + 1.1)) offset(r) square([w - 2 * r, h - 2 * r], center = true);
      offset(delta = -(moldura_largura + 1.8)) offset(r) square([w - 2 * r, h - 2 * r], center = true);
    }
  } else { // ornamentada
    difference() {
      offset(r) square([w - 2 * r, h - 2 * r], center = true);
      offset(delta = -(moldura_largura * 0.9)) offset(r) square([w - 2 * r, h - 2 * r], center = true);
    }
  }
}

difference() {
  union() {
    corpo_tag();
    texto_nome();
    if (moldura_ativa && moldura_tipo != "nenhuma")
      translate([0, 0, esp_base - 0.55])
        linear_extrude(0.55)
          moldura_2d();
  }
  translate([-(larg / 2 - 7.0), 0, -0.05])
    cylinder(d = furo_d, h = esp_base + alt_texto + 0.2, $fn = 48);
}
