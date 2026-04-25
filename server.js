const express = require('express');
const path = require('path');
const fs = require('fs/promises');
const fsSync = require('fs');
const { spawn, execFileSync } = require('child_process');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

const TEMPLATES_DIR = path.join(__dirname, 'templates');
const OUTPUTS_DIR = path.join(__dirname, 'outputs');
const MAX_NOME = 24;
const OPENSCAD_TIMEOUT_MS = 90_000;

/** id → ficheiro .scad e prefixo do nome do STL descarregado */
const MODEL_SPECS = {
  chaveiro: {
    file: 'keychain.scad',
    prefix: 'chaveiro',
    categoria: 'basico',
    foco: 'Furo para argola e texto em relevo.',
  },
  placa_dia_maes: {
    file: 'placa_dia_maes.scad',
    prefix: 'placa-dia-maes',
    categoria: 'dia-das-maes',
    foco: 'Placa temática com moldura e mensagem.',
  },
  moldura_oval: {
    file: 'moldura_oval.scad',
    prefix: 'moldura-oval',
    categoria: 'dia-das-maes',
    foco: 'Moldura oval reforçada para bom acabamento.',
  },
  coracao_maes: {
    file: 'coracao_maes.scad',
    prefix: 'coracao-maes',
    categoria: 'dia-das-maes',
    foco: 'Coração plano, fácil de imprimir sem suporte.',
  },
  dog_tag: {
    file: 'dog_tag.scad',
    prefix: 'dog-tag',
    categoria: 'classico',
    foco: 'Etiqueta militar com cantos arredondados.',
  },
  medalha_redonda: {
    file: 'medalha_redonda.scad',
    prefix: 'medalha-redonda',
    categoria: 'classico',
    foco: 'Medalha circular com aro externo.',
  },
  marcador_livro: {
    file: 'marcador_livro.scad',
    prefix: 'marcador-livro',
    categoria: 'classico',
    foco: 'Marcador de página fino com nome.',
  },
  letra_decorativa: {
    file: 'letra_decorativa.scad',
    prefix: 'letra-decorativa',
    categoria: 'decoracao',
    foco: 'Inicial grande com nome em relevo e fundo temático.',
  },
};

const MODEL_LABELS = {
  chaveiro: 'Chaveiro com nome',
  placa_dia_maes: 'Placa Dia das Mães (mensagem + nome)',
  moldura_oval: 'Moldura oval com nome',
  coracao_maes: 'Coração com nome',
  dog_tag: 'Dog tag com nome',
  medalha_redonda: 'Medalha redonda com nome',
  marcador_livro: 'Marcador de livro com nome',
  letra_decorativa: 'Letra decorativa com nome',
};

const PRINT_PRESETS = {
  pla: {
    material: 'PLA',
    bico_c: '200-210',
    mesa_c: '55-60',
    camada_mm: '0.20',
    parede_mm: '1.2',
    preenchimento_pct: '18',
    velocidade_mms: '45',
    ventoinha_pct: '100',
  },
  petg: {
    material: 'PETG',
    bico_c: '230-240',
    mesa_c: '75-85',
    camada_mm: '0.20',
    parede_mm: '1.2',
    preenchimento_pct: '20',
    velocidade_mms: '35',
    ventoinha_pct: '40',
  },
};

const MODEL_PRINT_HINTS = {
  default: {
    orientacao: 'Imprimir deitado na mesa (face maior para baixo).',
    suporte: 'Desligado',
    observacao: 'Todos os modelos foram desenhados para evitar suportes.',
  },
  marcador_livro: {
    orientacao: 'Deitado e centralizado na mesa.',
    suporte: 'Desligado',
    observacao: 'Use brim de 3-5 linhas se tiver descolagem nas pontas.',
  },
  letra_decorativa: {
    orientacao: 'Imprimir deitado com a face traseira na mesa.',
    suporte: 'Desligado',
    observacao: 'Modelo pensado para decoracao FDM com relevo frontal e moldura parametrica.',
  },
};

