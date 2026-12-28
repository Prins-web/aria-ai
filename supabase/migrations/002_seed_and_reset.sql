-- Idempotent seed of the 6 assessment orders + default agent settings.
-- Safe to re-run; restores orders to their original state.

insert into public.agent_settings (id, speaking_speed, tone, voice, language, reply_length, custom_instructions)
values ('default', 1.0, 'Friendly', 'Hannah', 'Auto', 'Short', '')
on conflict (id) do nothing;

truncate table public.call_transcripts restart identity cascade;
truncate table public.handoffs restart identity cascade;
truncate table public.calls restart identity cascade;
truncate table public.orders restart identity cascade;

insert into public.orders (order_id, customer_name, phone_last_four, product_name, price, payment_type, status, courier) values
('ORD-101', 'Priya Sharma', '4321', 'Vitamin C Serum (30ml)', 699, 'Prepaid', 'Out for Delivery', 'BlueDart BD-982103'),
('ORD-102', 'Rahul Verma', '8890', 'Hydrating Sunscreen SPF 50', 499, 'Prepaid', 'Delivered', 'Delhivery DL-441029'),
('ORD-103', 'Ananya Patel', '1177', 'Green Tea Face Wash + Toner', 850, 'COD', 'Processing', null),
('ORD-104', 'Karan Mehta', '5602', 'Night Repair Cream', 1250, 'Prepaid', 'Delivered', 'BlueDart BD-982377'),
('ORD-105', 'Sneha Iyer', '7345', 'Skincare Gift Box', 2799, 'Prepaid', 'Shipped', 'Delhivery DL-441506'),
('ORD-106', 'Imran Khan', '2468', 'Rose Toner (glass bottle)', 450, 'COD', 'Delivered', 'BlueDart BD-982410');
