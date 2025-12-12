// server.js
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Configuração da conexão com MySQL
const db = mysql.createConnection({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: '12345', // ajuste conforme seu Workbench
  database: 'nutriapp'
});

// Testar conexão
db.connect(err => {
  if (err) {
    console.error('Erro ao conectar no MySQL:', err);
    process.exit(1);
  }
  console.log('Conectado ao MySQL!');
});

// Helper: normalizar ISO para DATETIME MySQL (YYYY-MM-DD HH:MM:SS)
function isoToMySQLDatetime(iso) {
  if (!iso) return null;
  try {
    // Converte "2025-12-11T17:46:00.000Z" -> "2025-12-11 17:46:00"
    const d = new Date(iso);
    const pad = n => String(n).padStart(2, '0');
    const yyyy = d.getFullYear();
    const mm = pad(d.getMonth() + 1);
    const dd = pad(d.getDate());
    const hh = pad(d.getHours());
    const mi = pad(d.getMinutes());
    const ss = pad(d.getSeconds());
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
  } catch {
    return null;
  }
}

/* =========================
   Rotas de Pacientes (exemplos)
   ========================= */

// Listar pacientes
app.get('/pacientes', (req, res) => {
  db.query('SELECT * FROM pacientes', (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

// (Opcional) Cadastrar paciente simples: nome e idade
app.post('/pacientes', (req, res) => {
  const { nome, idade } = req.body;
  if (!nome || !idade) return res.status(400).json({ error: 'Nome e idade são obrigatórios.' });

  db.query(
    'INSERT INTO pacientes (nome, idade) VALUES (?, ?)',
    [nome, idade],
    (err, result) => {
      if (err) return res.status(500).json({ error: err });
      res.json({ message: 'Paciente cadastrado com sucesso!', id: result.insertId });
    }
  );
});

/* =========================
   Rotas de Avaliações
   ========================= */

// Listar avaliações
app.get('/avaliacoes', (req, res) => {
  db.query('SELECT * FROM avaliacoes ORDER BY id DESC', (err, results) => {
    if (err) return res.status(500).json({ error: err });
    res.json(results);
  });
});

// Salvar avaliação completa (integra com seu script.js)
app.post('/avaliacoes', (req, res) => {
  const dados = req.body;

  // Validação mínima
  if (!dados.nome || !dados.idade || !dados.peso || !dados.altura) {
    return res.status(400).json({ error: 'Nome, idade, peso e altura são obrigatórios.' });
  }

  const dataMySQL = isoToMySQLDatetime(dados.data_iso);

  const sql = `
    INSERT INTO avaliacoes
    (data_iso, nome, idade, sexo, peso, altura, cintura, quadril, atividade, observacoes,
     imc, imc_class, rcq, rcq_risco, tmb, kcal, dieta, frequencia, preferencias,
     glicemia, colesterol, triglicerideos)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const params = [
    dataMySQL,
    dados.nome,
    dados.idade,
    dados.sexo || null,
    dados.peso,
    dados.altura,
    dados.cintura ?? null,
    dados.quadril ?? null,
    dados.atividade || 'sedentario',
    dados.observacoes || null,
    dados.imc ?? null,
    dados.imc_class || null,
    dados.rcq ?? null,
    dados.rcq_risco || null,
    dados.tmb ?? null,
    dados.kcal ?? null,
    dados.dieta || null,
    dados.frequencia || 'regular',
    dados.preferencias || null,
    dados.glicemia ?? null,
    dados.colesterol ?? null,
    dados.triglicerideos ?? null
  ];

  db.query(sql, params, (err, result) => {
    if (err) {
      console.error('Erro ao inserir avaliação:', err);
      return res.status(500).json({ error: err });
    }
    res.json({ message: 'Avaliação salva com sucesso!', id: result.insertId });
  });
});

// Inicialização do servidor
app.listen(3000, () => {
  console.log('Servidor rodando na porta 3000');
});
