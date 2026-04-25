// Letra Decorativa Premium - Modelo 3D Avançado
letra = "__LETRA__";
nome = "__NOME_MVP__";
tema_fundo = "__TEMA__"; // "estrelas", "nuvens", "brilho", "dinossauro"
cor_primaria = "__COR_PRIMARIA__";
cor_secundaria = "__COR_SECUNDARIA__";
cor_texto = "__COR_TEXTO__";

// Parâmetros principais otimizados
tamanho = __TAMANHO_GERAL__;
espessura = __ESPESSURA_BASE__;
profundidade_relevo = __PROFUNDIDADE_RELEVO__;

// Posicionamento preciso
pos_nome_x = __POS_NOME_X__;
pos_nome_y = __POS_NOME_Y__;
escala_nome = __ESCALA_NOME__;

// Fontes premium
fonte_letra = "__FONTE_LETRA__"; // ex: "Oswald Bold:style=Regular"
fonte_nome  = "__FONTE_NOME__";  // ex: "Great Vibes:style=Regular"

// Configuração da moldura premium
moldura_ativa = __MOLDURA_ATIVA__;
margem_moldura = __MARGEM_MOLDURA__;
espessura_moldura = __ESPESSURA_MOLDURA__;
raio_moldura = __RAIO_MOLDURA__;

// Qualidade de renderização aumentada
$fn = 120;

// Parâmetros otimizados para FDM de alta qualidade
min_det = 0.8;
h_base = max(10, espessura);
h_rebaixo = min(2.8, max(1.8, h_base * 0.25));
h_tema = max(1.2, h_rebaixo - 0.4);
h_nome = max(3.2, profundidade_relevo + 2.2);
h_moldura = max(1.5, espessura_moldura);

function letra_fina(l) =
  (l == "I" || l == "J" || l == "L" || l == "T" || l == "F");

function letra_larga(l) =
  (l == "M" || l == "W");

function extra_espessura_letra(l) =
  letra_fina(l) ? 2.3 :
  (l == "C" || l == "S") ? 1.0 :
  0.45;

function margem_interna(l) =
  letra_fina(l) ? 1.5 :
  letra_larga(l) ? 3.9 :
  2.8;

function nome_offset_y(l) =
  (l == "I" || l == "J") ? -tamanho * 0.10 :
  (l == "L") ? -tamanho * 0.16 :
  (l == "M" || l == "W") ? -tamanho * 0.26 :
  -tamanho * 0.19;

function nome_size() =
  max(
    12,
    min(
      tamanho * 0.52,
      (tamanho * 0.70 / max(len(nome), 1)) * 2.4 * max(0.72, escala_nome * 2.0)
    )
  );

module letra_shape_2d() {
  offset(delta = extra_espessura_letra(letra))
    text(letra, size = tamanho, font = fonte_letra, halign = "center", valign = "center");
}

module nome_shape_2d() {
  translate([pos_nome_x, nome_offset_y(letra) + pos_nome_y])
    scale([1.05, 1, 1])
      text(nome, size = nome_size(), font = fonte_nome, halign = "center", valign = "center");
}

module letra_base() {
  difference() {
    linear_extrude(height = h_base)
      letra_shape_2d();

    translate([0, 0, h_base - h_rebaixo])
      linear_extrude(height = h_rebaixo + 0.05)
        offset(delta = -margem_interna(letra))
          letra_shape_2d();
  }
}

module estrela_2d(r1 = 2.0, r2 = 1.0) {
  polygon(points = [
    for (i = [0:9])
      let(a = i * 36)
        [(i % 2 == 0 ? r1 : r2) * cos(a), (i % 2 == 0 ? r1 : r2) * sin(a)]
  ]);
}

module padrao_estrelas_2d() {
  passo = max(13, tamanho * 0.18);
  for (x = [-tamanho * 0.65 : passo : tamanho * 0.65])
    for (y = [-tamanho * 0.65 : passo : tamanho * 0.65])
      translate([x, y]) estrela_2d();
}

module padrao_nuvens_2d() {
  passo = max(15, tamanho * 0.2);
  for (x = [-tamanho * 0.65 : passo : tamanho * 0.65])
    for (y = [-tamanho * 0.65 : passo : tamanho * 0.65])
      translate([x, y])
        hull() {
          translate([-1.8, 0]) circle(1.6);
          translate([1.9, 0.3]) circle(1.4);
          translate([0.2, -1.2]) circle(1.2);
        }
}

module padrao_brilho_2d() {
  passo = max(10, tamanho * 0.14);
  for (x = [-tamanho * 0.65 : passo : tamanho * 0.65])
    for (y = [-tamanho * 0.65 : passo : tamanho * 0.65])
      translate([x, y]) circle(0.85);
}

module padrao_dinossauro_2d() {
  passo = max(15, tamanho * 0.2);
  for (x = [-tamanho * 0.65 : passo : tamanho * 0.65])
    for (y = [-tamanho * 0.65 : passo : tamanho * 0.65])
      translate([x, y])
        rotate((x + y) * 5)
          hull() {
            translate([-2, 0]) circle(1.8);
            translate([2.2, 0.6]) circle(1.35);
            translate([0.4, -1.5]) circle(1.25);
          }
}

module tema_2d() {
  if (tema_fundo == "nuvens") {
    padrao_nuvens_2d();
  } else if (tema_fundo == "brilho") {
    padrao_brilho_2d();
  } else if (tema_fundo == "dinossauro") {
    padrao_dinossauro_2d();
  } else {
    padrao_estrelas_2d();
  }
}

module tema() {
  translate([0, 0, h_base - h_rebaixo + 0.2])
    linear_extrude(height = h_tema)
      intersection() {
        offset(delta = -margem_interna(letra))
          letra_shape_2d();
        difference() {
          tema_2d();
          offset(delta = 2.2)
            nome_shape_2d();
        }
      }
}

module nome_relevo() {
  translate([0, 0, h_base - 0.05])
    linear_extrude(height = h_nome)
      intersection() {
        offset(delta = 1.5)
          nome_shape_2d();
        offset(delta = -0.4)
          letra_shape_2d();
      }
}

module moldura_premium() {
  if (moldura_ativa) {
    difference() {
      // Moldura externa
      offset(delta = margem_moldura + raio_moldura)
        letra_shape_2d();
      
      // Corte interno
      offset(delta = margem_moldura)
        letra_shape_2d();
    }
  }
}

module moldura_3d() {
  if (moldura_ativa) {
    translate([0, 0, h_base])
      linear_extrude(height = h_moldura)
        moldura_premium();
    
    // Detalhe arredondado na moldura
    translate([0, 0, h_base + h_moldura])
      linear_extrude(height = 0.8)
        offset(delta = -0.5)
          moldura_premium();
  }
}

module detalhes_decorativos() {
  // Cantos arredondados para melhor acabamento
  if (moldura_ativa) {
    for (angle = [0, 90, 180, 270]) {
      rotate(angle)
        translate([tamanho * 0.6, tamanho * 0.6, h_base + h_moldura/2])
          sphere(r = raio_moldura * 0.8, $fn = 60);
    }
  }
}

union() {
  letra_base();
  tema();
  nome_relevo();
  moldura_3d();
  detalhes_decorativos();
}