// Medalha redonda premium com aro e nome ao centro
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

raio_externo = max(18, len(nome) * 1.95 + 9);
esp_base = 1.8;
esp_aro = 1.0;
alt_texto = 1.9;
furo_d = 4.0;

module base_disc() {
  linear_extrude(height = max(0.1, esp_base - bisel))
    circle(raio_externo, $fn = 128);
  if (bisel > 0) {
    translate([0, 0, esp_base - bisel])
      linear_extrude(height = bisel)
        offset(delta = -bisel)
          circle(raio_externo, $fn = 128);
  }
}

module moldura_aro() {
  if (!moldura_ativa || moldura_tipo == "nenhuma") {
    translate([0, 0, esp_base])
      linear_extrude(esp_aro)
        difference() {
          circle(raio_externo, $fn = 128);
          circle(max(raio_externo - 2.7, 6), $fn = 128);
        }
  } else if (moldura_tipo == "simples") {
    translate([0, 0, esp_base])
      linear_extrude(esp_aro + 0.3)
        difference() {
          circle(raio_externo, $fn = 128);
          circle(max(raio_externo - moldura_largura, 6), $fn = 128);
        }
  } else if (moldura_tipo == "dupla") {
    translate([0, 0, esp_base])
      linear_extrude(esp_aro + 0.3)
        difference() {
          circle(raio_externo, $fn = 128);
          circle(max(raio_externo - moldura_largura, 6), $fn = 128);
        }
    translate([0, 0, esp_base])
      linear_extrude(0.55)
        difference() {
          circle(max(raio_externo - (moldura_largura + 1.2), 6), $fn = 128);
          circle(max(raio_externo - (moldura_largura + 1.9), 6), $fn = 128);
        }
  } else { // ornamentada
    translate([0, 0, esp_base])
      linear_extrude(esp_aro + 0.35)
        difference() {
          circle(raio_externo, $fn = 128);
          circle(max(raio_externo - moldura_largura, 6), $fn = 128);
        }
    for (a = [0:15:345]) {
      rotate(a)
        translate([raio_externo - 0.9, 0, esp_base])
          cylinder(d = 1.1, h = 0.55, $fn = 24);
    }
  }
}

difference() {
  union() {
    base_disc();
    moldura_aro();

    translate([0, -1.5, esp_base])
      linear_extrude(alt_texto)
        text(nome, size = min(7, (raio_externo * 1.65) / max(len(nome), 1)), font = fonte_geral, halign = "center", valign = "center");
  }
  // recorte do furo de pendurar
  translate([0, raio_externo - 4.8, -0.1])
    cylinder(d = furo_d, h = esp_base + esp_aro + alt_texto + 0.2, $fn = 52);
}
