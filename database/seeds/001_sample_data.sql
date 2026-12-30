-- Sample records for local API development.
-- Run after migrations/001_initial_schema.sql against a disposable/dev database.
-- All three sample accounts use the bcrypt hash of the password: test123

BEGIN;

INSERT INTO roles (role_id, role_name) VALUES
    (1, 'buyer'),
    (2, 'seller'),
    (3, 'admin');

INSERT INTO users (user_id, full_name, email, password_hash, phone, status, created_at) VALUES
    (1, 'Ava Buyer', 'ava.buyer@example.com', '$2y$10$r6bZAsbeL2fjuAIXWskxAuugrx1MPT0V1jq3RSS3vJip.XDB.OEga', '+60123456789', 'active', '2026-01-10T09:00:00Z'),
    (2, 'Sam Seller', 'sam.seller@example.com', '$2y$10$r6bZAsbeL2fjuAIXWskxAuugrx1MPT0V1jq3RSS3vJip.XDB.OEga', '+60129876543', 'active', '2026-01-11T10:00:00Z'),
    (3, 'Alex Admin', 'alex.admin@example.com', '$2y$10$r6bZAsbeL2fjuAIXWskxAuugrx1MPT0V1jq3RSS3vJip.XDB.OEga', '+60121112222', 'active', '2026-01-12T09:00:00Z');

INSERT INTO user_roles (user_id, role_id) VALUES
    (1, 1),
    (2, 2),
    (3, 3);

INSERT INTO seller_profiles (seller_id, user_id, shop_name, shop_description, approval_status) VALUES
    (1, 2, 'Sam''s Everyday Goods', 'Useful products for home and daily life.', 'approved');

INSERT INTO products (
    product_id, seller_id, product_name, description, price, stock_quantity,
    status, created_at, image_url, image_urls
) VALUES
    (1, 1, 'Insulated Water Bottle', 'A reusable 750 ml stainless steel bottle.', 39.90, 25, 'active', '2026-01-12T08:00:00Z',
     'https://www.chillys.com/cdn/shop/files/20_B750SSSTL_RS.png?v=1749820739&width=1200',
     ARRAY['https://www.chillys.com/cdn/shop/files/20_B750SSSTL_RS.png?v=1749820739&width=1200']),
    (2, 1, 'Cotton Tote Bag', 'A sturdy reusable shopping tote.', 14.50, 40, 'active', '2026-01-12T08:30:00Z',
     'https://www.swimoutlet.com/cdn/shop/files/9018096812200-natural-1a.jpg?v=1750304703',
     ARRAY['https://www.swimoutlet.com/cdn/shop/files/9018096812200-natural-1a.jpg?v=1750304703']);

INSERT INTO categories (category_id, category_name) VALUES
    (1, 'Home and Living'),
    (2, 'Accessories');

INSERT INTO product_categories (product_id, category_id) VALUES
    (1, 1),
    (1, 2),
    (2, 2);

INSERT INTO carts (cart_id, user_id, updated_at) VALUES
    (1, 1, '2026-01-15T11:00:00Z');

INSERT INTO cart_items (cart_item_id, cart_id, product_id, quantity) VALUES
    (1, 1, 1, 1),
    (2, 1, 2, 2);

INSERT INTO addresses (address_id, user_id, recipient_name, phone, street_address, city, postcode, country) VALUES
    (1, 1, 'Ava Buyer', '+60123456789', '12 Jalan Example, Taman Sample', 'Kuala Lumpur', '50000', 'Malaysia');

INSERT INTO orders (order_id, user_id, address_id, total_amount, order_status, created_at) VALUES
    (1, 1, 1, 68.90, 'paid', '2026-01-16T12:15:00Z');

INSERT INTO seller_orders (seller_order_id, order_id, seller_id, status) VALUES
    (1, 1, 1, 'processing');

INSERT INTO order_items (order_item_id, seller_order_id, product_id, quantity, unit_price) VALUES
    (1, 1, 1, 1, 39.90),
    (2, 1, 2, 2, 14.50);

INSERT INTO payments (payment_id, order_id, amount, payment_method, payment_status, transaction_reference) VALUES
    (1, 1, 68.90, 'card', 'succeeded', 'sample-txn-0001');

INSERT INTO payment_attempts (attempt_id, payment_id, gateway_reference, attempt_status, attempted_at) VALUES
    (1, 1, 'sample-gateway-0001', 'succeeded', '2026-01-16T12:14:30Z');

INSERT INTO notifications (notification_id, user_id, message, is_read, created_at) VALUES
    (1, 1, 'Your order #1 has been placed.', FALSE, '2026-01-16T12:15:05Z'),
    (2, 2, 'You received a new order #1.', FALSE, '2026-01-16T12:15:10Z');

-- Keep identity sequences ahead of the explicit IDs above.
SELECT setval(pg_get_serial_sequence('roles', 'role_id'), (SELECT MAX(role_id) FROM roles));
SELECT setval(pg_get_serial_sequence('users', 'user_id'), (SELECT MAX(user_id) FROM users));
SELECT setval(pg_get_serial_sequence('seller_profiles', 'seller_id'), (SELECT MAX(seller_id) FROM seller_profiles));
SELECT setval(pg_get_serial_sequence('products', 'product_id'), (SELECT MAX(product_id) FROM products));
SELECT setval(pg_get_serial_sequence('categories', 'category_id'), (SELECT MAX(category_id) FROM categories));
SELECT setval(pg_get_serial_sequence('carts', 'cart_id'), (SELECT MAX(cart_id) FROM carts));
SELECT setval(pg_get_serial_sequence('cart_items', 'cart_item_id'), (SELECT MAX(cart_item_id) FROM cart_items));
SELECT setval(pg_get_serial_sequence('addresses', 'address_id'), (SELECT MAX(address_id) FROM addresses));
SELECT setval(pg_get_serial_sequence('orders', 'order_id'), (SELECT MAX(order_id) FROM orders));
SELECT setval(pg_get_serial_sequence('seller_orders', 'seller_order_id'), (SELECT MAX(seller_order_id) FROM seller_orders));
SELECT setval(pg_get_serial_sequence('order_items', 'order_item_id'), (SELECT MAX(order_item_id) FROM order_items));
SELECT setval(pg_get_serial_sequence('payments', 'payment_id'), (SELECT MAX(payment_id) FROM payments));
SELECT setval(pg_get_serial_sequence('payment_attempts', 'attempt_id'), (SELECT MAX(attempt_id) FROM payment_attempts));
SELECT setval(pg_get_serial_sequence('notifications', 'notification_id'), (SELECT MAX(notification_id) FROM notifications));

COMMIT;