let templatesByModel = {};
/** Caminho resolvido na subida do servidor (evita depender só do PATH). */
let openscadExecutable = '';

const PREVIEW_TIMEOUT_MS = 25_000;

function sanitizeFonte(raw, fallback) {
  const v = typeof raw === 'string' ? raw.trim() : '';
  if (!v) return fallback;
  if (v.length > 80) return fallback;
  if (!/^[\p{L}\p{N}\s\-:,_=().]+$/u.test(v)) return fallback;
  return v;
}

function trimOpenScadEnv() {
  const raw = process.env.OPENSCAD;
  if (!raw) return '';
  return raw.trim().replace(/^["']|["']$/g, '');
}

function whereWindowsFirst(exeName) {
  try {
    const out = execFileSync('where.exe', [exeName], {
      encoding: 'utf8',
      windowsHide: true,
    });
    const line = out
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find(Boolean);
    if (line && fsSync.existsSync(line)) return line;
  } catch (_) {
    /* where não encontrou */
  }
  return '';
}

function discoverOpenscadWindows() {
  const candidates = [];
  const pf = process.env.ProgramFiles;
  if (pf) candidates.push(path.join(pf, 'OpenSCAD'));
  const pf86 = process.env['ProgramFiles(x86)'];
  if (pf86) candidates.push(path.join(pf86, 'OpenSCAD'));
  const local = process.env.LOCALAPPDATA;
  if (local) candidates.push(path.join(local, 'Programs', 'OpenSCAD'));
  const profile = process.env.USERPROFILE;
  if (profile) {
    candidates.push(path.join(profile, 'scoop', 'apps', 'openscad', 'current'));
    candidates.push(path.join(profile, 'scoop', 'apps', 'openscad', 'current', 'bin'));
  }

  const tryLeafs = (dir) => {
    for (const leaf of ['openscad.com', 'openscad.exe']) {
      const p = path.join(dir, leaf);
      if (fsSync.existsSync(p)) return p;
    }
    return '';
  };

  for (const root of candidates) {
    if (!root || !fsSync.existsSync(root)) continue;
    const direct = tryLeafs(root);
    if (direct) return direct;
    try {
      const subs = fsSync.readdirSync(root, { withFileTypes: true });
      for (const ent of subs) {
        if (!ent.isDirectory()) continue;
        const sub = path.join(root, ent.name);
        const hit = tryLeafs(sub);
        if (hit) return hit;
      }
    } catch (_) {
      /* ignora pasta ilegível */
    }
  }
  return '';
}

function whichUnixFirst(name) {
  try {
    const out = execFileSync('which', [name], { encoding: 'utf8' }).trim();
    const line = out.split('\n')[0];
    if (line && fsSync.existsSync(line)) return line;
  } catch (_) {
    /* which falhou */
  }
  return '';
}

function resolveOpenscadExecutable() {
  const fromEnv = trimOpenScadEnv();
  if (fromEnv) {
    if (fsSync.existsSync(fromEnv)) return fromEnv;
    console.warn(
      `[OpenSCAD] Variável OPENSCAD aponta para um ficheiro que não existe (ignorada): ${fromEnv}`
    );
  }

  if (process.platform === 'win32') {
    const inProgramFiles = discoverOpenscadWindows();
    if (inProgramFiles) return inProgramFiles;
    const wCom = whereWindowsFirst('openscad.com');
    if (wCom) return wCom;
    const wExe = whereWindowsFirst('openscad.exe');
    if (wExe) return wExe;
    return 'openscad.com';
  }

  const unix = whichUnixFirst('openscad');
  if (unix) return unix;
  return 'openscad';
}

function sanitizeNome(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_NOME) return null;
  if (!/^[\p{L}\p{N}\s\-]+$/u.test(trimmed)) return null;
  return trimmed;
}

function sanitizeModelo(raw) {
  const id = typeof raw === 'string' ? raw.trim() : '';
  if (id && Object.prototype.hasOwnProperty.call(MODEL_SPECS, id)) return id;
  return 'chaveiro';
}

function escapeScadString(value) {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function sanitizeLetra(raw) {
  if (typeof raw !== 'string') return 'L';
  const trimmed = raw.trim();
  if (!trimmed) return 'L';
  const ch = Array.from(trimmed)[0];
  if (!/^[\p{L}\p{N}]$/u.test(ch)) return 'L';
  return ch.toUpperCase();
}

function sanitizeTema(raw) {
  const value = typeof raw === 'string' ? raw.trim() : '';
  return ['estrelas', 'nuvens', 'brilho', 'dinossauro'].includes(value)
    ? value
    : 'estrelas';
}

function sanitizeMolduraTipo(raw) {
  const value = typeof raw === 'string' ? raw.trim() : '';
  return ['nenhuma', 'simples', 'dupla', 'ornamentada'].includes(value)
    ? value
    : 'simples';
}

function sanitizeNumber(raw, min, max, fallback) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function buildTemplateVars(modelo, body, nome) {
  const fonteGeralDefault = 'Montserrat Black:style=Regular';
  const fonteGeral = sanitizeFonte(body?.fonte_geral, fonteGeralDefault);
  
  // Cores padrão e validação
  const corPrimaria = sanitizeColor(body?.cor_primaria, '#1e40af');
  const corSecundaria = sanitizeColor(body?.cor_secundaria, '#3b82f6');
  const corTexto = sanitizeColor(body?.cor_texto, '#ffffff');

  // Moldura/estilo (padrão do projeto)
  const molduraTipo = sanitizeMolduraTipo(body?.moldura_tipo);
  const molduraAtiva = body?.moldura_ativa === false ? 'false' : 'true';
  const molduraLargura = sanitizeNumber(body?.moldura_largura, 1.2, 8.0, 3.0).toFixed(2);
  const cantoRaio = sanitizeNumber(body?.canto_raio, 0.8, 8.0, 3.0).toFixed(2);
  const bisel = sanitizeNumber(body?.bisel, 0.0, 1.6, 0.6).toFixed(2);
  
  const vars = {
    __NOME_MVP__: escapeScadString(nome),
    __FONTE_GERAL__: escapeScadString(fonteGeral),
    __COR_PRIMARIA__: escapeScadString(corPrimaria),
    __COR_SECUNDARIA__: escapeScadString(corSecundaria),
    __COR_TEXTO__: escapeScadString(corTexto),
    __MOLDURA_TIPO__: escapeScadString(molduraTipo),
    __MOLDURA_ATIVA__: molduraAtiva,
    __MOLDURA_LARGURA__: molduraLargura,
    __CANTO_RAIO__: cantoRaio,
    __BISEL__: bisel,
  };

  if (modelo === 'letra_decorativa') {
    vars.__LETRA__ = escapeScadString(sanitizeLetra(body?.letra));
    vars.__TEMA__ = escapeScadString(sanitizeTema(body?.tema));
    vars.__TAMANHO_GERAL__ = sanitizeNumber(body?.tamanho_geral, 50, 160, 75).toFixed(1);
    vars.__ESPESSURA_BASE__ = sanitizeNumber(body?.espessura_base, 3, 12, 6).toFixed(1);
    vars.__PROFUNDIDADE_RELEVO__ = sanitizeNumber(body?.profundidade_relevo, 0.6, 3.5, 1.2).toFixed(2);
    vars.__MARGEM_MOLDURA__ = sanitizeNumber(body?.margem_moldura, 2, 20, 8).toFixed(1);
    vars.__ESPESSURA_MOLDURA__ = sanitizeNumber(body?.espessura_moldura, 2, 12, 4).toFixed(1);
    vars.__RAIO_MOLDURA__ = sanitizeNumber(body?.raio_moldura, 1, 12, 6).toFixed(1);
    vars.__POS_NOME_X__ = sanitizeNumber(body?.pos_nome_x, -40, 40, 0).toFixed(1);
    vars.__POS_NOME_Y__ = sanitizeNumber(body?.pos_nome_y, -40, 40, 0).toFixed(1);
    vars.__ESCALA_NOME__ = sanitizeNumber(body?.escala_nome, 0.18, 0.6, 0.30).toFixed(2);

    const fonteLetraDefault = 'Oswald Bold:style=Regular';
    const fonteNomeDefault = 'Great Vibes:style=Regular';
    vars.__FONTE_LETRA__ = escapeScadString(sanitizeFonte(body?.fonte_letra, fonteLetraDefault));
    vars.__FONTE_NOME__ = escapeScadString(sanitizeFonte(body?.fonte_nome, fonteNomeDefault));
  }

  return vars;
}

function sanitizeColor(raw, fallback) {
  const v = typeof raw === 'string' ? raw.trim() : '';
  if (!v) return fallback;
  // Validação básica de cor hex
  if (!/^#[0-9A-Fa-f]{6}$/.test(v)) return fallback;
  return v;
}

function injectTemplate(template, vars) {
  let result = template;
  for (const [token, value] of Object.entries(vars)) {
    if (String(value).includes(token)) return null;
    result = result.replaceAll(token, String(value));
  }
  return result;
}

function runOpenScad(scadPath, stlPath) {
  const bin = openscadExecutable;
  return new Promise((resolve, reject) => {
    const child = spawn(bin, ['-o', stlPath, scadPath], {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stderr = '';
    child.stderr?.on('data', (c) => {
      stderr += c.toString();
    });

    const t = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error('Tempo esgotado ao executar OpenSCAD.'));
    }, OPENSCAD_TIMEOUT_MS);

    child.on('error', (err) => {
      clearTimeout(t);
      if (err && err.code === 'ENOENT') {
        reject(
          new Error(
            `OpenSCAD não encontrado ao tentar executar: "${bin}". ` +
              'Instale o OpenSCAD a partir de https://openscad.org/ ou defina OPENSCAD com o caminho completo ' +
              '(no Windows use openscad.com ou openscad.exe, por exemplo: C:\\Program Files\\OpenSCAD\\openscad.com).'
          )
        );
        return;
      }
      reject(err);
    });

    child.on('close', (code) => {
      clearTimeout(t);
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `OpenSCAD saiu com código ${code}.`));
    });
  });
}

