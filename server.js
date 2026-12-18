
require('dotenv').config();

const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const { conexao } = require('./database');

const app = express();
const PORT = 3000;

// Configurações
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Arquivos públicos
app.use(express.static(path.join(__dirname, 'public')));

// Sessões
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000
    }
}));

// Página inicial
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Cadastro
app.post('/cadastro', async (req, res) => {
    try {
        const { nome, email, senha, confirmarSenha, termos } = req.body;

        if (!nome || !email || !senha || !confirmarSenha) {
            return res.status(400).json({
                mensagem: 'Preencha todos os campos.'
            });
        }

        if (senha.length < 8) {
            return res.status(400).json({
                mensagem: 'A senha precisa ter pelo menos 8 caracteres.'
            });
        }

        if (senha !== confirmarSenha) {
            return res.status(400).json({
                mensagem: 'As senhas não coincidem.'
            });
        }

        const aceitouTermos =
            termos === true ||
            termos === 'true' ||
            termos === 'on' ||
            termos === '1';

        if (!aceitouTermos) {
            return res.status(400).json({
                mensagem: 'Você precisa aceitar os termos.'
            });
        }

        const emailNormalizado = email.trim().toLowerCase();

        const [usuarios] = await conexao.execute(
            'SELECT id FROM usuarios WHERE email = ?',
            [emailNormalizado]
        );

        if (usuarios.length > 0) {
            return res.status(409).json({
                mensagem: 'Este e-mail já está cadastrado.'
            });
        }

        const senhaCriptografada = await bcrypt.hash(senha, 10);

        await conexao.execute(
            `INSERT INTO usuarios
            (nome, email, senha, aceitou_termos)
            VALUES (?, ?, ?, ?)`,
            [nome.trim(), emailNormalizado, senhaCriptografada, true]
        );

        return res.status(201).json({
            mensagem: 'Cadastro realizado com sucesso!'
        });

    } catch (erro) {
        console.error('Erro no cadastro:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno ao realizar o cadastro.'
        });
    }
});

// Login
app.post('/login', async (req, res) => {
    try {
        const { email, senha, lembrar } = req.body;

        if (!email || !senha) {
            return res.status(400).json({
                mensagem: 'Informe seu e-mail e sua senha.'
            });
        }

        const emailNormalizado = email.trim().toLowerCase();

        const [usuarios] = await conexao.execute(
            'SELECT id, nome, email, senha FROM usuarios WHERE email = ?',
            [emailNormalizado]
        );

        if (usuarios.length === 0) {
            return res.status(401).json({
                mensagem: 'E-mail ou senha incorretos.'
            });
        }

        const usuario = usuarios[0];

        const senhaCorreta = await bcrypt.compare(
            senha,
            usuario.senha
        );

        if (!senhaCorreta) {
            return res.status(401).json({
                mensagem: 'E-mail ou senha incorretos.'
            });
        }

        // Cria uma nova sessão após autenticar
        await new Promise((resolve, reject) => {
            req.session.regenerate((erro) => {
                if (erro) reject(erro);
                else resolve();
            });
        });

        req.session.usuario = {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email
        };

        req.session.cookie.maxAge = lembrar
    ? 30 * 24 * 60 * 60 * 1000
    : null;

        return res.status(200).json({
            mensagem: 'Login realizado com sucesso!',
            usuario: req.session.usuario
        });

    } catch (erro) {
        console.error('Erro no login:', erro);

        return res.status(500).json({
            mensagem: 'Erro interno ao realizar o login.'
        });
    }
});

// Verificar sessão
app.get('/usuario-logado', (req, res) => {
    if (!req.session.usuario) {
        return res.status(401).json({
            mensagem: 'Usuário não autenticado.'
        });
    }

    return res.json({
        usuario: req.session.usuario
    });
});

// Logout
app.post('/logout', (req, res) => {
    req.session.destroy((erro) => {
        if (erro) {
            return res.status(500).json({
                mensagem: 'Não foi possível encerrar a sessão.'
            });
        }

        res.clearCookie('connect.sid');

        return res.json({
            mensagem: 'Você saiu da sua conta.'
        });
    });
});

// Rota de teste
app.get('/teste', (req, res) => {
    res.send('O servidor está funcionando!');
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log('SERVIDOR ATUALIZADO - TESTE DE LOGIN');
    console.log(`Servidor rodando em http://localhost:${PORT}`);
    console.log('Rotas: POST /cadastro e POST /login');
});