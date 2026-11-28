<?php
// Reports (read-only), computed in the database with LEFT JOIN + aggregates.
//   GET reports.php?type=summary&date=YYYY-MM-DD   -> Meat inspector or Cashier
//   GET reports.php?type=flagged&date=YYYY-MM-DD   -> Cashier only
declare(strict_types=1);

require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

if (method() !== 'GET') {
    header('Allow: GET');
    fail(405, 'Method not allowed.');
}

$type = $_GET['type'] ?? 'summary';
$date = date_param();

if ($type === 'summary') {
    require_role('Meat inspector', 'Cashier');

    $st = db()->prepare('SELECT * FROM v_daily_summary WHERE record_date = ? ORDER BY animal_type');
    $st->execute([$date]);
    $rows = $st->fetchAll();

    $totals = ['head_count' => 0, 'paid_count' => 0, 'unpaid_count' => 0, 'total_fees_collected' => 0.0];
    foreach ($rows as $r) {
        $totals['head_count']           += (int) $r['head_count'];
        $totals['paid_count']           += (int) $r['paid_count'];
        $totals['unpaid_count']         += (int) $r['unpaid_count'];
        $totals['total_fees_collected'] += (float) $r['total_fees_collected'];
    }
    json_out(['date' => $date, 'by_animal_type' => $rows, 'totals' => $totals]);
}

if ($type === 'flagged') {
    require_role('Cashier');

    $st = db()->prepare(
        'SELECT * FROM v_flagged_records WHERE DATE(recorded_at) = ? ORDER BY recorded_at'
    );
    $st->execute([$date]);
    $rows = $st->fetchAll();
    json_out(['date' => $date, 'flagged_count' => count($rows), 'flagged' => $rows]);
}

fail(422, 'type must be summary or flagged.');