app.use(express.json({ limit: '16kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/modelos', (_req, res) => {
  const modelos = Object.keys(MODEL_SPECS).map((id) => ({
    id,
    label: MODEL_LABELS[id] || id,
    categoria: MODEL_SPECS[id].categoria,
    foco: MODEL_SPECS[id].foco,
      params: {
      // Fontes: mantemos um conjunto pequeno e estável.
      // (Se o utilizador colar um Google Font, enviamos o nome da família,
      // mas para gerar STL o Windows precisa ter a fonte instalada.)
      fonte_geral: 'Arial',
      // Mantemos cores por compatibilidade com templates antigos,
      // mas o UI pode optar por não expor isso ao utilizador.
      cor_primaria: '#1e40af',
      cor_secundaria: '#3b82f6',
      cor_texto: '#ffffff',

      // Estilo/moldura (novo padrão)
      moldura_ativa: true,
      moldura_tipo: 'simples', // nenhuma | simples | dupla | ornamentada
      moldura_largura: 3.0,
      canto_raio: 3.0,
      bisel: 0.6,
      ...(id === 'letra_decorativa'
        ? {
            letra: 'L',
            tema: 'estrelas',
            tamanho_geral: 75,
            espessura_base: 6,
            profundidade_relevo: 1.2,
            moldura_ativa: true,
            moldura_tipo: 'ornamentada',
            moldura_largura: 4.0,
            canto_raio: 4.5,
            bisel: 0.8,
            margem_moldura: 8,
            espessura_moldura: 4,
            raio_moldura: 6,
            pos_nome_x: 0,
            pos_nome_y: 0,
            escala_nome: 0.3,
            fonte_letra: 'Arial',
            fonte_nome: 'Arial',
          }
        : {}),
    },
    impressao: {
      ...PRINT_PRESETS.pla,
      ...(MODEL_PRINT_HINTS.default || {}),
      ...(MODEL_PRINT_HINTS[id] || {}),
    },
    alternativas: [PRINT_PRESETS.petg],
  }));
  res.json({ modelos });
});

function runOpenScadPng(scadPath, pngPath, cameraAngles = null) {
  const bin = openscadExecutable;
  return new Promise((resolve, reject) => {
    const args = [
      '-o',
      pngPath,
      '--imgsize',
      '1200,900',
      '--autocenter',
      '--viewall',
      '--render',
      scadPath,
    ];
    
    // Adicionar ângulos de câmera personalizados se fornecidos
    if (cameraAngles) {
      args.push('--camera', cameraAngles);
    }
    
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let stderr = '';
    child.stderr?.on('data', (c) => (stderr += c.toString()));
    const t = setTimeout(() => {
      child.kill('SIGTERM');
      reject(new Error('Tempo esgotado ao gerar preview.'));
    }, PREVIEW_TIMEOUT_MS);
    child.on('error', (err) => {
      clearTimeout(t);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(t);
      if (code === 0) resolve();
      else reject(new Error(stderr.trim() || `OpenSCAD preview saiu com código ${code}.`));
    });
  });
}

app.post('/api/preview', async (req, res) => {
  const modelo = sanitizeModelo(req.body?.modelo);
  const nome = sanitizeNome(req.body?.nome);
  const angulo = req.body?.angulo || 'padrao';
  
  if (!nome) {
    res.status(400).json({ error: 'Nome inválido para preview.' });
    return;
  }

  const templateScad = templatesByModel[modelo];
  if (!templateScad) {
    res.status(500).json({ error: 'Modelo indisponível para preview.' });
    return;
  }
  const scadContent = injectTemplate(templateScad, buildTemplateVars(modelo, req.body, nome));
  if (!scadContent) {
    res.status(500).json({ error: 'Não foi possível montar o preview.' });
    return;
  }

  const id = crypto.randomBytes(8).toString('hex');
  const scadPath = path.join(OUTPUTS_DIR, `preview-${id}.scad`);
  const pngPath = path.join(OUTPUTS_DIR, `preview-${id}.png`);

  // Definir ângulos de câmera para melhor visualização das molduras
  const cameraAngles = {
    padrao: '0,0,200,0,0,0,0', // vista frontal
    superior: '0,0,200,0,90,0,0', // vista de cima
    lateral: '200,0,0,0,0,90,0', // vista lateral
    perspectiva: '150,100,150,30,0,45,0', // perspectiva 3D
    diagonal: '120,120,120,45,45,0,0' // vista diagonal
  };

  try {
    await fs.writeFile(scadPath, scadContent, 'utf8');
    await runOpenScadPng(scadPath, pngPath, cameraAngles[angulo] || cameraAngles.padrao);
    const buf = await fs.readFile(pngPath);
    res.setHeader('Content-Type', 'image/png');
    res.send(buf);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao gerar preview.';
    res.status(500).json({ error: msg });
  } finally {
    await fs.unlink(scadPath).catch(() => {});
    await fs.unlink(pngPath).catch(() => {});
  }
});

app.post('/api/preview-stl', async (req, res) => {
  const nome = sanitizeNome(req.body?.nome);
  if (!nome) {
    res.status(400).json({ error: 'Nome inválido para preview.' });
    return;
  }

  const modelo = sanitizeModelo(req.body?.modelo);
  const templateScad = templatesByModel[modelo];
  if (!templateScad) {
    res.status(500).json({ error: 'Modelo indisponível para preview.' });
    return;
  }

  const scadContent = injectTemplate(templateScad, buildTemplateVars(modelo, req.body, nome));
  if (!scadContent) {
    res.status(500).json({ error: 'Não foi possível montar o preview.' });
    return;
  }

  const id = crypto.randomBytes(8).toString('hex');
  const scadPath = path.join(OUTPUTS_DIR, `preview3d-${id}.scad`);
  const stlPath = path.join(OUTPUTS_DIR, `preview3d-${id}.stl`);

  try {
    await fs.writeFile(scadPath, scadContent, 'utf8');
    await runOpenScad(scadPath, stlPath);
    const buf = await fs.readFile(stlPath);
    res.setHeader('Content-Type', 'model/stl');
    res.send(buf);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao gerar preview 3D.';
    res.status(500).json({ error: msg });
  } finally {
    await fs.unlink(scadPath).catch(() => {});
    await fs.unlink(stlPath).catch(() => {});
  }
});

app.post('/api/gerar-stl', async (req, res) => {
  const nome = sanitizeNome(req.body?.nome);
  if (!nome) {
    res.status(400).json({
      error: 'Nome inválido. Use até 24 caracteres: letras, números, espaço ou hífen.',
    });
    return;
  }

  const modelo = sanitizeModelo(req.body?.modelo);
  const templateScad = templatesByModel[modelo];
  if (!templateScad) {
    res.status(500).json({ error: 'Modelo indisponível.' });
    return;
  }

  const scadContent = injectTemplate(templateScad, buildTemplateVars(modelo, req.body, nome));
  if (!scadContent) {
    res.status(500).json({ error: 'Modelo base indisponível.' });
    return;
  }

  const id = crypto.randomBytes(8).toString('hex');
  const scadPath = path.join(OUTPUTS_DIR, `job-${id}.scad`);
  const stlPath = path.join(OUTPUTS_DIR, `job-${id}.stl`);

  try {
    await fs.writeFile(scadPath, scadContent, 'utf8');
    await runOpenScad(scadPath, stlPath);
    const stlBuffer = await fs.readFile(stlPath);

    const prefix = MODEL_SPECS[modelo].prefix;
    // Header `filename="..."` precisa ser ASCII em alguns proxies/ambientes.
    // Mantemos um fallback ASCII e usamos `filename*` para UTF-8.
    const baseUtf8 = `${prefix}-${nome.replace(/[^\p{L}\p{N}\-]+/gu, '_')}`.trim();
    const baseAscii = baseUtf8
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '') // remove acentos
      .replace(/[^A-Za-z0-9_.-]+/g, '_')
      .replace(/^_+|_+$/g, '');
    const safeFileUtf8 = `${baseUtf8 || prefix}.stl`;
    const safeFileAscii = `${baseAscii || prefix}.stl`;
    res.setHeader('Content-Type', 'model/stl');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${safeFileAscii}"; filename*=UTF-8''${encodeURIComponent(safeFileUtf8)}`
    );
    res.send(stlBuffer);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao gerar STL.';
    res.status(500).json({ error: msg });
  } finally {
    await fs.unlink(scadPath).catch(() => {});
    await fs.unlink(stlPath).catch(() => {});
  }
});

async function start() {
  for (const [id, spec] of Object.entries(MODEL_SPECS)) {
    const p = path.join(TEMPLATES_DIR, spec.file);
    const content = await fs.readFile(p, 'utf8');
    if (!content.includes('__NOME_MVP__')) {
      console.error(`Template ${spec.file} (modelo "${id}") deve conter o token __NOME_MVP__.`);
      process.exit(1);
    }
    templatesByModel[id] = content;
  }
  await fs.mkdir(OUTPUTS_DIR, { recursive: true });

  openscadExecutable = resolveOpenscadExecutable();
  console.log(`OpenSCAD (executável): ${openscadExecutable}`);

  app.listen(PORT, () => {
    console.log(`Servidor em http://localhost:${PORT}`);
  });
}

start().catch((e) => {
  console.error(e);
  process.exit(1);
});
