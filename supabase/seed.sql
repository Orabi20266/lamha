-- لمحة (Lamha) — seed آمن للاختبار المحلي
-- لا يُنشئ هذا الملف حسابات auth.users وهمية: كل مستخدم حقيقي يجب أن يُنشأ من Supabase Auth.

-- 1) إنشاء مستخدمي تجريبة (يدوي، مرة واحدة):
--    Supabase Dashboard > Authentication > Users > Add user (أو عبر Auth API بصلاحية service_role).
--    أنشئ مثلاً: driver@lamha.test و student@lamha.test، ثم انسخ معرّفات UUID الخاصة بهما.
--    فعّل البريد/الهاتف من لوحة Auth إن أردت اختبار التحقق.

-- 2) صفوف اختيارية (معلّقة عمداً) تُرتبط بمعرّفات حقيقية من الخطوة 1:
-- with demo (id, full_name, email, phone, role) as (
--   values
--     ('<DRIVER_AUTH_UUID>'::uuid, 'سائق تجريبي', 'driver@lamha.test', '+970501234567', 'driver'::user_role),
--     ('<STUDENT_AUTH_UUID>'::uuid, 'طالب تجريبي', 'student@lamha.test', '+970507654321', 'student'::user_role)
-- )
-- insert into public.users (id, full_name, email, phone, role, institution_email_domain)
-- select id, full_name, email, phone, role, 'university.edu'
-- from demo
-- where not exists (select 1 from public.users u where u.id = demo.id);
--
-- insert into public.driver_profiles (user_id, vehicle_type, vehicle_model, plate_number, total_seats, available_seats, status)
-- select '<DRIVER_AUTH_UUID>'::uuid, 'sedan', 'Toyota Corolla', 'ABC-1234', 4, 4, 'approved'::driver_status
-- where not exists (
--   select 1 from public.driver_profiles dp where dp.user_id = '<DRIVER_AUTH_UUID>'::uuid
-- );

-- 3) التحقق من RLS: نفّذ الاستعلام التالي من عميل مصادَق (ليس من SQL editor كـ postgres،
--    لأن postgres يتجاوز RLS). يجب أن يظهر صفّ المستخدم الحالي فقط:
-- select id, full_name, role from public.users where id = auth.uid();
--
-- وللسائقين القريبين (يتطلب ملف سائق موافق عليه وموقّعاً online):
-- select * from public.nearby_drivers(31.9589, 35.1886, 8000);

-- لا توجد حقائق إنتاج هنا؛ كل ما سبق تعليمات اختبار فقط.
