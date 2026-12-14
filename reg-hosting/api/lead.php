<?php
// Приём заявки с сайта и отправка в Telegram. Для обычного PHP-хостинга.
header('Content-Type: application/json; charset=utf-8');

function respond(int $status, array $body): void {
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

function clip($value, int $max): string {
    $text = trim((string)($value ?? ''));
    return mb_substr($text, 0, $max);
}

function esc(string $value): string {
    return htmlspecialchars($value, ENT_NOQUOTES, 'UTF-8');
}

function line(string $label, string $value): string {
    $value = trim($value);
    return $value === '' ? '' : '<b>' . esc($label) . ':</b> ' . esc($value);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respond(405, ['ok' => false, 'error' => 'Метод не поддерживается.']);
}

$raw = file_get_contents('php://input');
$body = json_decode($raw, true);
if (!is_array($body)) {
    respond(400, ['ok' => false, 'error' => 'Некорректная заявка.']);
}

// Скрытое поле-ловушка для ботов
if (clip($body['website'] ?? '', 200) !== '') {
    respond(200, ['ok' => true]);
}

$name = clip($body['name'] ?? '', 120);
$phone = clip($body['phone'] ?? '', 40);
$comment = clip($body['comment'] ?? '', 1000);
$digits = preg_replace('/\D/', '', $phone);

if (mb_strlen($name) < 2 || strlen($digits) < 10) {
    respond(400, ['ok' => false, 'error' => 'Укажите имя и телефон.']);
}

$configPath = __DIR__ . '/config.php';
$config = is_file($configPath) ? require $configPath : [];
$token = $config['token'] ?? '';
$chatIds = array_values(array_filter(array_map('trim', explode(',', (string)($config['chat_ids'] ?? '')))));

if ($token === '' || count($chatIds) === 0) {
    respond(503, ['ok' => false, 'error' => 'Отправка заявок ещё не настроена.']);
}

$text = implode("\n", array_filter([
    '<b>Новая заявка — нужны рабочие</b>',
    '',
    line('Имя', $name),
    line('Телефон', $phone),
    line('Комментарий', $comment),
], fn($l) => $l !== ''));

$sent = 0;
foreach ($chatIds as $chatId) {
    $ch = curl_init("https://api.telegram.org/bot{$token}/sendMessage");
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => [
            'chat_id' => $chatId,
            'text' => $text,
            'parse_mode' => 'HTML',
        ],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 10,
    ]);
    $result = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($result !== false && $code === 200) {
        $sent++;
    } else {
        error_log("Telegram send failed for chat {$chatId}: HTTP {$code}");
    }
}

if ($sent === 0) {
    respond(502, ['ok' => false, 'error' => 'Не удалось отправить заявку. Попробуйте ещё раз.']);
}

respond(200, ['ok' => true]);
