// Placa oval premium com moldura reforçada e nome em relevo
nome = "__NOME_MVP__";
fonte_geral = "__FONTE_GERAL__";
cor_primaria = "__COR_PRIMARIA__";
cor_secundaria = "__COR_SECUNDARIA__";
cor_texto = "__COR_TEXTO__";

// Parâmetros dimensionais otimizados para impressão 3D
rx = max(30, len(nome) * 4.2 + 12);
ry = rx * 0.72;
esp_fundo = 1.8;
esp_moldura = 2.2;
alt_texto = 2.8;
margem = 5.5;
raio_interno = 2;

// Melhorias na geometria para melhor visualização
module moldura_oval_premium() {
  difference() {
    // Base oval principal
    scale([1, ry / rx, 1])
      circle(rx, $fn = 120);
    
    // Corte interno com raio suave
    translate([0, 0, -0.1])
      scale([1, ry / rx, 1])
        circle(max(rx - margem, raio_interno), $fn = 100);
  }
}

module texto_3d() {
  texto_tam = min(8.5, (rx - margem - 3) * 2.2 / max(len(nome), 1));
  linear_extrude(alt_texto, convexity = 8)
    text(nome, 
         size = texto_tam, 
         font = fonte_geral, 
         halign = "center", 
         valign = "center",
         $fn = 50);
}

union() {
  // Base fundo
  linear_extrude(esp_fundo, $fn = 120)
    scale([1, ry / rx, 1])
      circle(rx * 0.82, $fn = 120);
  
  // Moldura elevada com detalhes
  translate([0, 0, esp_fundo])
    linear_extrude(esp_moldura, $fn = 120)
      moldura_oval_premium();
  
  // Texto em relevo no centro
  translate([0, 0, esp_fundo])
    texto_3d();
  
  // Anel decorativo externo para melhor acabamento
  translate([0, 0, esp_fundo])
    linear_extrude(0.8, $fn = 120)
      difference() {
        scale([1, ry / rx, 1])
          circle(rx + 1.5, $fn = 120);
        scale([1, ry / rx, 1])
          circle(rx + 0.8, $fn = 120);
      }
}
