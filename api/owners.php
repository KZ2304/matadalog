<?php
// Owners. RULE: only the Meat inspector can create, read, update, delete.
declare(strict_types=1);

require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

require_role('Meat inspector');

function owner_fields(array $in): array
{
    $contact = optional_string($in, 'contact_number', 20);
    if ($contact !== null && !preg_match('/^[0-9+\-\s()]+$/', $contact)) {
        fail(422, 'contact_number may only contain digits, spaces, + - ( ).');
    }
    return [
        required_string($in, 'full_name', 150),
        $contact,
        optional_string($in, 'address', 255),
    ];
}

switch (method()) {
    case 'GET':
        $id = id_param();
        if ($id !== null) {
            json_out(find_owner($id));
        }
        json_out(db()->query('SELECT * FROM owners ORDER BY full_name')->fetchAll());

    case 'POST':
        [$name, $contact, $address] = owner_fields(body());
        $st = db()->prepare('INSERT INTO owners (full_name, contact_number, address) VALUES (?, ?, ?)');
        $st->execute([$name, $contact, $address]);
        json_out(find_owner((int) db()->lastInsertId()), 201);

    case 'PUT':
        $id = id_param();
        if ($id === null) {
            fail(422, 'id is required.');
        }
        find_owner($id);
        [$name, $contact, $address] = owner_fields(body());
        $st = db()->prepare('UPDATE owners SET full_name = ?, contact_number = ?, address = ? WHERE id = ?');
        $st->execute([$name, $contact, $address, $id]);
        json_out(find_owner($id));

    case 'DELETE':
        $id = id_param();
        if ($id === null) {
            fail(422, 'id is required.');
        }
        find_owner($id);
        // An owner who still has slaughter records is rejected by the foreign key (409).
        db()->prepare('DELETE FROM owners WHERE id = ?')->execute([$id]);
        json_out(['message' => 'Owner deleted.']);

    default:
        header('Allow: GET, POST, PUT, DELETE');
        fail(405, 'Method not allowed.');
}
