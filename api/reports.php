<?php
// Reports (read-only). The numbers are computed in the database with
// LEFT JOIN + aggregate queries, so React can never change them.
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

    // Head count and fees collected per animal type. A record with no fee still
    // counts as a head (LEFT JOIN), and shows up as unpaid.
    $st = db()->prepare(
        'SELECT DATE(sr.recorded_at)              AS record_date,
                sr.animal_type                    AS animal_type,
                COUNT(sr.id)                      AS head_count,
                COUNT(f.id)                       AS paid_count,
                COUNT(sr.id) - COUNT(f.id)        AS unpaid_count,
                COALESCE(SUM(f.amount_paid), 0)   AS total_fees_collected
           FROM slaughter_records sr
           LEFT JOIN fees f ON f.slaughter_record_id = sr.id
          WHERE DATE(sr.recorded_at) = ?
          GROUP BY DATE(sr.recorded_at), sr.animal_type
          ORDER BY sr.animal_type'
    );
    $st->execute([$date]);
    $rows = $st->fetchAll();

    $totals = ['head_count' => 0, 'paid_count' => 0, 'unpaid_count' => 0, 'total_fees_collected' => 0.0];
    foreach ($rows as $r) {
        $totals['head_count']           += (int) $r['head_count'];
        $totals['paid_count']           += (int) $r['paid_count'];
        $totals['unpaid_count']         += (int) $r['unpaid_count'];
        $totals['total_fees_collected'] += (float) $r['total_fees_collected'];
    }

    $c = db()->prepare(
        'SELECT COALESCE(MAX(is_closed), 0) FROM slaughter_records WHERE DATE(recorded_at) = ?'
    );
    $c->execute([$date]);

    json_out([
        'date'           => $date,
        'is_closed'      => (int) $c->fetchColumn() === 1,
        'by_animal_type' => $rows,
        'totals'         => $totals,
    ]);
}

if ($type === 'flagged') {
    require_role('Cashier');

    // Every slaughter record with NO matching fee payment (LEFT JOIN ... IS NULL).
    $st = db()->prepare(
        'SELECT sr.id AS slaughter_record_id, sr.recorded_at, o.full_name AS owner_name,
                sr.animal_type, sr.weight, sr.inspection_result, sr.is_closed
           FROM slaughter_records sr
           JOIN owners o ON o.id = sr.owner_id
           LEFT JOIN fees f ON f.slaughter_record_id = sr.id
          WHERE f.id IS NULL AND DATE(sr.recorded_at) = ?
          ORDER BY sr.recorded_at'
    );
    $st->execute([$date]);
    $rows = $st->fetchAll();
    json_out(['date' => $date, 'flagged_count' => count($rows), 'flagged' => $rows]);
}

fail(422, 'type must be summary or flagged.');
