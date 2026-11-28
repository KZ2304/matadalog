<?php
// Helper: business rules and validation. Never called directly.
declare(strict_types=1);

require_once __DIR__ . '/_db.php';

const ANIMAL_TYPES      = ['Hog', 'Cattle', 'Carabao', 'Goat', 'Sheep'];
const INSPECTION_RESULT = ['Passed', 'Condemned'];

// Get ?id= as a positive integer, or null if missing.
function id_param(): ?int
{
    if (!isset($_GET['id']) || $_GET['id'] === '') {
        return null;
    }
    $id = filter_var($_GET['id'], FILTER_VALIDATE_INT);
    if ($id === false || $id < 1) {
        fail(422, 'id must be a positive whole number.');
    }
    return $id;
}

// Get ?date=YYYY-MM-DD (defaults to today).
function date_param(): string
{
    $date = $_GET['date'] ?? date('Y-m-d');
    $d = DateTime::createFromFormat('Y-m-d', (string) $date);
    if (!$d || $d->format('Y-m-d') !== $date) {
        fail(422, 'date must look like YYYY-MM-DD.');
    }
    return $date;
}

function required_string(array $in, string $key, int $max): string
{
    $v = isset($in[$key]) && is_string($in[$key]) ? trim($in[$key]) : '';
    if ($v === '') {
        fail(422, "$key is required.");
    }
    if (mb_strlen($v) > $max) {
        fail(422, "$key must be at most $max characters.");
    }
    return $v;
}

function optional_string(array $in, string $key, int $max): ?string
{
    if (!isset($in[$key]) || $in[$key] === null || $in[$key] === '') {
        return null;
    }
    if (!is_string($in[$key])) {
        fail(422, "$key must be text.");
    }
    $v = trim($in[$key]);
    if (mb_strlen($v) > $max) {
        fail(422, "$key must be at most $max characters.");
    }
    return $v;
}

function positive_number(array $in, string $key, float $max): float
{
    if (!isset($in[$key]) || !is_numeric($in[$key])) {
        fail(422, "$key must be a number.");
    }
    $n = (float) $in[$key];
    if ($n <= 0 || $n > $max) {
        fail(422, "$key must be greater than 0 and at most $max.");
    }
    return round($n, 2);
}

function one_of(array $in, string $key, array $allowed): string
{
    $v = $in[$key] ?? '';
    if (!is_string($v) || !in_array($v, $allowed, true)) {
        fail(422, "$key must be one of: " . implode(', ', $allowed) . '.');
    }
    return $v;
}

function find_owner(int $id): array
{
    $st = db()->prepare('SELECT * FROM owners WHERE id = ?');
    $st->execute([$id]);
    $row = $st->fetch();
    if (!$row) {
        fail(404, 'Owner not found.');
    }
    return $row;
}

function find_record(int $id): array
{
    $st = db()->prepare('SELECT * FROM slaughter_records WHERE id = ?');
    $st->execute([$id]);
    $row = $st->fetch();
    if (!$row) {
        fail(404, 'Slaughter record not found.');
    }
    return $row;
}

// RULE: nothing can be changed once the day is closed.
function assert_record_open(array $record): void
{
    if ((int) $record['is_closed'] === 1) {
        fail(409, 'This day is closed. Its records and fees are locked.');
    }
}

// RULE: no new records for a day that is already closed.
function day_is_closed(string $date): bool
{
    $st = db()->prepare(
        'SELECT 1 FROM slaughter_records
          WHERE DATE(recorded_at) = ? AND is_closed = 1 LIMIT 1'
    );
    $st->execute([$date]);
    return (bool) $st->fetchColumn();
}
