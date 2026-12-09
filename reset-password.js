
const crypto = require('node:crypto');
const path = require('node:path');

const q = require('./db'); // Если db.js находится в другой папке, исправь путь

// УКАЖИ ИМЯ АДМИНИСТРАТОРА
const username = 'admin';

// УКАЖИ НОВЫЙ ПАРОЛЬ
const newPassword = 'NewPassword123';

// Путь к SQLite — замени на фактический путь,
// который используется в server.js
const dbFile = path.join(__dirname, 'db', 'database.sqlite');

// Открываем базу данных
const db = q.openDb(dbFile);

try {
    // Проверяем наличие администратора
    const admin = q.get(
        db,
        'SELECT id, username FROM admins WHERE username = ?',
        username
    );

    if (!admin) {
        throw new Error(`Администратор "${username}" не найден!`);
    }

    // Генерируем новую соль
    const salt = crypto.randomBytes(16).toString('hex');

    // Создаём хеш тем же алгоритмом, что использует сайт
    const passHash = crypto.scryptSync(
        newPassword,
        salt,
        64
    ).toString('hex');

    // Обновляем пароль
    q.run(
        db,
        `UPDATE admins
         SET pass_hash = ?, salt = ?
         WHERE username = ?`,
        passHash,
        salt,
        username
    );

    // Завершаем все старые сессии администратора
    q.run(
        db,
        `DELETE FROM sessions
         WHERE admin_id = ?`,
        admin.id
    );

    console.log('--------------------------------');
    console.log('ПАРОЛЬ УСПЕШНО ИЗМЕНЁН!');
    console.log('Логин:', username);
    console.log('Новый пароль:', newPassword);
    console.log('--------------------------------');

} catch (error) {
    console.error('Ошибка:', error.message);
} finally {
    db.close();
}
