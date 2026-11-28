<?php
// Close a day so its records and fees become permanent (audit trail).
//   POST close_day.php   body: {"date": "YYYY-MM-DD"}   -> Cashier only
declare(strict_types=1);

require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

if (method() !== 'POST') {
    header('Allow: POST');
    fail(405, 'Method not allowed.');
}
require_role('Cashier');

$in   = body();
$date = $in['date'] ?? date('Y-m-d');
$d    = is_string($date) ? DateTime::createFromFormat('Y-m-d', $date) : false;
if (!$d || $d->format('Y-m-d') !== $date) {
    fail(422, 'date must look like YYYY-MM-DD.');
}
if ($date > date('Y-m-d')) {
    fail(422, 'You cannot close a future date.');
}

$pdo = db();
$pdo->beginTransaction();

$st = $pdo->prepare('SELECT COUNT(*) AS total, COALESCE(SUM(is_closed), 0) AS closed
                       FROM slaughter_records WHERE DATE(recorded_at) = ? FOR UPDATE');
$st->execute([$date]);
$c = $st->fetch();
if ((int) $c['total'] === 0) {
    $pdo->rollBack();
    fail(404, 'No slaughter records on that date.');
}
if ((int) $c['closed'] > 0) {
    $pdo->rollBack();
    fail(409, 'That day is already closed.');
}

// RULE: a day cannot be closed while any record has no matching fee (LEFT JOIN check).
$st = $pdo->prepare(
    'SELECT COUNT(*) FROM slaughter_records sr
       LEFT JOIN fees f ON f.slaughter_record_id = sr.id
      WHERE DATE(sr.recorded_at) = ? AND f.id IS NULL'
);
$st->execute([$date]);
$unpaid = (int) $st->fetchColumn();
if ($unpaid > 0) {
    $pdo->rollBack();
    fail(409, 'Cannot close the day: some records have no fee payment.', ['unpaid_count' => $unpaid]);
}

$st = $pdo->prepare('UPDATE slaughter_records SET is_closed = 1 WHERE DATE(recorded_at) = ?');
$st->execute([$date]);
$pdo->commit();

json_out(['message' => 'Day closed.', 'date' => $date, 'records_locked' => $st->rowCount()]);
