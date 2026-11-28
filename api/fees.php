<?php
// Fees. RULE: only the Cashier can create, read, update, delete.
// RULE: nothing can be changed or deleted once the day is closed.
declare(strict_types=1);

require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

require_role('Cashier');

function find_fee(int $id): array
{
    $st = db()->prepare(
        'SELECT f.*, sr.animal_type, sr.is_closed, o.full_name AS owner_name
           FROM fees f
           JOIN slaughter_records sr ON sr.id = f.slaughter_record_id
           JOIN owners o ON o.id = sr.owner_id
          WHERE f.id = ?'
    );
    $st->execute([$id]);
    $row = $st->fetch();
    if (!$row) {
        fail(404, 'Fee not found.');
    }
    return $row;
}

function receipt_taken(string $receipt, ?int $exceptFeeId = null): bool
{
    $st = db()->prepare('SELECT id FROM fees WHERE receipt_number = ?');
    $st->execute([$receipt]);
    $found = $st->fetchColumn();
    return $found !== false && (int) $found !== $exceptFeeId;
}

switch (method()) {
    case 'GET':
        $id = id_param();
        if ($id !== null) {
            json_out(find_fee($id));
        }
        $st = db()->prepare(
            'SELECT f.*, sr.animal_type, sr.is_closed, o.full_name AS owner_name
               FROM fees f
               JOIN slaughter_records sr ON sr.id = f.slaughter_record_id
               JOIN owners o ON o.id = sr.owner_id
              WHERE DATE(sr.recorded_at) = ?
              ORDER BY f.id DESC'
        );
        $st->execute([date_param()]);
        json_out($st->fetchAll());

    case 'POST':
        $in = body();
        $recordId = filter_var($in['slaughter_record_id'] ?? null, FILTER_VALIDATE_INT);
        if ($recordId === false || $recordId < 1) {
            fail(422, 'slaughter_record_id must be a positive whole number.');
        }
        $amount  = positive_number($in, 'amount_paid', 1000000);
        $receipt = required_string($in, 'receipt_number', 50);

        $record = find_record($recordId);
        assert_record_open($record);

        $dup = db()->prepare('SELECT 1 FROM fees WHERE slaughter_record_id = ?');
        $dup->execute([$recordId]);
        if ($dup->fetchColumn()) {
            fail(409, 'This slaughter record already has a fee payment.');
        }
        if (receipt_taken($receipt)) {
            fail(409, 'This receipt number is already used.');
        }
        // The "day is open" check is part of the INSERT itself, so a day that gets
        // closed a split second earlier cannot receive a new fee.
        $st = db()->prepare(
            'INSERT INTO fees (slaughter_record_id, amount_paid, receipt_number, paid_at)
             SELECT id, ?, ?, NOW() FROM slaughter_records WHERE id = ? AND is_closed = 0'
        );
        $st->execute([$amount, $receipt, $recordId]);
        if ($st->rowCount() === 0) {
            fail(409, 'This day is closed. Its records and fees are locked.');
        }
        json_out(find_fee((int) db()->lastInsertId()), 201);

    case 'PUT':
        $id = id_param();
        if ($id === null) {
            fail(422, 'id is required.');
        }
        $fee = find_fee($id);
        assert_record_open($fee);
        $in      = body();
        $amount  = positive_number($in, 'amount_paid', 1000000);
        $receipt = required_string($in, 'receipt_number', 50);
        if (receipt_taken($receipt, $id)) {
            fail(409, 'This receipt number is already used.');
        }
        $st = db()->prepare(
            'UPDATE fees f
               JOIN slaughter_records sr ON sr.id = f.slaughter_record_id
                SET f.amount_paid = ?, f.receipt_number = ?
              WHERE f.id = ? AND sr.is_closed = 0'
        );
        $st->execute([$amount, $receipt, $id]);
        if ($st->rowCount() === 0 && (int) find_fee($id)['is_closed'] === 1) {
            fail(409, 'This day is closed. Its records and fees are locked.');
        }
        json_out(find_fee($id));

    case 'DELETE':
        $id = id_param();
        if ($id === null) {
            fail(422, 'id is required.');
        }
        assert_record_open(find_fee($id));
        $st = db()->prepare(
            'DELETE f FROM fees f
               JOIN slaughter_records sr ON sr.id = f.slaughter_record_id
              WHERE f.id = ? AND sr.is_closed = 0'
        );
        $st->execute([$id]);
        if ($st->rowCount() === 0) {
            fail(409, 'This day is closed. Its records and fees are locked.');
        }
        json_out(['message' => 'Fee deleted.']);

    default:
        header('Allow: GET, POST, PUT, DELETE');
        fail(405, 'Method not allowed.');
}
