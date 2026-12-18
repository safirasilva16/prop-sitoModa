
const mysql = require('mysql2/promise');
require('dotenv').config();

const conexao = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: Number(process.env.DB_PORT) || 3306,

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,

    // Permite recuperar a chave pública durante a autenticação.
    // Use apenas no ambiente local de desenvolvimento.
    allowPublicKeyRetrieval: true
});

async function testarConexao() {
    let connection;

    try {
        connection = await conexao.getConnection();

        console.log('Conexão com MySQL realizada com sucesso!');

    } catch (erro) {
        console.error('Erro ao conectar ao MySQL:', erro.message);
        throw erro;

    } finally {
        if (connection) {
            connection.release();
        }
    }
}

exports.conexao = conexao;
exports.testarConexao = testarConexao;
