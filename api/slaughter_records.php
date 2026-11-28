<?php
// Slaughter records. RULE: only the Meat inspector can create, read, update, delete.
// RULE: nothing can be changed or deleted once the day is closed.
declare(strict_types=1);

require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

require_role('Meat inspector');

function record_with_owner(int $id): array
{
    $st = db()->prepare(
        'SELECT sr.*, o.full_name AS owner_name
           FROM slaughter_records sr
           JOIN owners o ON o.id = sr.owner_id
          WHERE sr.id = ?'
    );
    $st->execute([$id]);
    return $st->fetch();
}

switch (method()) {
    case 'GET':
        $id = id_param();
        if ($id !== null) {
            find_record($id);
            json_out(record_with_owner($id));
        }
        $st = db()->prepare(
            'SELECT sr.*, o.full_name AS owner_name
               FROM slaughter_records sr
               JOIN owners o ON o.id = sr.owner_id
              WHERE DATE(sr.recorded_at) = ?
              ORDER BY sr.id DESC'
        );
        $st->execute([date_param()]);
        json_out($st->fetchAll());

    case 'POST':
        $in = body();
        $ownerId = filter_var($in['owner_id'] ?? null, FILTER_VALIDATE_INT);
        if ($ownerId === false || $ownerId < 1) {
            fail(422, 'owner_id must be a positive whole number.');
        }
        find_owner($ownerId);
        $animal = one_of($in, 'animal_type', ANIMAL_TYPES);
        $weight = positive_number($in, 'weight', 2000);
        $result = one_of($in, 'inspection_result', INSPECTION_RESULT);

        // The server decides the date/time, so the client cannot back-date records.
        if (day_is_closed(date('Y-m-d'))) {
            fail(409, 'Today is already closed. No new records can be added.');
        }
        $st = db()->prepare(
            'INSERT INTO slaughter_records (owner_id, animal_type, weight, inspection_result, recorded_at)
             VALUES (?, ?, ?, ?, NOW())'
        );
        $st->execute([$ownerId, $animal, $weight, $result]);
        json_out(record_with_owner((int) db()->lastInsertId()), 201);

    case 'PUT':
        $id = id_param();
        if ($id === null) {
            fail(422, 'id is required.');
        }
        assert_record_open(find_record($id));
        $in = body();
        $ownerId = filter_var($in['owner_id'] ?? null, FILTER_VALIDATE_INT);
        if ($ownerId === false || $ownerId < 1) {
            fail(422, 'owner_id must be a positive whole number.');
        }
        find_owner($ownerId);
        $animal = one_of($in, 'animal_type', ANIMAL_TYPES);
        $weight = positive_number($in, 'weight', 2000);
        $result = one_of($in, 'inspection_result', INSPECTION_RESULT);

        // recorded_at and is_closed are never taken from the client.
        $st = db()->prepare(
            'UPDATE slaughter_records
                SET owner_id = ?, animal_type = ?, weight = ?, inspection_result = ?
              WHERE id = ? AND is_closed = 0'
        );
        $st->execute([$ownerId, $animal, $weight, $result, $id]);
        json_out(record_with_owner($id));

    case 'DELETE':
        $id = id_param();
        if ($id === null) {
            fail(422, 'id is required.');
        }
        assert_record_open(find_record($id));
        // A record that already has a fee payment is rejected by the foreign key (409).
        db()->prepare('DELETE FROM slaughter_records WHERE id = ? AND is_closed = 0')->execute([$id]);
        json_out(['message' => 'Slaughter record deleted.']);

    default:
        header('Allow: GET, POST, PUT, DELETE');
        fail(405, 'Method not allowed.');
}
