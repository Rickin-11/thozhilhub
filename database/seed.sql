-- THOZHILHUB Development Seed Data (Coimbatore Launch)
USE tholizh_hub;

INSERT IGNORE INTO service_categories (name, name_ta, slug, icon, description, sort_order, active) VALUES
('Home Services', 'வீட்டு சேவைகள்', 'home-services', 'Home', 'Trusted experts for plumbing, electrical, AC, cleaning & repairs.', 1, 1),
('Automotive', 'வாகன சேவைகள்', 'automotive', 'Car', 'On-site bike & car mechanics, washing, and roadside support.', 2, 1),
('Personal Services', 'தனிப்பட்ட சேவைகள்', 'personal-services', 'Sparkles', 'At-home beauty, salon, fitness, and personal care specialists.', 3, 1),
('Education', 'கல்வி சேவைகள்', 'education', 'GraduationCap', 'Home tutors, music teachers, computer & language trainers.', 4, 1),
('Other Services', 'பிற சேவைகள்', 'other-services', 'BriefcaseBusiness', 'Packers & movers, gardening, photography, and interior services.', 5, 1);

INSERT IGNORE INTO admin_settings (`key`, `value`, description) VALUES
('commission_percent', '10.0', 'Platform commission percentage charged on completed bookings'),
('default_city', 'Coimbatore', 'Launch city for THOZHILHUB marketplace'),
('support_email', 'support@tholizhub.local', 'Customer and professional support email'),
('support_phone', '+91-422-4001234', 'Coimbatore helpline phone');

INSERT IGNORE INTO coupons (code, title, discount_type, discount_value, max_discount, min_booking_amount, max_uses, active) VALUES
('CBE100', 'Coimbatore Launch ₹100 Off', 'FLAT', 100.00, 100.00, 300.00, 1000, 1);
